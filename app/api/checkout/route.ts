import Stripe from "stripe";
import { NextResponse } from "next/server";
import { PRO_LOOKUP_KEY, PRO_MONTHLY_CENTS } from "@/lib/plan";
import { getBillingAccount } from "@/lib/billing";
import { SITE_URL } from "@/lib/seo";

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured.");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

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

    const origin = SITE_URL;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      client_reference_id: account.user.id,
      ...(account.customerId ? { customer: account.customerId } : { customer_email: account.user.email }),
      line_items: [
        {
          price: price.id,
          quantity: 1,
        },
      ],
      success_url: `${origin}/blend-iq/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/blend-iq/go-pro`,
      billing_address_collection: "required",
      phone_number_collection: { enabled: true },
      branding_settings: {
        background_color: "#fff4f6",
        button_color: "#111111",
        border_style: "rounded",
        display_name: "Quantum Beauty Group",
        font_family: "default",
        logo: {
          type: "url",
          url: `${origin}/apple-icon.png`,
        },
      },
    });

    return NextResponse.json({ url: session.url }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Stripe checkout creation failed.");

    return NextResponse.json({ error: "Unable to create checkout session" }, { status: 500 });
  }
}
