import { ChartColumn } from "lucide-react";
import { EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { LocationsCard } from "@/components/business-dashboard/locations-card";
import { getBusinessDashboardContext } from "@/lib/business-dashboard";
import { getBusinessLocations } from "@/lib/business-locations";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Business Dashboard",
  description: "Quantum Beauty Group business dashboard for owners and team members.",
  path: "/account/dashboard",
  noIndex: true,
});

export default async function BusinessDashboardPage() {
  const context = await getBusinessDashboardContext();
  const { role } = context.membership;
  if (role === "owner") return <LocationsCard locations={await getBusinessLocations(context)} />;
  if (role !== "member") return null;
  return (
    <section aria-labelledby="data-views-heading" className="mt-10 rounded-xl border border-dashed border-border py-6">
      <h2 id="data-views-heading" className="sr-only">Data views</h2>
      <EmptyState Icon={ChartColumn} title="No data views yet">
        Business data will appear here once its data sources are connected.
      </EmptyState>
    </section>
  );
}
