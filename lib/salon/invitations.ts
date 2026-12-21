import "server-only";
import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { SITE_URL } from "@/lib/seo";
import { PORTAL_PATH, salonService } from "@/lib/salon/access";

export function setupHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function sendInvitation(email: string, token: string, existing: boolean) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_FROM_EMAIL } = process.env;
  const port = Number(SMTP_PORT);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !CONTACT_FROM_EMAIL ||
      !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SMTP unavailable.");

  // A fragment keeps the credential out of request logs and link previews.
  const url = new URL(`${PORTAL_PATH}/setup`, SITE_URL);
  url.hash = existing ? `existing=${token}` : `setup=${token}`;
  const instruction = existing
    ? "Sign in with your existing QBG password to accept your salon invitation."
    : "Choose a password to finish setting up your salon account.";
  const expiry = "You can use this link once within 24 hours. If it expires, ask your salon admin for a new one.";
  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port, secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  const result = await transport.sendMail({
    from: CONTACT_FROM_EMAIL,
    to: { name: "", address: email },
    subject: "Your Quantum Beauty Group salon invitation",
    text: `Welcome to Quantum Beauty Group!\n\n${instruction}\n${url.href}\n\n${expiry}`,
    html: `<div style="padding:32px 16px;background:#fff4f6;font:16px/1.6 Arial,sans-serif;color:#291b26">
      <div style="max-width:480px;margin:auto;padding:32px;background:#fff;border-radius:18px">
        <strong style="color:#b51c65;letter-spacing:2px;font-size:12px">QUANTUM BEAUTY GROUP</strong>
        <h1 style="font-size:26px;line-height:1.2">Welcome to the salon</h1>
        <p>${instruction}</p>
        <a href="${url.href}" style="display:inline-block;background:#b51c65;color:white;border-radius:10px;padding:12px 22px;text-decoration:none;font-weight:bold">Open salon portal</a>
        <p style="font-size:14px;color:#685761">${expiry}</p>
      </div></div>`,
  });
  if (!result.accepted.length) throw new Error("Message rejected.");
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
