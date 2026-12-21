import BillingButton from "@/components/checkout/billing-button";
import { getBillingAccount } from "@/lib/billing";
import Link from "next/link";
import { ArrowRight, Building2, CreditCard, LayoutDashboard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDisplayName, requireUser } from "@/lib/auth";
import { BUSINESS_DASHBOARD_PATH, getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { formatRole, getMyMemberships } from "@/lib/organizations";
import { createPageMetadata } from "@/lib/seo";
import { mySalonAccount, PORTAL_PATH } from "@/lib/salon/access";

export const metadata = createPageMetadata({
  title: "Account",
  description: "Manage your Quantum Beauty Group account, organizations, and BlendIQ billing details.",
  path: "/account",
  noIndex: true,
});

const memberSince = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

export default async function UserAccountPage() {
  const user = await requireUser("/account");
  const [memberships, dashboardMembership, billing, salon] = await Promise.all([
    getMyMemberships(),
    getBusinessDashboardMembership(),
    getBillingAccount().catch(() => null),
    mySalonAccount(user.id).catch(() => null),
  ]);

  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <div className="text-center">
          <p className="qbg-eyebrow">Your QBG account</p>
          <h1 className="mt-4 text-4xl font-bold">Account</h1>
          <p className="mt-3 wrap-anywhere text-muted-foreground">
            Signed in as <span className="font-medium text-foreground">{getDisplayName(user)}</span>
            {user.email && (
              <span className="block text-sm sm:inline sm:before:content-['_·_']">{user.email}</span>
            )}
          </p>
        </div>

        <div className="mt-10 space-y-6">
          {salon && (
            <Card className="bg-primary/5 ring-primary/25">
              <CardHeader>
                <CardTitle>Salon portal <Badge variant="outline">{formatRole(salon.role)}</Badge></CardTitle>
                <CardDescription>
                  {salon.role === "booth_renter" ? "Set up weekly booth rent or manage your payments." : "View your salon profile."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild size="lg">
                  <Link href={PORTAL_PATH}>Open salon portal <ArrowRight data-icon="inline-end" /></Link>
                </Button>
              </CardContent>
            </Card>
          )}
          {dashboardMembership && (
            <Card className="bg-primary/5 ring-primary/25">
              <CardHeader>
                <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <LayoutDashboard />
                </span>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  Business dashboard
                  <Badge variant="outline">{formatRole(dashboardMembership.role)}</Badge>
                </CardTitle>
                <CardDescription>
                  Business data for {dashboardMembership.organizationName} owners and team members.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild size="lg">
                  <Link href={BUSINESS_DASHBOARD_PATH}>
                    Open dashboard <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                <Building2 />
              </span>
              <CardTitle>Organizations</CardTitle>
              <CardDescription>Teams you belong to and your role in each.</CardDescription>
            </CardHeader>
            <CardContent>
              {memberships.length === 0 ? (
                <p className="rounded-xl bg-muted/60 p-4 text-muted-foreground">
                  You aren&apos;t part of an organization yet.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {memberships.map((membership) => (
                    <li key={membership.memberId} className="flex items-center justify-between gap-4 p-4">
                      <div className="min-w-0">
                        <p className="wrap-anywhere font-medium text-foreground">{membership.organizationName}</p>
                        {membership.joinedAt && (
                          <p className="text-xs text-muted-foreground">
                            Member since {memberSince.format(new Date(membership.joinedAt))}
                          </p>
                        )}
                      </div>
                      <Badge variant={membership.role === "owner" ? "default" : "secondary"}>
                        {formatRole(membership.role)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                <CreditCard />
              </span>
              <CardTitle>BlendIQ subscription and billing</CardTitle>
              <CardDescription>
                {!billing
                  ? "Billing is temporarily unavailable. Please try again later."
                  : billing.customerId
                    ? "Update payment details, view invoices, or manage your plan in Stripe."
                    : "You don’t have a Stripe subscription linked to this account."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {billing?.customerId ? (
                <BillingButton />
              ) : (
                <Button asChild variant="outline">
                  <Link href="/contact">Contact support</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
