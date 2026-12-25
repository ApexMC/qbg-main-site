import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BillingManager } from "@/components/billing/billing-manager";
import { requireSalonAccount } from "@/lib/salon/access";
import { getBillingOverview } from "@/lib/self-service-billing";

export const metadata: Metadata = { title: "Booth rent billing" };

export default async function RentBillingPage() {
  const { account } = await requireSalonAccount();
  if (account.role !== "booth_renter") notFound();
  const billing = await getBillingOverview("rent").catch((error) => {
    console.error("Unable to load rent billing.", error);
    return undefined;
  });
  if (billing) return <BillingManager billing={billing} />;
  return (
    <p role={billing === null ? undefined : "alert"}>
      {billing === null
        ? "You haven’t set up rent payments yet. Start from the salon portal."
        : "Billing is temporarily unavailable. Refresh to try again."}
    </p>
  );
}
