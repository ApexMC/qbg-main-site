import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { emailHtml, sendEmail } from "@/lib/mail";
import { SITE_URL } from "@/lib/seo";
import { PORTAL_PATH, salonService } from "@/lib/salon/access";

export function setupHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function sendInvitation(email: string, token: string, existing: boolean) {
  // A fragment keeps the credential out of request logs and link previews.
  const url = new URL(`${PORTAL_PATH}/setup`, SITE_URL);
  url.hash = existing ? `existing=${token}` : `setup=${token}`;
  const instruction = existing
    ? "Sign in with your existing QBG password to accept your salon invitation."
    : "Choose a password to finish setting up your salon account.";
  const expiry = "You can use this link once within 24 hours. If it expires, ask your salon admin for a new one.";
  await sendEmail({
    to: email,
    subject: "Your Quantum Beauty Group salon invitation",
    text: `Welcome to Quantum Beauty Group!\n\n${instruction}\n${url.href}\n\n${expiry}`,
    html: emailHtml({ heading: "Welcome to the salon", body: instruction, button: "Open salon portal", href: url.href, note: expiry }),
  });
}

export async function invitePending(organizationId: string, id: string) {
  const service = salonService();
  const token = randomBytes(32).toString("hex");
  const hash = setupHash(token);
  const now = Date.now();
  const { data, error } = await service.from("salon_accounts").update({
    setup_hash: hash,
    setup_expires_at: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    delivery: "sending",
    claim_until: null,
  }).eq("organization_id", organizationId).eq("id", id).eq("status", "pending")
    .or(`claim_until.is.null,claim_until.lt.${new Date(now).toISOString()}`)
    .select("email,user_id").maybeSingle();

  if (error || !data) return { error: "Couldn’t issue a link. Refresh the roster and try again." };
  let sent = false;
  try {
    // If Auth saved a password just before a request was interrupted, a
    // resend will ask for that password instead of trying to replace it.
    const { data: identity } = await service.auth.admin.getUserById(data.user_id);
    if (identity.user?.email?.toLowerCase() !== data.email) throw new Error("Login email changed.");
    await sendInvitation(data.email, token, Boolean(identity.user?.email_confirmed_at));
    sent = true;
  } catch {
    // Keep the account pending and let the manager retry from the roster.
  }
  const { error: deliveryError } = await service.from("salon_accounts")
    .update({ delivery: sent ? "sent" : "failed" })
    .eq("organization_id", organizationId).eq("id", id).eq("setup_hash", hash);
  if (!sent) return { error: "Email delivery failed. The account is saved. Choose Resend link in the roster." };
  if (deliveryError) return { error: "Email sent, but its delivery status could not be saved." };
  return { success: `Setup link sent to ${data.email}.` };
}
