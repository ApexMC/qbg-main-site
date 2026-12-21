import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, UserRoundPlus } from "lucide-react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardBackLink, DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import { renterPath } from "@/lib/business-locations";
import { formatRent } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/organizations";
import { getSalonRoster, type SalonAccount } from "@/lib/salon/access";
import { manageSalonAccount } from "./actions";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Salon onboarding" };

function InvitationStatus({ account }: { account: SalonAccount }) {
  if (account.delivery === "failed") return <p className="text-sm font-semibold text-destructive">Email delivery failed</p>;
  if (!account.setup_expires_at) return <p className="text-sm text-muted-foreground">Send a new setup link.</p>;
  if (new Date(account.setup_expires_at) <= new Date()) return <p className="text-sm text-muted-foreground">Setup link expired</p>;
  return <p className="text-sm text-muted-foreground">{account.delivery === "sent" ? "Invitation sent" : "Delivery unconfirmed"}</p>;
}

const statusColors = {
  active: "bg-success",
  pending: "bg-amber-500",
  archived: "bg-muted-foreground",
};

function RosterRow({ account, owner }: { account: SalonAccount; owner: boolean }) {
  const { id, first_name: first, last_name: last, status, role, location_id, renter_id } = account;
  return (
    <li className="space-y-3 py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold uppercase text-secondary-foreground">
            {first[0]}{last[0]}
          </span>
          <div className="min-w-0 space-y-1 wrap-anywhere">
            <h3 className="font-semibold">{first} {last}</h3>
            <p className="text-sm">{formatRole(role)}{account.weekly_cents && ` · ${formatRent(account.weekly_cents)}/week`}</p>
            <p className="text-sm text-muted-foreground">{account.email}{account.phone && ` · ${account.phone}`}</p>
            {owner && location_id && renter_id && (
              <Link href={renterPath(location_id, renter_id)} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                Rental history <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        </div>
        <Badge variant="outline" className="gap-1.5"><span className={`size-2 rounded-full ${statusColors[status]}`} />{formatRole(status)}</Badge>
      </div>
      {status === "pending" && <InvitationStatus account={account} />}
      <div className="flex flex-wrap items-start gap-3">
        {status === "pending" &&
          <ActionForm action={manageSalonAccount.bind(null, id, "resend")} submitLabel="Resend link" variant="outline" />}
        {status === "archived" ? (
          <ActionForm action={manageSalonAccount.bind(null, id, "restore")} submitLabel="Restore access" variant="outline" />
        ) : (
          <details className="min-w-0 open:w-full">
            <summary className="cursor-pointer py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground">Archive</summary>
            <ActionForm action={manageSalonAccount.bind(null, id, "archive")} submitLabel="Confirm archive" variant="destructive">
              <p className="text-sm text-muted-foreground">
                This blocks salon access and expires setup links. History stays available.
                {role === "booth_renter" && " Any weekly Stripe subscription continues until canceled."}
              </p>
            </ActionForm>
          </details>
        )}
      </div>
    </li>
  );
}

export default async function SalonOnboardingPage({ searchParams }: {
  searchParams: Promise<{ location?: string }>;
}) {
  const { accounts, locations, owner } = await getSalonRoster();
  const { location } = await searchParams;
  const selected = locations.find(({ id }) => id === location)?.id;
  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">
        <DashboardBackLink href={BUSINESS_DASHBOARD_PATH}>Business dashboard</DashboardBackLink>
        <header className="my-7">
          <p className="qbg-eyebrow">Salon onboarding</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Stylists &amp; booth renters</h1>
        </header>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(360px,2fr)_minmax(0,3fr)]">
          <DashboardSection id="onboarding" title="Add a team member">
            <OnboardingForm locations={locations} locationId={selected} owner={owner} />
          </DashboardSection>
          <DashboardSection id="roster" title="Salon roster">
            {accounts.length ? (
              <ul className="divide-y divide-border">
                {accounts.map((account) => <RosterRow key={account.id + account.status} account={account} owner={owner} />)}
              </ul>
            ) : (
              <div className="px-4 py-10 text-center">
                <UserRoundPlus className="mx-auto mb-3 size-7 text-primary" aria-hidden />
                <p className="font-semibold">No salon accounts yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Add a stylist or booth renter to give them portal access.</p>
              </div>
            )}
          </DashboardSection>
        </div>
      </div>
    </main>
  );
}
