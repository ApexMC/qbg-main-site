import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { getDisplayName } from "@/lib/auth";
import { requireBusinessDashboardAccess } from "@/lib/business-dashboard";
import { managesSalon, ROSTER_PATH } from "@/lib/salon/access";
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

        {managesSalon(membership.role) && (
          <Link href={ROSTER_PATH} className="mt-7 flex items-center gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary">
            <Users className="size-6 shrink-0 text-primary" aria-hidden />
            <div className="flex-1">
              <h2 className="text-xl font-bold">Salon onboarding</h2>
              <p className="mt-1 text-sm text-muted-foreground">Invite stylists and booth renters and manage portal access.</p>
            </div>
            <ArrowRight className="size-5 shrink-0" aria-hidden />
          </Link>
        )}
        {children}
      </div>
    </main>
  );
}
