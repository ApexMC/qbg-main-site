import Link from "next/link";
import { ArrowRight, ChartColumn, Users } from "lucide-react";
import { managesSalon, ROSTER_PATH } from "@/lib/salon/access";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { LocationsCard } from "@/components/business-dashboard/locations-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getDisplayName } from "@/lib/auth";
import { getBusinessDashboardContext } from "@/lib/business-dashboard";
import { getBusinessLocations } from "@/lib/business-locations";
import { formatRole } from "@/lib/organizations";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Business Dashboard",
  description: "Quantum Beauty Group business dashboard for owners and team members.",
  path: "/account/dashboard",
  noIndex: true,
});

export default async function BusinessDashboardPage() {
  const context = await getBusinessDashboardContext();
  const { user, membership } = context;
  const locations = membership.role === "owner" ? await getBusinessLocations(context) : null;

  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">
        <DashboardBackLink href="/account">Account</DashboardBackLink>

        <header className="mt-6 flex wrap-anywhere flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="qbg-eyebrow">Business dashboard</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight">{membership.organizationName}</h1>
            <p className="mt-2 text-muted-foreground">Signed in as {getDisplayName(user)}</p>
          </div>
          <Badge className="self-start sm:self-auto">{formatRole(membership.role)}</Badge>
        </header>

        {managesSalon(membership.role) && (
          <Link href={ROSTER_PATH} className="mt-7 flex items-center gap-4 rounded-2xl border border-border bg-card p-5 hover:border-primary">
            <Users className="size-6 shrink-0 text-primary" aria-hidden />
            <div className="flex-1">
              <h2 className="text-xl font-bold">Salon onboarding</h2>
              <p className="mt-1 text-sm text-muted-foreground">Invite stylists and booth renters and manage portal access.</p>
            </div>
            <ArrowRight className="size-5 shrink-0" aria-hidden />
          </Link>
        )}
        {locations ? <LocationsCard locations={locations} /> : membership.role === "member" && (
          <section aria-labelledby="data-views-heading" className="mt-10">
            <h2 id="data-views-heading" className="sr-only">Data views</h2>
            <Card className="border border-dashed border-border bg-transparent ring-0">
              <CardContent className="flex flex-col items-center px-6 py-14 text-center">
                <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
                  <ChartColumn />
                </span>
                <p className="mt-4 text-lg font-semibold">No data views yet</p>
                <p className="mt-1 max-w-md text-muted-foreground">
                  Business data will appear here once its data sources are connected.
                </p>
              </CardContent>
            </Card>
          </section>
        )}
      </div>
    </main>
  );
}
