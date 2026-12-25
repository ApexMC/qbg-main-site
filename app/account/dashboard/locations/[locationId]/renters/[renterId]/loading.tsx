import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { RentLedgerSkeleton } from "@/components/business-dashboard/rent-ledger";
import { RentalContractsSkeleton } from "@/components/business-dashboard/rental-contracts";
import { RenterProfile } from "@/components/business-dashboard/renter-profile";
import { Skeleton } from "@/components/ui/skeleton";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";

export default function BoothRenterLoading() {
  return (
    <>
      <DashboardBackLink href={BUSINESS_DASHBOARD_PATH}><span><Skeleton className="w-24" /></span></DashboardBackLink>
      <RenterProfile>
        <RentLedgerSkeleton />
        <RentalContractsSkeleton />
      </RenterProfile>
    </>
  );
}
