import { LoadingStatus } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { getMyInvitations, getMyMemberships } from "@/lib/organizations";
import { mySalonAccount } from "@/lib/salon/access";
import { AccountCards } from "./account-cards";

/**
 * Which cards appear depends on the person, so look that up rather than guess and have the
 * page jump. The page shares these lookups, and a link's prefetch makes them ahead of time.
 */
export default async function AccountLoading() {
  const user = await requireUser("/account");
  const [memberships, dashboardMembership, invitations, salon] = await Promise.all([
    getMyMemberships(),
    getBusinessDashboardMembership(),
    getMyInvitations().catch(() => null),
    mySalonAccount(user.id).catch(() => null),
  ]);
  return (
    <>
      <LoadingStatus>Loading your account…</LoadingStatus>
      <AccountCards {...{ memberships, dashboardMembership, invitations, salon }} />
    </>
  );
}
