import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, CreditCard } from "lucide-react";
import { DashboardSection, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { RentCheckout } from "@/components/checkout/rent-checkout";
import { PortalContracts, PortalContractsSkeleton } from "@/components/salon/portal-contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRent, formatRentalDate, invoiceStatus, RENT_SCHEDULES, salonToday, type RentInvoice } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/utils";
import { PORTAL_PATH, requireSalonAccount } from "@/lib/salon/access";
import { portalContracts } from "@/lib/salon/contracts";
import { rentOverview } from "@/lib/salon/rent";
import { BoothRentSkeleton, PortalSections } from "./portal-sections";

export const metadata: Metadata = { title: "Salon portal" };

async function RentalContracts({ renterId }: { renterId: string }) {
  const contracts = await portalContracts(renterId).catch((error) => {
    console.error("Unable to load the renter’s contracts.", error);
    return null;
  });
  return <PortalContracts contracts={contracts} />;
}

const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

function UnpaidRent({ unpaid }: { unpaid: RentInvoice[] }) {
  if (!unpaid.length) return <p className="font-medium">You’re all paid up.</p>;
  const today = salonToday();
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {unpaid.map((invoice) => (
        <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 sm:px-5">
          <p><strong className="tabular-nums">{formatRent(invoice.amount_cents)}</strong> due {formatRentalDate(invoice.due_on)}</p>
          <RecordStatus status={invoiceStatus(invoice, today)} />
        </li>
      ))}
    </ul>
  );
}

async function BoothRent({ userId }: { userId: string }) {
  const billing = await rentOverview(userId).catch((error) => {
    console.error("Unable to load the renter’s billing.", error);
    return null;
  });
  const contract = billing?.contract;
  const schedule = contract && RENT_SCHEDULES[contract.cadence].label;
  const Icon = billing?.cash ? Banknote : CreditCard;
  return (
    <DashboardSection id="rent" title="Booth rent">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Icon className="size-6 text-primary" aria-hidden />
          {contract && <p><strong className="text-2xl tabular-nums">{formatRent(contract.amount_cents)}</strong> {schedule}</p>}
          {billing?.status && <Badge>{billing.cash ? "Cash payments" : formatRole(billing.status)}</Badge>}
        </div>
        {!billing ? (
          <p role="alert">Billing is temporarily unavailable. Refresh to try again.</p>
        ) : (
          <>
            {billing.status ? (
              <div className="space-y-2 text-sm">
                {billing.cash && <UnpaidRent unpaid={billing.unpaid} />}
                {billing.cash && billing.nextRent && <p>Your next rent is due {day(billing.nextRent)}.</p>}
                {billing.periodEnd && (!billing.cash || billing.ends) && (
                  <p>{billing.cash ? "Rent ends" : billing.ends ? "Subscription ends" : "Current billing period ends"} {day(billing.periodEnd)}.</p>
                )}
                <p className="text-muted-foreground">
                  {billing.cash
                    ? "Pay in cash at the salon. Once your salon records a payment, you can download the paid invoice."
                    : "Manage your payment method, pay open invoices and download past ones."}
                </p>
              </div>
            ) : !contract ? (
              <p className="text-sm text-muted-foreground">You can set up payments here once your rental contract is signed.</p>
            ) : !billing.started ? (
              <p className="text-sm text-muted-foreground">Your contract starts {formatRentalDate(contract.starts_on)}. Come back then to set up payments.</p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Your first payment goes to Quantum Beauty Group today. Your card is then charged {schedule}
                  {contract.ends_on ? ` until your contract ends on ${formatRentalDate(contract.ends_on)}.` : " until your contract ends."}
                </p>
                <p className="text-sm text-muted-foreground">Prefer to pay in cash? Ask your salon to set it up before you add a card.</p>
                <RentCheckout />
              </>
            )}
            {billing.hasCustomer && (
              <Button asChild variant="outline">
                <Link href={`${PORTAL_PATH}/billing`}>{billing.status ? "Manage booth rent" : "Billing history"}</Link>
              </Button>
            )}
          </>
        )}
      </div>
    </DashboardSection>
  );
}

/** Contracts come from the database and rent from Stripe, so neither waits for the other. */
export default async function SalonPortalPage() {
  const { user, account } = await requireSalonAccount();
  return (
    <PortalSections
      account={account}
      contracts={account.renter_id && (
        <Suspense fallback={<PortalContractsSkeleton />}><RentalContracts renterId={account.renter_id} /></Suspense>
      )}
      rent={<Suspense fallback={<BoothRentSkeleton />}><BoothRent userId={user.id} /></Suspense>}
    />
  );
}
