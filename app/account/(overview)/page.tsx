import { requireUser } from "@/lib/auth";
import { getBillingAccount } from "@/lib/billing";
import { getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { getMyInvitations, getMyMemberships } from "@/lib/organizations";
import { mySalonAccount } from "@/lib/salon/access";
import { createPageMetadata } from "@/lib/seo";
import { AccountCards } from "./account-cards";

export const metadata = createPageMetadata({
  title: "Account",
  description: "Manage your Quantum Beauty Group account, organizations, and BlendIQ billing details.",
  path: "/account",
  noIndex: true,
});

export default async function UserAccountPage() {
  const user = await requireUser("/account");
  const [memberships, dashboardMembership, invitations, billing, salon] = await Promise.all([
    getMyMemberships(),
    getBusinessDashboardMembership(),
    getMyInvitations().catch((error) => {
      console.error("Unable to load the account’s invitations.", error);
      return null;
    }),
    getBillingAccount().catch((error) => {
      console.error("Unable to load the account’s billing.", error);
      return null;
    }),
    mySalonAccount(user.id).catch((error) => {
      console.error("Unable to load the account’s salon access.", error);
      return null;
    }),
  ]);
  return <AccountCards {...{ memberships, dashboardMembership, invitations, billing, salon }} />;
}
