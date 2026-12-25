import type { Metadata } from "next";
import { getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { getOrganizationPeople, requireOrganizationManager } from "@/lib/organizations";
import { OrganizationMembers } from "./organization-members";

export const metadata: Metadata = { title: "Members and roles" };

export default async function OrganizationPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const { user, membership } = await requireOrganizationManager(organizationId);
  const [people, dashboard] = await Promise.all([
    getOrganizationPeople(organizationId),
    getBusinessDashboardMembership(),
  ]);
  return (
    <OrganizationMembers
      {...people}
      viewer={{ userId: user.id, role: membership.role }}
      organizationId={organizationId}
      qbg={dashboard?.organizationId === organizationId}
    />
  );
}
