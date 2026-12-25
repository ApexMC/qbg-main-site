"use server";

import { revalidatePath } from "next/cache";
import createClient from "@/app/supabase/server";
import type { FormResult } from "@/app/account/dashboard/locations/actions";
import { requireUser } from "@/lib/auth";
import { emailInvitation, type InvitationEmailResult } from "@/lib/organization-invitations";
import type { AssignableRole } from "@/lib/organization-roles";
import { getOrganizationPeople, offerTo, organizationPath, requireOrganizationManager } from "@/lib/organizations";
import { formText } from "@/lib/utils";

/**
 * Runs one of the database's team functions as the signed-in person. Each function checks their
 * role itself and words its refusals (P0001) for them to read.
 */
async function callTeam(name: string, args: Record<string, string | boolean>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (!error) return { data };
  if (error.code === "P0001") return { error: error.message };
  console.error(`The team function ${name} failed.`, error);
  return { error: "Couldn’t save this change. Refresh the page and try again." };
}

/** Reloads the members either way, since a refusal often means someone else changed them first. */
async function changeOrganization(organizationId: string, name: string, args: Record<string, string>) {
  const { user: sender, membership: { organizationName } } = await requireOrganizationManager(organizationId);
  const result = await callTeam(name, args);
  revalidatePath(organizationPath(organizationId));
  return { ...result, sender, organizationName };
}

/** The invitation is saved either way, so whoever sent it can still pass it on. */
const notEmailed: Record<Exclude<InvitationEmailResult, "sent">, string> = {
  recipient: "that address has already had 3 invitation emails in the last day",
  sender: "you’ve reached the limit of 20 invitation emails a day",
  failed: "the email couldn’t be sent",
};
const letThemKnow = "Let them know to sign in here or in BlendIQ to accept it.";

export async function invitePerson(organizationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const email = formText(form, "email").toLowerCase();
  // The database only saves a role that can be given.
  const role = formText(form, "role") as AssignableRole;
  const { data, error, ...from } = await changeOrganization(organizationId, "invite_to_team", {
    p_organization_id: organizationId, p_email: email, p_role: role,
  });
  if (error) return { error };
  const result = await emailInvitation({ invitation_id: data, email, role }, { ...from, isMember: false });
  if (result === "sent") return { success: `Invitation sent to ${email}.` };
  return { error: `The invitation is saved, but ${notEmailed[result]}. ${letThemKnow}` };
}

export async function withdrawInvitation(organizationId: string, invitationId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "withdraw_team_invitation", { p_invitation_id: invitationId });
  return error ? { error } : { success: "Invitation withdrawn." };
}

export async function changeRole(
  organizationId: string, memberId: string, _: FormResult, form: FormData,
): Promise<FormResult> {
  const { data, error, ...from } = await changeOrganization(organizationId, "set_team_role", {
    p_member_id: memberId, p_role: formText(form, "role"),
  });
  if (error) return { error };
  if (data !== "asked") return { success: "Role changed." };

  // Nobody's calendar is opened to the team until they agree to it, so this became an invitation.
  const offer = await getOrganizationPeople(organizationId).then(({ members, invitations }) => {
    const member = members.find(({ member_id }) => member_id === memberId);
    return member && offerTo(member, invitations);
  }).catch(() => undefined);
  const result = offer ? await emailInvitation(offer, { ...from, isMember: true }) : "failed";
  const waiting = "They have to accept this role first, because it shares their calendar";
  if (result === "sent") return { success: `${waiting}. We’ve emailed them.` };
  return { error: `${waiting}, but ${notEmailed[result]}. ${letThemKnow}` };
}

export async function removeMember(organizationId: string, memberId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "remove_team_member", { p_member_id: memberId });
  return error ? { error } : { success: "Removed." };
}

export async function handOver(organizationId: string, memberId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "hand_over_team", { p_member_id: memberId });
  return error ? { error } : { success: "They’re now the owner." };
}

/** `role` is the one the person was shown. If it has changed since, the database asks them to look again. */
export async function answerInvitation(invitationId: string, role: string, accept: boolean): Promise<FormResult> {
  await requireUser("/account");
  const { error } = await callTeam("answer_team_invitation", {
    p_invitation_id: invitationId, p_role: role, p_accept: accept,
  });
  revalidatePath("/account");
  if (error) return { error };
  return { success: accept ? "Invitation accepted." : "Invitation declined." };
}
