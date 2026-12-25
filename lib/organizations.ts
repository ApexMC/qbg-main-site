import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import createClient from "@/app/supabase/server";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { managesPeople, type AssignableRole, type OrganizationRole } from "@/lib/organization-roles";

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

export const organizationPath = (id: OrganizationId) => `/account/organizations/${id}`;

/**
 * Guard for an organization's members page and actions. Responds 404 to everyone but its
 * owner and managers. The database checks their role again on every read and change.
 */
export async function requireOrganizationManager(organizationId: OrganizationId) {
  const user = await requireUser(organizationPath(organizationId));
  const membership = (await getMyMemberships()).find((mine) => mine.organizationId === organizationId);
  if (!membership || !managesPeople(membership.role)) notFound();
  return { user, membership };
}

export type OrganizationMember = {
  member_id: string;
  user_id: string;
  name: string;
  email: string | null;
  role: OrganizationRole;
};

/** Someone who hasn't joined yet, or a member who was offered another role. */
export type OrganizationInvitation = {
  invitation_id: string;
  email: string;
  role: AssignableRole;
  expires_at: string;
};

export type OrganizationPeople = { members: OrganizationMember[]; invitations: OrganizationInvitation[] };

/** The role a member was offered and hasn't accepted yet, which is an invitation to their own address. */
export function offerTo({ email }: OrganizationMember, invitations: OrganizationInvitation[]) {
  const address = email?.trim().toLowerCase();
  return invitations.find((invitation) => invitation.email === address);
}

/** Row-level security only shows people their own membership, so the rest comes from a team function. */
export async function getOrganizationPeople(organizationId: OrganizationId): Promise<OrganizationPeople> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_people", { p_organization_id: organizationId });
  if (error) throw new Error("Unable to load the organization’s members.", { cause: error });
  return data;
}

/** An invitation waiting for the signed-in person. `current_role` is set when they're already a member. */
export type MyInvitation = {
  invitation_id: string;
  name: string | null;
  role: AssignableRole;
  current_role: OrganizationRole | null;
  invited_by: string;
  invited_by_email: string | null;
};

export const getMyInvitations = cache(async (): Promise<MyInvitation[]> => {
  if (!(await getCurrentUser())) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_overview");
  if (error) throw new Error("Unable to load invitations.", { cause: error });
  return data.invitations;
});
