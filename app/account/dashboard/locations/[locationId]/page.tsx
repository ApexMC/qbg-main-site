import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { editLocation } from "@/app/account/dashboard/locations/actions";
import { ROSTER_PATH } from "@/lib/salon/access";
import { Button } from "@/components/ui/button";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardBackLink, DashboardSection, RecordStatus, RentMetrics } from "@/components/business-dashboard/dashboard-ui";
import { Editor, LocationFields } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import { getBoothRenters, renterPath, requireBusinessLocation } from "@/lib/business-locations";
import { formatRent } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/organizations";

export const metadata: Metadata = { title: "Location Dashboard" };

export default async function LocationDashboardPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const context = await requireBusinessLocation(locationId);
  const { location } = context;
  const isSalon = location.kind === "salon";
  const renters = isSalon ? await getBoothRenters(context) : [];

  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">
        <DashboardBackLink href={BUSINESS_DASHBOARD_PATH}>Business dashboard</DashboardBackLink>
        <header className="mt-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-7">
          <div className="min-w-0">
            <p className="qbg-eyebrow">Location dashboard</p>
            <h1 className="mt-3 wrap-anywhere text-4xl font-bold tracking-tight">{location.name}</h1>
            {location.address && (
              <p className="mt-2 flex items-start gap-2 wrap-anywhere text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /> {location.address}
              </p>
            )}
          </div>
          <Badge variant="secondary">{isSalon ? "Salon" : "Location"}</Badge>
        </header>

        <div className="mt-7 space-y-6">
          {isSalon && (
            <>
              <section aria-labelledby="booth-overview-heading">
                <h2 id="booth-overview-heading" className="mb-3 text-lg font-bold tracking-tight">Booth rental overview</h2>
                <RentMetrics totals={location} />
              </section>
              <DashboardSection id="booth-renters" title="Booth renters"
                description="Open a renter to review their agreement, rent charges, and payment history.">
                <Button asChild>
                  <Link href={`${ROSTER_PATH}?location=${location.id}`}>Onboard a booth renter</Link>
                </Button>
                {renters.length ? (
                  <ul className="mt-4 divide-y divide-border">
                    {renters.map((renter) => (
                      <li key={renter.id}>
                        <Link href={renterPath(location.id, renter.id)}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 rounded-lg px-1 py-3.5 focus-visible:outline-2 focus-visible:outline-ring hover:bg-accent/60 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center sm:px-3">
                          <span>
                            <span className="block wrap-anywhere font-semibold">{renter.name}</span>
                            <span className="mt-0.5 block wrap-anywhere text-xs text-muted-foreground">
                              {renter.booth || "Booth unassigned"}
                            </span>
                          </span>
                          <span className="col-start-1 flex flex-wrap items-center gap-2 sm:col-start-2">
                            <RecordStatus status={formatRole(renter.status)} />
                            <span className={renter.overdue_cents ? "font-medium text-destructive" : "text-muted-foreground"}>
                              {formatRent(renter.outstanding_cents)} outstanding
                            </span>
                          </span>
                          <ArrowUpRight className="col-start-2 row-start-1 mt-1 size-4 shrink-0 text-primary sm:col-start-3 sm:mt-0" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-4 text-sm text-muted-foreground">Add your first renter to start managing booth rentals.</p>}
              </DashboardSection>
            </>
          )}

          <Editor label="Edit location details">
            <ActionForm action={editLocation.bind(null, location.id)} submitLabel="Save location">
              <LocationFields location={location} />
            </ActionForm>
          </Editor>
        </div>
      </div>
    </main>
  );
}
