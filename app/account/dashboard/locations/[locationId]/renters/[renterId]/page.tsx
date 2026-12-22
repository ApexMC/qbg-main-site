import type { Metadata } from "next";
import { editRenter } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardBackLink, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { Editor, RenterFields } from "@/components/business-dashboard/record-fields";
import { RentLedger } from "@/components/business-dashboard/rent-ledger";
import { RentalContracts } from "@/components/business-dashboard/rental-contracts";
import { getRenterRecords, locationPath, requireBoothRenter } from "@/lib/business-locations";
import { formatRent, salonToday } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/organizations";
import { rentSubscriptionStatus } from "@/lib/salon/rent";

export const metadata: Metadata = { title: "Booth Renter" };

export default async function BoothRenterPage({
  params,
}: { params: Promise<{ locationId: string; renterId: string }> }) {
  const { locationId, renterId } = await params;
  const context = await requireBoothRenter(locationId, renterId);
  const { location, renter } = context;
  const [{ invoices, contracts, attachedPdfs }, subscription] = await Promise.all([
    getRenterRecords(context),
    rentSubscriptionStatus(renter.id).then((status) => (status ? formatRole(status) : "Not set up"), () => "Status unavailable"),
  ]);
  const today = salonToday();

  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">
        <DashboardBackLink href={locationPath(location.id)}>{location.name}</DashboardBackLink>
        <header className="mt-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-7">
          <div className="min-w-0">
            <p className="qbg-eyebrow">Booth renter</p>
            <h1 className="mt-3 wrap-anywhere text-4xl font-bold tracking-tight">{renter.name}</h1>
            <p className="mt-2 wrap-anywhere text-muted-foreground">{renter.booth || "Booth unassigned"}</p>
          </div>
          <RecordStatus status={formatRole(renter.status)} />
        </header>
        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,1fr)] xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="space-y-5 lg:col-span-2">
            <dl className="grid max-w-xl grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-card p-4">
                <dt className="text-sm text-muted-foreground">Outstanding rent</dt>
                <dd className="mt-1 wrap-anywhere text-2xl font-bold tabular-nums">{formatRent(renter.outstanding_cents)}</dd>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <dt className="text-sm text-muted-foreground">Overdue rent</dt>
                <dd className="mt-1 wrap-anywhere text-2xl font-bold tabular-nums">{formatRent(renter.overdue_cents)}</dd>
              </div>
            </dl>
            <div className="max-w-3xl">
              {(renter.email || renter.phone || renter.notes) && (
                <div className="mb-3 space-y-1.5 text-sm text-muted-foreground">
                  {renter.email && <p className="wrap-anywhere">{renter.email}</p>}
                  {renter.phone && <p className="wrap-anywhere">{renter.phone}</p>}
                  {renter.notes && <p className="wrap-anywhere whitespace-pre-wrap">{renter.notes}</p>}
                </div>
              )}
              <Editor label="Edit renter details">
                <ActionForm action={editRenter.bind(null, location.id, renter.id)} submitLabel="Save renter">
                  <RenterFields renter={renter} />
                </ActionForm>
              </Editor>
            </div>
          </div>
          <RentLedger invoices={invoices} subscription={subscription} today={today} />
          <RentalContracts locationId={location.id} renterId={renter.id} contracts={contracts} attachedPdfs={attachedPdfs} today={today} />
        </div>
      </div>
    </main>
  );
}
