import Link from "next/link";
import { ProCheckout } from "@/components/checkout/pro-checkout";
import { Button } from "@/components/ui/button";
import { isAuthConfigured } from "@/lib/auth";
import { getBillingAccount } from "@/lib/billing";
import { ProPlan } from "./pro-plan";

export default async function CheckoutPage() {
  const billing = await getBillingAccount();
  return (
    <ProPlan>
      {!isAuthConfigured() ? (
        <p role="alert">Checkout is temporarily unavailable.</p>
      ) : !billing ? (
        <Button size="lg" className="w-full" asChild>
          <Link href="/sign-in?next=%2Fblend-iq%2Fgo-pro">Sign in to subscribe</Link>
        </Button>
      ) : billing.hasSubscription ? (
        <Button size="lg" className="w-full" asChild>
          <Link href="/account/billing">Manage existing plan</Link>
        </Button>
      ) : (
        <ProCheckout />
      )}
    </ProPlan>
  );
}
