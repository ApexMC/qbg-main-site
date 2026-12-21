import "server-only";
import Stripe from "stripe";
import { SITE_URL } from "@/lib/seo";
import { PORTAL_PATH, salonService } from "@/lib/salon/access";

type RentAccount = {
  id: string;
  user_id: string;
  email: string;
  weekly_cents: number;
  stripe_customer_id: string | null;
};

export async function renterBilling(userId: string) {
  const organizationId = process.env.QBG_ORGANIZATION_ID?.trim();
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!organizationId || !secret) throw new Error("Rent billing is unavailable.");
  const service = salonService();
  const { data: account, error } = await service.from("salon_accounts")
    .select("id,user_id,email,weekly_cents,stripe_customer_id")
    .eq("user_id", userId).eq("organization_id", organizationId)
    .eq("status", "active").eq("role", "booth_renter").single<RentAccount>();
  if (error || !account) throw new Error("Active booth renter required.");
  return { account, stripe: new Stripe(secret), service };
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

export async function rentOverview(userId: string) {
  const { stripe, account } = await renterBilling(userId);
  const customer = account.stripe_customer_id;
  const subscription = customer ? await subscriptionFor(stripe, customer) : null;
  const item = subscription?.items.data[0];
  return {
    hasCustomer: Boolean(customer),
    status: subscription?.status,
    ends: subscription?.cancel_at_period_end || Boolean(subscription?.cancel_at),
    periodEnd: subscription?.cancel_at ?? item?.current_period_end,
  };
}

export async function rentBillingUrl(userId: string, action: "checkout" | "manage") {
  const billing = await renterBilling(userId);
  const { stripe, account } = billing;
  const returnUrl = `${SITE_URL}${PORTAL_PATH}`;
  if (action === "manage") {
    if (!account.stripe_customer_id) throw new Error("No rental billing account.");
    const portal = await stripe.billingPortal.sessions.create({
      customer: account.stripe_customer_id, return_url: returnUrl,
    });
    return portal.url;
  }

  const customer = await customerForRent(billing);
  const previous = (await stripe.checkout.sessions.list({ customer, limit: 1 })).data[0];
  if (await subscriptionFor(stripe, customer)) throw new Error("Subscription already exists.");
  if (previous?.status === "open" && previous.url) return previous.url;

  // Concurrent requests following the same completed/expired session share
  // one new Checkout Session. All pricing and customer fields are server-owned.
  const metadata = { qbg_salon_account: account.id };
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
        unit_amount: account.weekly_cents,
        recurring: { interval: "week", interval_count: 1 },
        product_data: { name: "Quantum Beauty Group · Weekly booth rent" },
      },
    }],
    success_url: returnUrl,
    cancel_url: returnUrl,
  }, { idempotencyKey: `booth-checkout-${account.id}-${previous?.id ?? "first"}` });
  if (!session.url) throw new Error("Stripe checkout unavailable.");
  return session.url;
}
