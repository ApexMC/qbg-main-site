import "server-only";
import Stripe from "stripe";
import {
  isDashboardId, isRentalDate, RENT_SCHEDULES, salonToday, type RentalContract, type RentInvoice,
} from "@/lib/booth-rentals";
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
type Service = ReturnType<typeof salonService>;

const ACCOUNT_FIELDS = "id,user_id,email,renter_id,stripe_customer_id";
const RENT_PRODUCT = "Quantum Beauty Group · Booth rent";
/** Stripe issues each invoice but charges nothing. Like the ledger, it treats rent as late a day after it is due. */
const CASH_BILLING = { collection_method: "send_invoice", days_until_due: 1 } as const;

function rentStripe() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("Rent billing is unavailable.");
  return new Stripe(secret);
}

async function activeRenter(userId: string) {
  const organizationId = process.env.QBG_ORGANIZATION_ID?.trim();
  if (!organizationId) throw new Error("Rent billing is unavailable.");
  const stripe = rentStripe();
  const service = salonService();
  const { data: account, error } = await service.from("salon_accounts")
    .select(ACCOUNT_FIELDS)
    .eq("user_id", userId).eq("organization_id", organizationId)
    .eq("status", "active").eq("role", "booth_renter").single<RentAccount>();
  if (error || !account) throw new Error("Active booth renter required.", { cause: error });
  return { account, stripe, service };
}

/** The contract that sets the rent. The database allows one signed contract per renter. */
async function currentContract(service: Service, renterId: string) {
  const today = salonToday();
  const { data: contract, error } = await service.from("booth_rental_contracts")
    .select("id,starts_on,ends_on,amount_cents,cadence")
    .eq("renter_id", renterId).eq("status", "signed")
    .or(`ends_on.is.null,ends_on.gte.${today}`).maybeSingle<RentTerms>();
  if (error) throw new Error("Rental contract unavailable.", { cause: error });
  return { contract, started: Boolean(contract && contract.starts_on <= today) };
}

async function renterBilling(userId: string) {
  const { account, stripe, service } = await activeRenter(userId);
  return { account, stripe, service, ...(await currentContract(service, account.renter_id)) };
}

async function customerForRent({ stripe, account, service }: { stripe: Stripe; account: RentAccount; service: Service }) {
  if (account.stripe_customer_id) return account.stripe_customer_id;

  // A dedicated customer keeps rent billing isolated from BlendIQ plans.
  const customer = await stripe.customers.create({
    email: account.email, metadata: { qbg_salon_account: account.id },
  }, { idempotencyKey: `booth-customer-${account.id}` });
  const { data, error } = await service.from("salon_accounts")
    .update({ stripe_customer_id: customer.id })
    .eq("id", account.id).eq("user_id", account.user_id)
    .is("stripe_customer_id", null).select("id").maybeSingle();
  if (error || !data) throw new Error("Refresh before starting checkout.", { cause: error });
  return customer.id;
}

async function subscriptionFor(stripe: Stripe, customer: string) {
  const subscriptions = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
  return subscriptions.data.find((subscription) =>
    subscription.status !== "canceled" && subscription.status !== "incomplete_expired");
}

const inCash = (subscription: Stripe.Subscription | null | undefined) =>
  subscription?.collection_method === CASH_BILLING.collection_method;

/** Close the contract's open payment forms, which could otherwise still start card payments. */
async function closeCheckouts(stripe: Stripe, customer: string, contractId: string) {
  const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
  for (const session of open.data) {
    if (session.metadata?.qbg_contract === contractId) await stripe.checkout.sessions.expire(session.id);
  }
}

/** The signed-in renter's Stripe billing, or null before they first set up payments. */
export async function rentCustomer(userId: string) {
  const { account, stripe } = await activeRenter(userId);
  const customer = account.stripe_customer_id;
  return customer ? { stripe, customer, subscription: () => subscriptionFor(stripe, customer) } : null;
}

/** How the renter's rent is collected, or null when payments are not set up. */
export async function rentCollection(renterId: string) {
  const { data, error } = await salonService().from("salon_accounts")
    .select("stripe_customer_id").eq("renter_id", renterId).maybeSingle<{ stripe_customer_id: string | null }>();
  if (error) throw new Error("Rent billing is unavailable.", { cause: error });
  if (!data?.stripe_customer_id) return null;
  const subscription = await subscriptionFor(rentStripe(), data.stripe_customer_id);
  return subscription ? { status: subscription.status, cash: inCash(subscription) } : null;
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
  if (!signed) await closeCheckouts(stripe, customer, contractId);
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

/** Copy a rent invoice's current state from Stripe to the ledger owners see. Safe to repeat. */
export async function syncRentInvoice(invoiceId: string) {
  const stripe = rentStripe();
  const read = () => stripe.invoices.retrieve(invoiceId, { expand: ["payments"] });
  let invoice = await read();
  const contract = invoice.parent?.subscription_details?.metadata?.qbg_contract;
  if (!contract || invoice.total <= 0) return;

  const billedInCash = invoice.collection_method === CASH_BILLING.collection_method;
  if (invoice.status === "draft") {
    // Card rent is listed once Stripe has tried the card.
    if (!billedInCash) return;
    // Open cash rent now instead of after Stripe's hour-long draft. Without automatic
    // collection, Stripe doesn't email the renter links to its own payment page.
    invoice = await stripe.invoices.finalizeInvoice(invoiceId, { auto_advance: false }).catch(async (error) => {
      // The webhook and the owner's request can both get here. The first one opens it.
      const current = await read();
      if (current.status === "draft") throw error;
      return current;
    });
  }

  const paid = invoice.status === "paid";
  // Card rent starts with the first successful payment, so a declined or
  // abandoned checkout is not unpaid rent.
  if (!paid && !billedInCash && invoice.billing_reason === "subscription_create") return;
  const customer = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
  const start = invoice.lines.data[0]?.period.start;
  const paidAt = invoice.status_transitions.paid_at;
  if (!customer || !start || (paid && !paidAt) || invoice.currency !== "usd") throw new Error("Invalid booth rent invoice.");

  // Stripe took no payment itself, so an owner marked the invoice paid.
  const paidInCash = paid && invoice.amount_due > 0 &&
    !invoice.payments?.data.some(({ status, payment }) => status === "paid" && payment.type !== "payment_record");
  const { qbg_cash_received_on: receivedOn = "", qbg_cash_recorded_by: recorder = "" } = invoice.metadata ?? {};
  const { error } = await salonService().rpc("record_rent_invoice", {
    contract,
    customer,
    invoice: invoice.id,
    state: invoice.status,
    cents: invoice.total,
    period_start: new Date(start * 1000).toISOString(),
    paid_at: !paid || !paidAt ? null
      // Noon UTC falls on the same day in Central time.
      : paidInCash && isRentalDate(receivedOn) ? `${receivedOn}T12:00:00.000Z`
      : new Date(paidAt * 1000).toISOString(),
    method: paidInCash ? "cash" : "card",
    recorder: paidInCash && isDashboardId(recorder) ? recorder : null,
  });
  if (error) throw error;
}

/** Invoice the renter on their contract's schedule without charging a card. Safe to repeat. */
export async function startCashRent(renterId: string) {
  const stripe = rentStripe();
  const service = salonService();
  // Unlike card payments, cash does not need the renter to have opened the portal.
  const { data: account, error } = await service.from("salon_accounts")
    .select(ACCOUNT_FIELDS).eq("renter_id", renterId).single<RentAccount>();
  if (error || !account) throw new Error("This renter is not on the salon roster.", { cause: error });
  const { contract, started } = await currentContract(service, renterId);
  if (!contract || !started) throw new Error("A current signed contract is required.");
  const customer = await customerForRent({ stripe, account, service });
  await closeCheckouts(stripe, customer, contract.id);

  const metadata = { qbg_contract: contract.id };
  let subscription = await subscriptionFor(stripe, customer);
  if (subscription) {
    if (subscription.metadata.qbg_contract !== contract.id) throw new Error("An earlier contract is still being billed.");
    // Keeps the renter's billing dates.
    if (!inCash(subscription)) await stripe.subscriptions.update(subscription.id, CASH_BILLING);
  } else {
    const { interval, interval_count } = RENT_SCHEDULES[contract.cadence];
    // A signed contract's terms are locked, so repeated requests share one price and
    // one subscription. A canceled subscription can still be replaced.
    const price = await stripe.prices.create({
      currency: "usd",
      unit_amount: contract.amount_cents,
      recurring: { interval, interval_count },
      product_data: { name: RENT_PRODUCT },
    }, { idempotencyKey: `booth-price-${contract.id}` });
    const previous = (await stripe.subscriptions.list({ customer, status: "all", limit: 1 })).data[0];
    subscription = await stripe.subscriptions.create({
      ...CASH_BILLING,
      customer,
      metadata,
      items: [{ price: price.id }],
      payment_settings: { payment_method_types: ["card"] },
    }, { idempotencyKey: `booth-cash-${contract.id}-${previous?.id ?? "first"}` });
  }
  await syncRentBilling(contract.id);

  const invoices = await stripe.invoices.list({ subscription: subscription.id, limit: 100 });
  for (const { id, status, collection_method } of invoices.data) {
    if (status !== "draft" && status !== "open") continue;
    // Rent already billed to the card is now due in cash, so stop charging the card for it.
    if (status === "open") await stripe.invoices.update(id, { auto_advance: false });
    else if (collection_method !== CASH_BILLING.collection_method) await stripe.invoices.update(id, CASH_BILLING);
    await syncRentInvoice(id);
  }
}

/** Mark an open rent invoice paid in full, but only for the amount the owner was shown. */
export async function recordRentCash(
  invoiceId: string, { cents, receivedOn, recordedBy }: { cents: number; receivedOn: string; recordedBy: string },
): Promise<"recorded" | "changed"> {
  const stripe = rentStripe();
  const invoice = await stripe.invoices.retrieve(invoiceId);
  if (invoice.status !== "open" || invoice.amount_remaining !== cents) {
    // Show the owner what Stripe has now, in case the ledger missed an update.
    await syncRentInvoice(invoiceId);
    return "changed";
  }

  // Stripe keeps these with the invoice, so the ledger can always be rebuilt from it.
  await stripe.invoices.update(invoiceId, {
    metadata: { qbg_cash_received_on: receivedOn, qbg_cash_recorded_by: recordedBy },
  });
  await stripe.invoices.pay(invoiceId, { paid_out_of_band: true });
  // The payment is final from here. If this copy fails, the webhook makes it.
  await syncRentInvoice(invoiceId).catch((error) => console.error("Couldn’t copy a cash payment to the ledger.", error));
  return "recorded";
}

/** Rent the renter still owes, oldest first. */
async function unpaidRent(service: Service, renterId: string) {
  const { data, error } = await service.from("booth_rent_invoices").select("id,due_on,amount_cents,status,paid_on,paid_with")
    .eq("renter_id", renterId).eq("status", "open").order("due_on").returns<RentInvoice[]>();
  if (error) throw error;
  return data;
}

export async function rentOverview(userId: string) {
  const { stripe, account, service, contract, started } = await renterBilling(userId);
  const customer = account.stripe_customer_id;
  const subscription = customer ? await subscriptionFor(stripe, customer) : null;
  const item = subscription?.items.data[0];
  const cash = inCash(subscription);
  const ends = subscription?.cancel_at_period_end || Boolean(subscription?.cancel_at);
  const renews = item?.current_period_end;
  return {
    contract,
    started,
    cash,
    unpaid: cash ? await unpaidRent(service, account.renter_id) : [],
    hasCustomer: Boolean(customer),
    status: subscription?.status,
    ends,
    // Contracts end at midnight, so step back to show the last day instead of the next one.
    periodEnd: subscription?.cancel_at ? subscription.cancel_at - 1 : renews,
    /** The next rent date, unless the contract ends first. */
    nextRent: subscription?.cancel_at_period_end || (subscription?.cancel_at && renews && renews >= subscription.cancel_at) ? undefined : renews,
  };
}

/** The client secret for the renter's payment form on the salon portal. */
export async function rentCheckoutSecret(userId: string) {
  // Without the browser key the payment form cannot load, so don't open a session.
  if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) throw new Error("Rent billing is unavailable.");
  const billing = await renterBilling(userId);
  const { stripe, contract, started } = billing;
  if (!contract || !started) throw new Error("A current signed contract is required.");
  const customer = await customerForRent(billing);
  const previous = (await stripe.checkout.sessions.list({ customer, limit: 1 })).data[0];
  if (await subscriptionFor(stripe, customer)) throw new Error("Subscription already exists.");
  if (previous?.status === "open") {
    // Sessions opened for Stripe's hosted page have no client secret to resume here.
    if (previous.client_secret && previous.metadata?.qbg_contract === contract.id) return previous.client_secret;
    await stripe.checkout.sessions.expire(previous.id);
  }

  // Concurrent requests following the same completed/expired session share
  // one new Checkout Session. All pricing and customer fields are server-owned.
  const { interval, interval_count } = RENT_SCHEDULES[contract.cadence];
  const metadata = { qbg_contract: contract.id };
  const session = await stripe.checkout.sessions.create({
    ui_mode: "custom",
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
        product_data: { name: RENT_PRODUCT },
      },
    }],
    return_url: `${SITE_URL}${PORTAL_PATH}`,
  }, { idempotencyKey: `booth-checkout-${contract.id}-${previous?.id ?? "first"}` });
  if (!session.client_secret) throw new Error("Stripe checkout unavailable.");
  return session.client_secret;
}
