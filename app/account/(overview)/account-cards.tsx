import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, CreditCard, LayoutDashboard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { getBillingAccount } from "@/lib/billing";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import { managesPeople, roleLabel } from "@/lib/organization-roles";
import { organizationPath, type MyInvitation, type OrganizationMembership } from "@/lib/organizations";
import { PORTAL_PATH, type SalonAccount } from "@/lib/salon/access";
import { formatRole } from "@/lib/utils";
import { InvitationList } from "./invitation-list";

const memberSince = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

export function AccountCards({ salon, dashboardMembership, memberships, invitations, billing }: {
  salon: SalonAccount | null;
  dashboardMembership: OrganizationMembership | null;
  memberships: OrganizationMembership[];
  /** Null when they could not be loaded. */
  invitations: MyInvitation[] | null;
  /** Undefined while loading. Null when billing could not be reached. */
  billing?: Awaited<ReturnType<typeof getBillingAccount>>;
}) {
  return (
    <div className="mt-10 space-y-6">
      {salon && (
        <Card className="bg-primary/5 ring-primary/25">
          <CardHeader>
            <CardTitle>Salon portal <Badge variant="outline">{formatRole(salon.role)}</Badge></CardTitle>
            <CardDescription>
              {salon.role === "booth_renter" ? "Review your contract, set up booth rent or manage your payments." : "View your salon profile."}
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
              <Badge variant="outline">{roleLabel(dashboardMembership.role)}</Badge>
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
        <CardContent className="space-y-3">
          {invitations
            ? <InvitationList invitations={invitations} />
            : <p role="alert">We couldn’t check for invitations. Refresh to try again.</p>}
          {memberships.length === 0 ? (
            <p className="rounded-xl bg-muted/60 p-4 text-muted-foreground">
              No organizations yet. A team appears here once you accept its invitation.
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
                    {managesPeople(membership.role) && (
                      <Link href={organizationPath(membership.organizationId)} className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline">
                        Members and roles <ArrowUpRight className="size-4" aria-hidden />
                      </Link>
                    )}
                  </div>
                  <Badge variant={membership.role === "owner" ? "default" : "secondary"}>
                    {roleLabel(membership.role)}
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
            {billing === undefined ? <><Skeleton className="w-72" /> <Skeleton className="w-20 sm:hidden" /></>
              : !billing ? "Billing is temporarily unavailable. Please try again later."
              : billing.customerId ? "Update payment details, view invoices, or manage your plan."
              : "You don’t have a subscription linked to this account."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {billing === undefined ? (
            <Skeleton className="block h-12 w-56 rounded-lg" />
          ) : billing?.customerId ? (
            <Button asChild size="lg">
              <Link href="/account/billing">Manage subscription <ArrowRight data-icon="inline-end" /></Link>
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/contact">Contact support</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
