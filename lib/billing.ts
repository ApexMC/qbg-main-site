import "server-only";
import { getCurrentUser } from "@/lib/auth";
import createClient from "@/app/supabase/server";

// Read with the caller's cookies. Only the webhook needs service-role access.
export async function getBillingAccount() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Subscriptions")
    .select("stripe_customer_id, stripe_subscription_id, status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("Subscription lookup failed.", { cause: error });
  return {
    user,
    customerId: data?.stripe_customer_id,
    subscriptionId: data?.stripe_subscription_id,
    hasSubscription: Boolean(
      data?.stripe_subscription_id && !["canceled", "incomplete_expired"].includes(data.status),
    ),
  };
}
