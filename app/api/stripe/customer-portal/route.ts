import Stripe from "stripe";
import { getBillingAccount } from "@/lib/billing";
import { SITE_URL } from "@/lib/seo";

export async function POST() {
  try {
    const account = await getBillingAccount();
    if (!account) return Response.json({ error: "Please sign in to manage billing." }, { status: 401 });
    if (!account.customerId) {
      return Response.json(
        { error: "There’s no Stripe subscription linked to your account." },
        { status: 404 },
      );
    }
    if (!process.env.STRIPE_SECRET_KEY) throw new Error("Billing is not configured.");
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.billingPortal.sessions.create({
      customer: account.customerId,
      return_url: `${SITE_URL}/account`,
    });
    return Response.json({ url: session.url }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "We couldn’t open billing. Please try again later." }, { status: 503 });
  }
}
