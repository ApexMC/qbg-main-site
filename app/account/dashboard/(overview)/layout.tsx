import Link from "next/link";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDisplayName } from "@/lib/auth";
import { requireBusinessDashboardAccess } from "@/lib/business-dashboard";
import { managesPeople, roleLabel } from "@/lib/organization-roles";
import { organizationPath } from "@/lib/organizations";

export default async function BusinessDashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, membership } = await requireBusinessDashboardAccess();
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
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Badge>{roleLabel(membership.role)}</Badge>
            {managesPeople(membership.role) && (
              <Button asChild variant="outline">
                <Link href={organizationPath(membership.organizationId)}>Members and roles</Link>
              </Button>
            )}
          </div>
        </header>

        {children}
      </div>
    </main>
  );
}
