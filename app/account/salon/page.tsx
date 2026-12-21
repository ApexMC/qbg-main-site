import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardBackLink, DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { formatRent } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/organizations";
import { requireSalonAccount } from "@/lib/salon/access";
import { rentOverview } from "@/lib/salon/rent";
import { openRentBilling } from "./actions";

export const metadata: Metadata = { title: "Salon portal" };

async function BoothRent({ userId, weekly }: { userId: string; weekly: number }) {
  const billing = await rentOverview(userId).catch(() => null);
  return (
    <DashboardSection id="rent" title="Booth rent">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <CreditCard className="size-6 text-primary" aria-hidden />
          <p><strong className="text-2xl tabular-nums">{formatRent(weekly)}</strong> per week</p>
          {billing?.status && <Badge>{formatRole(billing.status)}</Badge>}
        </div>
        {!billing ? (
          <p role="alert">Billing is temporarily unavailable. Refresh to try again.</p>
        ) : (
          <>
            {billing.status ? (
              <div className="space-y-2 text-sm">
                {billing.periodEnd && (
                  <p>{billing.ends ? "Subscription ends" : "Current billing period ends"}{" "}
                    {new Date(billing.periodEnd * 1000).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Chicago" })}.
                  </p>
                )}
                <p className="text-muted-foreground">Manage your payment method and view invoices in Stripe.</p>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Your first payment goes to Quantum Beauty Group at checkout. Stripe charges your card weekly until canceled.
                </p>
                <ActionForm action={openRentBilling.bind(null, "checkout")} submitLabel="Set up weekly payments" />
              </>
            )}
            {billing.hasCustomer && (
              <ActionForm action={openRentBilling.bind(null, "manage")}
                submitLabel={billing.status ? "Manage booth rent" : "Billing history"} variant="outline" />
            )}
          </>
        )}
      </div>
    </DashboardSection>
  );
}

export default async function SalonPortalPage() {
  const { user, account } = await requireSalonAccount();
  return (
    <main className="qbg-section qbg-glow min-h-[70vh]">
      <div className="mx-auto max-w-3xl space-y-6 px-5 sm:px-8">
        <DashboardBackLink href="/account">Account</DashboardBackLink>
        <header className="wrap-anywhere">
          <p className="qbg-eyebrow">Salon portal</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Welcome, {account.first_name}</h1>
        </header>
        {account.role === "booth_renter" && account.weekly_cents && (
          <BoothRent userId={user.id} weekly={account.weekly_cents} />
        )}
        <DashboardSection id="profile" title="Salon profile">
          <div className="space-y-2 wrap-anywhere">
            <p className="font-semibold">{account.first_name} {account.last_name} <Badge variant="secondary">{formatRole(account.role)}</Badge></p>
            <p className="text-sm text-muted-foreground">{account.email}</p>
            {account.phone && <p className="text-sm text-muted-foreground">{account.phone}</p>}
          </div>
        </DashboardSection>
      </div>
    </main>
  );
}
