import "server-only";
import Stripe from "stripe";
import { getCurrentUser } from "@/lib/auth";
import { getBillingAccount } from "@/lib/billing";
import { rentCustomer } from "@/lib/salon/rent";

/** BlendIQ plans and booth rent bill separate Stripe customers. */
export type BillingScope = "blendiq" | "rent";

export type BillingProfile = {
  name: string;
  email: string;
  phone: string;
  address: { line1: string; line2: string; city: string; state: string; postal_code: string; country: string };
};

export type BillingOverview = {
  scope: BillingScope;
  subscription: {
    status: string;
    cents: number | null;
    schedule: string | null;
    /** Unix seconds. The last day of service when `ending`, otherwise the next renewal. */
    until: number | null;
    ending: boolean;
    canCancel: boolean;
    /** Rent the renter hands to the salon. Nothing is charged automatically. */
    cash: boolean;
    /** Everything still unpaid was due in cash, so no card was declined. */
    owesCash: boolean;
  } | null;
  paymentMethod: { label: string; expires: string | null } | null;
  profile: BillingProfile;
  /** `due` is what is still payable, or 0. */
  invoices: { id: string; date: number; cents: number; due: number; status: string; hasPdf: boolean }[];
};

export const CANCEL_REASONS = {
  too_expensive: "It’s too expensive",
  switched_service: "I’m switching to another service",
  unused: "I don’t use it enough",
  other: "Another reason",
} as const satisfies Partial<Record<Stripe.SubscriptionUpdateParams.CancellationDetails.Feedback, string>>;

type Billing = {
  stripe: Stripe;
  customer: string;
  subscription: () => Promise<Stripe.Subscription | null | undefined>;
};

/**
 * The signed-in person's own Stripe customer. Every function below starts here,
 * so a request can only name an invoice or setup, never whose billing it is.
 */
async function myBilling(scope: BillingScope): Promise<Billing | null> {
  if (scope === "rent") {
    const user = await getCurrentUser();
    return user && rentCustomer(user.id);
  }
  if (scope !== "blendiq") return null;

  const account = await getBillingAccount();
  if (!account?.customerId) return null;
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Billing is not configured.");
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const { customerId: customer, subscriptionId } = account;
  return {
    stripe,
    customer,
    subscription: async () => (subscriptionId ? stripe.subscriptions.retrieve(subscriptionId) : null),
  };
}

async function requireBilling(scope: BillingScope) {
  const billing = await myBilling(scope);
  if (!billing) throw new Error("No billing account.");
  return billing;
}

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : value?.id;

const paysInCash = (item: { collection_method: string | null }) => item.collection_method === "send_invoice";

const isLive = (subscription: Stripe.Subscription | null | undefined): subscription is Stripe.Subscription =>
  Boolean(subscription && !["canceled", "incomplete_expired"].includes(subscription.status));

/** The method Stripe charges next, following its own order of precedence. */
function savedMethod(subscription: Stripe.Subscription | null | undefined, customer: Stripe.Customer) {
  const forSubscription = idOf(subscription?.default_payment_method);
  const forCustomer = idOf(customer.invoice_settings.default_payment_method);
  return isLive(subscription) ? (forSubscription ?? forCustomer) : (forCustomer ?? forSubscription);
}

const titled = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, " ");

function describeMethod(method: Stripe.PaymentMethod) {
  if (method.card) {
    const { display_brand, brand, last4, exp_month, exp_year } = method.card;
    return {
      label: `${titled(display_brand ?? brand)} ending in ${last4}`,
      expires: `${String(exp_month).padStart(2, "0")}/${String(exp_year).slice(-2)}`,
    };
  }
  if (method.us_bank_account) {
    const { bank_name, last4 } = method.us_bank_account;
    return { label: `${bank_name ?? "Bank account"} ending in ${last4}`, expires: null };
  }
  return { label: titled(method.type), expires: null };
}

export async function getBillingOverview(scope: BillingScope): Promise<BillingOverview | null> {
  const billing = await myBilling(scope);
  if (!billing) return null;
  const { stripe, customer } = billing;
  const [profile, subscription, invoices] = await Promise.all([
    stripe.customers.retrieve(customer),
    billing.subscription(),
    stripe.invoices.list({ customer, limit: 24 }),
  ]);
  if (profile.deleted) return null;

  const method = savedMethod(subscription, profile);
  const paymentMethod = method ? describeMethod(await stripe.paymentMethods.retrieve(method)) : null;
  const item = subscription?.items.data[0];
  const recurring = item?.price.recurring;
  const live = isLive(subscription);
  const unpaid = invoices.data.filter(({ status }) => status === "open");
  return {
    scope,
    subscription: subscription
      ? {
          status: subscription.status,
          cents: item?.price.unit_amount ?? null,
          schedule: recurring
            ? recurring.interval_count === 1
              ? `every ${recurring.interval}`
              : `every ${recurring.interval_count} ${recurring.interval}s`
            : null,
          // Contracts end at midnight, so step back to show the last day instead of the next one.
          until: subscription.cancel_at ? subscription.cancel_at - 1 : item?.current_period_end ?? null,
          ending: subscription.cancel_at_period_end || Boolean(subscription.cancel_at),
          // Rent follows the signed contract, so only the salon can end it.
          canCancel: scope === "blendiq" && live,
          cash: scope === "rent" && live && paysInCash(subscription),
          owesCash: scope === "rent" && unpaid.length > 0 && unpaid.every(paysInCash),
        }
      : null,
    paymentMethod,
    profile: {
      name: profile.name ?? "",
      email: profile.email ?? "",
      phone: profile.phone ?? "",
      address: {
        line1: profile.address?.line1 ?? "",
        line2: profile.address?.line2 ?? "",
        city: profile.address?.city ?? "",
        state: profile.address?.state ?? "",
        postal_code: profile.address?.postal_code ?? "",
        country: profile.address?.country ?? "US",
      },
    },
    invoices: invoices.data.flatMap(({ id, status, total, amount_remaining, created, collection_method }) =>
      id && status && status !== "draft"
        ? [{
            id, date: created, cents: total, due: status === "open" ? amount_remaining : 0, status,
            // Stripe can print a link to its own payment page on an unpaid cash invoice.
            hasPdf: status !== "open" || !paysInCash({ collection_method }),
          }]
        : [],
    ),
  };
}

/** Collect a replacement payment method without leaving the site. */
export async function createCardSetup(scope: BillingScope) {
  const { stripe, customer } = await requireBilling(scope);
  const intent = await stripe.setupIntents.create({
    customer,
    usage: "off_session",
    // Rent subscriptions accept cards only, as they do at checkout.
    ...(scope === "rent"
      ? { payment_method_types: ["card"] }
      : { automatic_payment_methods: { enabled: true, allow_redirects: "never" as const } }),
  });
  if (!intent.client_secret) throw new Error("Payment method setup unavailable.");
  return intent.client_secret;
}

/**
 * Charge future invoices to the method a completed setup saved. A renter paying
 * cash moves to card payments only with `automatic`, when they agreed to it.
 */
export async function finishCardSetup(scope: BillingScope, setupIntentId: string, automatic = false) {
  const billing = await requireBilling(scope);
  const { stripe, customer } = billing;
  if (!/^seti_\w+$/.test(setupIntentId)) throw new Error("Invalid setup.");
  const intent = await stripe.setupIntents.retrieve(setupIntentId);
  const method = idOf(intent.payment_method);
  if (idOf(intent.customer) !== customer || intent.status !== "succeeded" || !method) {
    throw new Error("Payment method setup incomplete.");
  }
  const subscription = await billing.subscription();
  await stripe.customers.update(customer, { invoice_settings: { default_payment_method: method } });
  // Last, because the subscription's own method is the one renewals use.
  if (isLive(subscription)) {
    await stripe.subscriptions.update(subscription.id, {
      default_payment_method: method,
      ...(automatic && paysInCash(subscription) && { collection_method: "charge_automatically" }),
    });
  }
}

async function ownInvoice({ stripe, customer }: Billing, invoiceId: string, expand?: string[]) {
  if (!/^in_\w+$/.test(invoiceId)) throw new Error("Invalid invoice.");
  const invoice = await stripe.invoices.retrieve(invoiceId, { expand });
  if (idOf(invoice.customer) !== customer) throw new Error("Invoice not found.");
  return invoice;
}

/** What the browser needs to pay an open invoice, including any bank approval. */
export async function openInvoicePayment(scope: BillingScope, invoiceId: string) {
  const billing = await requireBilling(scope);
  const invoice = await ownInvoice(billing, invoiceId, ["confirmation_secret"]);
  const clientSecret = invoice.confirmation_secret?.client_secret;
  if (invoice.status !== "open" || !clientSecret) throw new Error("Invoice is not payable.");
  const [customer, subscription] = await Promise.all([
    billing.stripe.customers.retrieve(billing.customer),
    billing.subscription(),
  ]);
  const paymentMethod = customer.deleted ? null : savedMethod(subscription, customer);
  if (!paymentMethod) throw new Error("No saved payment method.");
  return { clientSecret, paymentMethod };
}

/** The invoice PDF, fetched here so the download comes from this site. */
export async function getInvoicePdf(scope: BillingScope, invoiceId: string) {
  const invoice = await ownInvoice(await requireBilling(scope), invoiceId);
  if (!invoice.invoice_pdf) throw new Error("Invoice PDF unavailable.");
  const pdf = await fetch(invoice.invoice_pdf, { cache: "no-store" });
  if (!pdf.ok || !pdf.body) throw new Error("Invoice PDF unavailable.");
  return { body: pdf.body, name: `${(invoice.number ?? invoice.id).replace(/[^\w-]/g, "")}.pdf` };
}

export async function updateBillingProfile(scope: BillingScope, profile: BillingProfile) {
  const { stripe, customer } = await requireBilling(scope);
  await stripe.customers.update(customer, profile);
}

/** End a BlendIQ plan after the period already paid for, or keep it going. */
export async function setPlanCancellation(cancel: boolean, reason: string | null) {
  const billing = await requireBilling("blendiq");
  const subscription = await billing.subscription();
  if (!isLive(subscription)) throw new Error("No active plan.");
  const feedback = (Object.keys(CANCEL_REASONS) as (keyof typeof CANCEL_REASONS)[]).find((key) => key === reason);
  await billing.stripe.subscriptions.update(
    subscription.id,
    cancel
      ? { cancel_at_period_end: true, ...(feedback && { cancellation_details: { feedback } }) }
      : // Stripe records a scheduled end in one of two ways, and each is cleared differently.
        subscription.cancel_at_period_end
        ? { cancel_at_period_end: false }
        : { cancel_at: "" },
  );
}
