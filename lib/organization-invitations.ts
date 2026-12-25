import "server-only";
import type { User } from "@supabase/supabase-js";
import { emailHtml, sendEmail } from "@/lib/mail";
import { roleLabel } from "@/lib/organization-roles";
import type { OrganizationInvitation } from "@/lib/organizations";
import { SITE_URL } from "@/lib/seo";
import { salonService } from "@/lib/salon/access";

/**
 * People name their own organizations, so keep a name from putting a link or a long message in
 * an email that QBG sends.
 */
function safeName(name: string) {
  const plain = name.replace(/[\p{C}\s]+/gu, " ").replace(/([.:/@\\])(?=\S)/g, "$1 ").trim();
  return [...plain].slice(0, 60).join("");
}

/** Why an invitation wasn't emailed: a daily limit for that address or that sender, or anything else. */
export type InvitationEmailResult = "sent" | "recipient" | "sender" | "failed";

/**
 * Emails someone about an invitation that was just saved. The link only opens their account
 * page, where they have to sign in with the invited address, so it isn't a credential.
 */
export async function emailInvitation(
  { invitation_id: id, email, role }: Pick<OrganizationInvitation, "invitation_id" | "email" | "role">,
  { organizationName, sender, isMember }: {
    organizationName: string;
    sender: User;
    /** Whether they're already on the team and this offers them another role. */
    isMember: boolean;
  },
): Promise<InvitationEmailResult> {
  try {
    // The email names its sender by address, so it has to be one they have confirmed.
    if (!sender.email || !sender.email_confirmed_at) return "failed";

    // Anyone can create an organization, so the database limits how much they can send from here.
    const { data: claim, error } = await salonService()
      .rpc("claim_invitation_email", { invitation: id, sender: sender.id });
    if (error) throw error;
    if (claim === "recipient" || claim === "sender") return claim;
    if (claim !== "send") throw new Error(claim === "site" ? "The site’s daily limit was reached." : "The invitation is no longer open.");

    const name = safeName(organizationName);
    const heading = isMember ? "You’ve been offered a new role" : "You’re invited to a team";
    const body = isMember
      ? `${sender.email} offered you the ${roleLabel(role)} role at “${name}” on BlendIQ. Sign in to see what it shares before you accept. Until then, your role stays the same.`
      : `${sender.email} invited you to join “${name}” on BlendIQ. Your role would be ${roleLabel(role)}. Sign in or create an account with this email address to see what the role shares before you accept.`;
    const href = `${SITE_URL}/account`;
    const note = "The invitation is open for 14 days. If you don’t know this person, you can ignore this email.";
    await sendEmail({
      to: email,
      subject: isMember ? "Your new role on BlendIQ" : "Your BlendIQ team invitation",
      text: `${body}\n${href}\n\n${note}`,
      html: emailHtml({ heading, body, button: "See the invitation", href, note }),
    });
    return "sent";
  } catch (error) {
    console.error("Unable to email an organization invitation.", error);
    return "failed";
  }
}
