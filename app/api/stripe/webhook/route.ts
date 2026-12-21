import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { PRO_LOOKUP_KEY } from "@/lib/plan";

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing stripe-signature", { status: 400 });
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } =
    process.env;
  if (
    !STRIPE_SECRET_KEY ||
    !STRIPE_WEBHOOK_SECRET ||
    !NEXT_PUBLIC_SUPABASE_URL ||
    !SUPABASE_SERVICE_ROLE_KEY
  ) {
    return new Response("Webhook unavailable", { status: 503 });
  }

  const stripe = new Stripe(STRIPE_SECRET_KEY);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, STRIPE_WEBHOOK_SECRET);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const received = () => Response.json({ received: true });
  const supabase = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  try {
    if (event.type === "invoice.paid") {
      const invoice = event.data.object;
      // Older Stripe endpoints put subscription_details directly on the invoice.
      const legacy = invoice as Stripe.Invoice & { subscription_details?: Stripe.Invoice.Parent.SubscriptionDetails };
      const details = invoice.parent?.subscription_details ?? legacy.subscription_details;
      const accountId = details?.metadata?.qbg_salon_account;
      if (!accountId || invoice.amount_paid === 0) return received();
      const customer = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      const start = invoice.lines.data[0]?.period.start;
      const paid = invoice.status_transitions.paid_at;
      if (!customer || !start || !paid || invoice.currency !== "usd" || invoice.status !== "paid")
        throw new Error("Invalid booth rent receipt.");
      const { error } = await supabase.rpc("record_booth_invoice", {
        account_id: accountId,
        customer_id: customer,
        invoice_id: invoice.id,
        cents: invoice.amount_paid,
        period_start: new Date(start * 1000).toISOString(),
        paid_at: new Date(paid * 1000).toISOString(),
      });
      if (error) throw error;
      return received();
    }
    let subscriptionId: string;
    let userId: string | null = null;
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      if (session.mode !== "subscription" || !session.client_reference_id || !session.subscription)
        return received();
      userId = session.client_reference_id;
      subscriptionId =
        typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      subscriptionId = event.data.object.id;
    } else {
      return received();
    }

    // Stripe can deliver events out of order. Read current state before persisting.
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    if (subscription.metadata?.qbg_salon_account) return received();
    const item = subscription.items.data[0];
    const fields = {
      status: subscription.status,
      stripe_price_id: item?.price.id ?? null,
      current_period_end: item?.current_period_end
        ? new Date(item.current_period_end * 1000).toISOString()
        : null,
      updated_at: new Date().toISOString(),
    };

    // The shared schema uses user_id as the unique key for subscriptions.
    if (userId) {
      if (
        item?.price.lookup_key !== PRO_LOOKUP_KEY ||
        ["canceled", "incomplete_expired"].includes(subscription.status)
      )
        return received();
      const { error } = await supabase.from("Subscriptions").upsert(
        {
          ...fields,
          user_id: userId,
          stripe_customer_id:
            typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
          stripe_subscription_id: subscription.id,
        },
        { onConflict: "user_id" },
      );
      if (error) throw error;
    } else {
      // An event for an old plan must never cancel a replacement plan.
      const { error } = await supabase
        .from("Subscriptions")
        .update(fields)
        .eq("stripe_subscription_id", subscription.id);
      if (error) throw error;
    }
    return received();
  } catch {
    console.error("Subscription sync failed", event.id);
    return new Response("Subscription sync failed", { status: 500 });
  }
}
