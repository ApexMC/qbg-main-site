import type { Metadata } from "next";
import Link from "next/link";
import { BillingManager } from "@/components/billing/billing-manager";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getBillingOverview } from "@/lib/self-service-billing";

export const metadata: Metadata = { title: "BlendIQ billing" };

export default async function BillingPage() {
  await requireUser("/account/billing");
  const billing = await getBillingOverview("blendiq").catch((error) => {
    console.error("Unable to load BlendIQ billing.", error);
    return undefined;
  });
  if (billing) return <BillingManager billing={billing} />;
  if (billing === undefined) return <p role="alert">Billing is temporarily unavailable. Refresh to try again.</p>;
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">You don’t have a BlendIQ subscription yet.</p>
      <Button asChild><Link href="/blend-iq/go-pro">See BlendIQ Pro</Link></Button>
    </div>
  );
}
