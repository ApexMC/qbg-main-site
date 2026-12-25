import { DashboardBackLink, RecordHeader } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { roleLabel } from "@/lib/organization-roles";
import { requireOrganizationManager } from "@/lib/organizations";

export default async function OrganizationLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  const { membership } = await requireOrganizationManager((await params).organizationId);
  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">
        <DashboardBackLink href="/account">Account</DashboardBackLink>
        <RecordHeader eyebrow="Members and roles" title={membership.organizationName} badge={<Badge>{roleLabel(membership.role)}</Badge>} />
        {children}
      </div>
    </main>
  );
}
