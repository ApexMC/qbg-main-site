import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { PRO_LOOKUP_KEY } from "@/lib/plan";
import { syncRentBilling, syncRentInvoice } from "@/lib/salon/rent";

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
    if (
      event.type === "invoice.created" ||
      event.type === "invoice.paid" ||
      event.type === "invoice.payment_failed" ||
      event.type === "invoice.voided" ||
      event.type === "invoice.marked_uncollectible"
    ) {
      const { id, parent, collection_method } = event.data.object;
      if (!parent?.subscription_details?.metadata?.qbg_contract) return received();
      // Card rent is listed once Stripe has tried the card.
      if (event.type === "invoice.created" && collection_method !== "send_invoice") return received();
      // Stripe can deliver events out of order, so this reads the invoice's current state.
      await syncRentInvoice(id);
      return received();
    }
    let subscriptionId: string;
    let userId: string | null = null;
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      if (
        session.mode !== "subscription" ||
        !session.subscription ||
        (!session.client_reference_id && !session.metadata?.qbg_contract)
      )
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
    const contract = subscription.metadata?.qbg_contract;
    if (contract) {
      // Checkout cannot set an end date, and a canceled subscription can be
      // resumed in the Stripe Dashboard. Reapply the contract's end each time.
      await syncRentBilling(contract);
      return received();
    }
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
  } catch (error) {
    console.error("Subscription sync failed", event.id, error);
    return new Response("Subscription sync failed", { status: 500 });
  }
}
