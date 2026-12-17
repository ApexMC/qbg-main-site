import "server-only";
import { cache } from "react";
import createClient from "@/app/supabase/server";
import { getCurrentUser } from "@/lib/auth";

/** Known membership roles. Stored values are compared case-insensitively. */
export const ORGANIZATION_ROLES = ["owner", "admin", "member"] as const;
export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];

export type OrganizationId = string;

export type OrganizationMembership = {
  memberId: string;
  organizationId: OrganizationId;
  organizationName: string;
  /** Lower-cased role as stored, which may be a role not listed in ORGANIZATION_ROLES. */
  role: string;
  joinedAt: string | null;
};

export function normalizeRole(role: unknown) {
  return String(role ?? "")
    .trim()
    .toLowerCase();
}

export function formatRole(role: string) {
  return role ? role.charAt(0).toUpperCase() + role.slice(1).replace(/_/g, " ") : "Unassigned";
}

/** Keep the organization join under the same user-scoped RLS policies.
 * A failed query must not look like an empty list of memberships. */
export const getMyMemberships = cache(async (): Promise<OrganizationMembership[]> => {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("OrganizationMembers")
    .select(
      "member_id, organization_id, role, created_at, organization:Organizations!inner(organization_name)",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .returns<
      {
        member_id: string;
        organization_id: string;
        role: string | null;
        created_at: string | null;
        organization: { organization_name: string | null };
      }[]
    >();

  if (error) throw new Error("Unable to load organization memberships.", { cause: error });

  return data.map((member) => ({
    memberId: member.member_id,
    organizationId: member.organization_id,
    organizationName: member.organization.organization_name || "Organization",
    role: normalizeRole(member.role),
    joinedAt: member.created_at,
  }));
});
