import type { ReactNode } from "react";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { PortalContractsSkeleton } from "@/components/salon/portal-contracts";
import { Badge } from "@/components/ui/badge";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import type { SalonAccount } from "@/lib/salon/access";
import { formatRole } from "@/lib/utils";

export function BoothRentSkeleton() {
  return (
    <DashboardSection id="rent" title="Booth rent">
      <LoadingStatus>Loading your booth rent…</LoadingStatus>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="size-6" />
          <p><strong className="text-2xl"><Skeleton className="w-24" /></strong> <Skeleton className="w-24" /></p>
          <Skeleton className="h-6.5 w-16 rounded-full" />
        </div>
        <div className="space-y-2 text-sm">
          <p><Skeleton className="w-72" /></p>
          <p><Skeleton className="w-96" /></p>
        </div>
        <Skeleton className="block h-10 w-40 rounded-lg" />
      </div>
    </DashboardSection>
  );
}

/** The portal for this person's role. Contracts and rent are placeholders unless given. */
export function PortalSections({
  account, contracts = <PortalContractsSkeleton />, rent = <BoothRentSkeleton />,
}: { account: SalonAccount; contracts?: ReactNode; rent?: ReactNode }) {
  return (
    <>
      {account.renter_id && contracts}
      {account.role === "booth_renter" && rent}
      <DashboardSection id="profile" title="Salon profile">
        <div className="space-y-2 wrap-anywhere">
          <p className="font-semibold">{account.first_name} {account.last_name} <Badge variant="secondary">{formatRole(account.role)}</Badge></p>
          <p className="text-sm text-muted-foreground">{account.email}</p>
          {account.phone && <p className="text-sm text-muted-foreground">{account.phone}</p>}
        </div>
      </DashboardSection>
    </>
  );
}

