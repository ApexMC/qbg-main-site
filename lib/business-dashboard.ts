import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import createClient from "@/app/supabase/server";
import { requireUser } from "@/lib/auth";
import { getMyMemberships, type OrganizationMembership } from "@/lib/organizations";

export const BUSINESS_DASHBOARD_PATH = "/account/dashboard";

/**
 * Roles that may open the QBG business dashboard. The other team roles (front desk, stylist and
 * booth renter) may not. Keep in sync with public.can_view_business_dashboard() in
 * supabase/migrations.
 */
export const BUSINESS_DASHBOARD_ROLES: readonly string[] = ["owner", "admin", "member"];

let warnedMissingOrganizationId = false;

/**
 * The Quantum Beauty Group organization is pinned by id (QBG_ORGANIZATION_ID) rather
 * than by name, so another organization named "Quantum Beauty Group" can never gain access.
 * When unset, nobody gets dashboard access.
 */
function getQbgOrganizationId() {
  const id = process.env.QBG_ORGANIZATION_ID?.trim();
  if (!id && !warnedMissingOrganizationId) {
    warnedMissingOrganizationId = true;
    console.warn("QBG_ORGANIZATION_ID is not set, so business dashboard access is disabled for everyone.");
  }
  return id || null;
}

/** The user's QBG membership if their role grants dashboard access, otherwise null. */
export const getBusinessDashboardMembership = cache(async (): Promise<OrganizationMembership | null> => {
  const qbgOrganizationId = getQbgOrganizationId();
  if (!qbgOrganizationId) return null;

  const memberships = await getMyMemberships();
  return (
    memberships.find(
      (membership) =>
        membership.organizationId === qbgOrganizationId && BUSINESS_DASHBOARD_ROLES.includes(membership.role),
    ) ?? null
  );
});

/**
 * Guard for every dashboard page, Server Action, and Route Handler. Sends signed-out
 * visitors to sign-in and responds 404 to everyone without access, so the dashboard
 * isn't revealed to them.
 */
export async function requireBusinessDashboardAccess(returnTo: string = BUSINESS_DASHBOARD_PATH) {
  const user = await requireUser(returnTo);
  const membership = await getBusinessDashboardMembership();
  if (!membership) notFound();
  return { user, membership };
}

/**
 * Entry point for dashboard data reads. Checks access first, then hands back a client
 * that queries as the signed-in user, so the database's RLS policies apply as a second check.
 * Scope every query to `organizationId`.
 */
export async function getBusinessDashboardContext(returnTo?: string) {
  const { user, membership } = await requireBusinessDashboardAccess(returnTo);
  const supabase = await createClient();
  return { user, membership, organizationId: membership.organizationId, supabase };
}
