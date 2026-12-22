import "server-only";
import Stripe from "stripe";
import { RENT_SCHEDULES, salonToday, type RentalContract } from "@/lib/booth-rentals";
import { SITE_URL } from "@/lib/seo";
import { PORTAL_PATH, salonService } from "@/lib/salon/access";

type RentAccount = {
  id: string;
  user_id: string;
  email: string;
  renter_id: string;
  stripe_customer_id: string | null;
};
type RentTerms = Pick<RentalContract, "id" | "starts_on" | "ends_on" | "amount_cents" | "cadence">;

function rentStripe() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("Rent billing is unavailable.");
  return new Stripe(secret);
}

async function renterBilling(userId: string) {
  const organizationId = process.env.QBG_ORGANIZATION_ID?.trim();
  if (!organizationId) throw new Error("Rent billing is unavailable.");
  const stripe = rentStripe();
  const service = salonService();
  const { data: account, error } = await service.from("salon_accounts")
    .select("id,user_id,email,renter_id,stripe_customer_id")
    .eq("user_id", userId).eq("organization_id", organizationId)
    .eq("status", "active").eq("role", "booth_renter").single<RentAccount>();
  if (error || !account) throw new Error("Active booth renter required.");

  // The database allows one signed contract per renter.
  const today = salonToday();
  const { data: contract, error: contractError } = await service.from("booth_rental_contracts")
    .select("id,starts_on,ends_on,amount_cents,cadence")
    .eq("renter_id", account.renter_id).eq("status", "signed")
    .or(`ends_on.is.null,ends_on.gte.${today}`).maybeSingle<RentTerms>();
  if (contractError) throw new Error("Rental contract unavailable.");
  return { account, contract, started: Boolean(contract && contract.starts_on <= today), stripe, service };
}

type Billing = Awaited<ReturnType<typeof renterBilling>>;

async function customerForRent({ stripe, account, service }: Billing) {
  if (account.stripe_customer_id) return account.stripe_customer_id;

  // A dedicated customer keeps the rental portal isolated from BlendIQ plans.
  const customer = await stripe.customers.create({
    email: account.email, metadata: { qbg_salon_account: account.id },
  }, { idempotencyKey: `booth-customer-${account.id}` });
  const { data, error } = await service.from("salon_accounts")
    .update({ stripe_customer_id: customer.id })
    .eq("id", account.id).eq("user_id", account.user_id).eq("status", "active")
    .is("stripe_customer_id", null).select("id").maybeSingle();
  if (error || !data) throw new Error("Refresh before starting checkout.");
  return customer.id;
}

async function subscriptionFor(stripe: Stripe, customer: string) {
  const subscriptions = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
  return subscriptions.data.find((subscription) =>
    subscription.status !== "canceled" && subscription.status !== "incomplete_expired");
}

/** The renter's Stripe subscription status, or null when they have not set up payments. */
export async function rentSubscriptionStatus(renterId: string) {
  const { data, error } = await salonService().from("salon_accounts")
    .select("stripe_customer_id").eq("renter_id", renterId).maybeSingle<{ stripe_customer_id: string | null }>();
  if (error) throw new Error("Rent billing is unavailable.");
  if (!data?.stripe_customer_id) return null;
  return (await subscriptionFor(rentStripe(), data.stripe_customer_id))?.status ?? null;
}

/** Stop Stripe billing when its contract ends. Safe to repeat. */
export async function syncRentBilling(contractId: string) {
  const service = salonService();
  const { data: contract, error } = await service.from("booth_rental_contracts")
    .select("renter_id,status,ends_on").eq("id", contractId)
    .single<{ renter_id: string; status: RentalContract["status"]; ends_on: string | null }>();
  if (error) throw error;
  const { data: account, error: accountError } = await service.from("salon_accounts")
    .select("stripe_customer_id").eq("renter_id", contract.renter_id)
    .maybeSingle<{ stripe_customer_id: string | null }>();
  if (accountError) throw accountError;
  const customer = account?.stripe_customer_id;
  if (!customer) return;

  const stripe = rentStripe();
  const signed = contract.status === "signed";
  if (!signed) {
    // An open checkout page could still start payments for the ended contract.
    const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
    for (const session of open.data) {
      if (session.metadata?.qbg_contract === contractId) await stripe.checkout.sessions.expire(session.id);
    }
  }
  const subscription = await subscriptionFor(stripe, customer);
  if (subscription?.metadata.qbg_contract !== contractId) return;

  // 05:00 UTC is midnight in Central daylight time and 11 p.m. in standard time,
  // so a renewal never lands after the contract's last day.
  const end = contract.ends_on && Date.parse(`${contract.ends_on}T05:00:00Z`) / 1000 + 24 * 60 * 60;
  if (!signed || (end && end <= Date.now() / 1000)) {
    await stripe.subscriptions.cancel(subscription.id);
  } else if (end && !subscription.cancel_at_period_end && (!subscription.cancel_at || subscription.cancel_at > end)) {
    await stripe.subscriptions.update(subscription.id, { cancel_at: end, proration_behavior: "none" });
  }
}

export async function rentOverview(userId: string) {
  const { stripe, account, contract, started } = await renterBilling(userId);
  const customer = account.stripe_customer_id;
  const subscription = customer ? await subscriptionFor(stripe, customer) : null;
  const item = subscription?.items.data[0];
  return {
    contract,
    started,
    hasCustomer: Boolean(customer),
    status: subscription?.status,
    ends: subscription?.cancel_at_period_end || Boolean(subscription?.cancel_at),
    periodEnd: subscription?.cancel_at ?? item?.current_period_end,
  };
}

export async function rentBillingUrl(userId: string, action: "checkout" | "manage") {
  const billing = await renterBilling(userId);
  const { stripe, account, contract, started } = billing;
  const returnUrl = `${SITE_URL}${PORTAL_PATH}`;
  if (action === "manage") {
    if (!account.stripe_customer_id) throw new Error("No rental billing account.");
    const portal = await stripe.billingPortal.sessions.create({
      customer: account.stripe_customer_id, return_url: returnUrl,
    });
    return portal.url;
  }

  if (!contract || !started) throw new Error("A current signed contract is required.");
  const customer = await customerForRent(billing);
  const previous = (await stripe.checkout.sessions.list({ customer, limit: 1 })).data[0];
  if (await subscriptionFor(stripe, customer)) throw new Error("Subscription already exists.");
  if (previous?.status === "open") {
    if (previous.url && previous.metadata?.qbg_contract === contract.id) return previous.url;
    await stripe.checkout.sessions.expire(previous.id);
  }

  // Concurrent requests following the same completed/expired session share
  // one new Checkout Session. All pricing and customer fields are server-owned.
  const { interval, interval_count } = RENT_SCHEDULES[contract.cadence];
  const metadata = { qbg_contract: contract.id };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    payment_method_types: ["card"],
    metadata,
    subscription_data: { metadata },
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: contract.amount_cents,
        recurring: { interval, interval_count },
        product_data: { name: "Quantum Beauty Group · Booth rent" },
      },
    }],
    success_url: returnUrl,
    cancel_url: returnUrl,
  }, { idempotencyKey: `booth-checkout-${contract.id}-${previous?.id ?? "first"}` });
  if (!session.url) throw new Error("Stripe checkout unavailable.");
  return session.url;
}
