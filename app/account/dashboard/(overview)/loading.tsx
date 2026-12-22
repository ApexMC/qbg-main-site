import { LocationsCard } from "@/components/business-dashboard/locations-card";
import { requireBusinessDashboardAccess } from "@/lib/business-dashboard";

/** Only owners have anything to wait for. */
export default async function BusinessDashboardLoading() {
  const { membership } = await requireBusinessDashboardAccess();
  return membership.role === "owner" ? <LocationsCard /> : null;
}
