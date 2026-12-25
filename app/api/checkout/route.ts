import Stripe from "stripe";
import { NextResponse } from "next/server";
import { PRO_LOOKUP_KEY, PRO_MONTHLY_CENTS } from "@/lib/plan";
import { getBillingAccount } from "@/lib/billing";
import { SITE_URL } from "@/lib/seo";

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured.");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

// These send customers to another site to approve the payment. Checkout stays on
// this page, so offer only the methods that finish here.
const REDIRECT_PAYMENT_METHODS: Stripe.Checkout.SessionCreateParams.ExcludedPaymentMethodType[] = [
  "amazon_pay",
  "cashapp",
  "crypto",
  "klarna",
];

export async function POST(req: Request) {
  try {
    const account = await getBillingAccount();
    if (!account) return NextResponse.json({ error: "Please sign in to subscribe." }, { status: 401 });
    const body = await req.json().catch(() => null);
    if (body?.lookupKey !== PRO_LOOKUP_KEY) {
      return NextResponse.json({ error: "Invalid subscription plan." }, { status: 400 });
    }
    if (account.hasSubscription) {
      return NextResponse.json(
        { error: "You already have a subscription. Manage it from your account." },
        { status: 409 },
      );
    }
    // Without the browser key the payment form cannot load, so don't open a session.
    if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) throw new Error("Stripe is not configured.");
    const stripe = getStripe();
    const prices = await stripe.prices.list({
      lookup_keys: [PRO_LOOKUP_KEY],
      active: true,
      type: "recurring",
      limit: 1,
    });

    const price = prices.data[0];

    if (
      !price ||
      price.recurring?.interval !== "month" ||
      price.recurring.interval_count !== 1 ||
      price.currency !== "usd" ||
      price.unit_amount !== PRO_MONTHLY_CENTS
    ) {
      return NextResponse.json({ error: "This plan is temporarily unavailable." }, { status: 503 });
    }

    const session = await stripe.checkout.sessions.create({
      ui_mode: "custom",
      mode: "subscription",
      client_reference_id: account.user.id,
      ...(account.customerId ? { customer: account.customerId } : { customer_email: account.user.email }),
      line_items: [
        {
          price: price.id,
          quantity: 1,
        },
      ],
      excluded_payment_method_types: REDIRECT_PAYMENT_METHODS,
      return_url: `${SITE_URL}/blend-iq/success?session_id={CHECKOUT_SESSION_ID}`,
      billing_address_collection: "required",
      phone_number_collection: { enabled: true },
    });
    if (!session.client_secret) throw new Error("Stripe checkout unavailable.");

    return NextResponse.json(
      { clientSecret: session.client_secret },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Stripe checkout creation failed.", error);

    return NextResponse.json({ error: "Unable to create checkout session" }, { status: 500 });
  }
}
