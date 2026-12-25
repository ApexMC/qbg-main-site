import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import { locationPath, requireLocationOwner } from "@/lib/business-locations";

export default async function LocationLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ locationId: string }> }) {
  await requireLocationOwner(locationPath((await params).locationId));
  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">
        <DashboardBackLink href={BUSINESS_DASHBOARD_PATH}>Business dashboard</DashboardBackLink>
        {children}
      </div>
    </main>
  );
}
