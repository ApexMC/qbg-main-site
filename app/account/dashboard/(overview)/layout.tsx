import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { getDisplayName } from "@/lib/auth";
import { requireBusinessDashboardAccess } from "@/lib/business-dashboard";
import { formatRole } from "@/lib/utils";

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
          <Badge className="self-start sm:self-auto">{formatRole(membership.role)}</Badge>
        </header>

        {children}
      </div>
    </main>
  );
}
