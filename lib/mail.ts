import "server-only";
import nodemailer from "nodemailer";

/** Sends an email to one address. Throws unless the mail server accepts it. */
export async function sendEmail({ to, subject, text, html }: Record<"to" | "subject" | "text" | "html", string>) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_FROM_EMAIL } = process.env;
  const port = Number(SMTP_PORT);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !CONTACT_FROM_EMAIL ||
      !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SMTP unavailable.");
  // Leave out anything a mail server could read as more than one address.
  if (!/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(to)) throw new Error("Unsupported address.");

  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port, secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  const result = await transport.sendMail({
    from: CONTACT_FROM_EMAIL, to: { name: "", address: to }, subject, text, html,
  });
  if (!result.accepted.length) throw new Error("Message rejected.");
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** The QBG email design: a heading, a paragraph, one button and a closing note, all given as plain text. */
export function emailHtml(content: Record<"heading" | "body" | "button" | "href" | "note", string>) {
  const { heading, body, button, href, note } = Object.fromEntries(
    Object.entries(content).map(([part, text]) => [part, escapeHtml(text)]),
  );
  return `<div style="padding:32px 16px;background:#fff4f6;font:16px/1.6 Arial,sans-serif;color:#291b26">
      <div style="max-width:480px;margin:auto;padding:32px;background:#fff;border-radius:18px">
        <strong style="color:#b51c65;letter-spacing:2px;font-size:12px">QUANTUM BEAUTY GROUP</strong>
        <h1 style="font-size:26px;line-height:1.2">${heading}</h1>
        <p>${body}</p>
        <a href="${href}" style="display:inline-block;background:#b51c65;color:white;border-radius:10px;padding:12px 22px;text-decoration:none;font-weight:bold">${button}</a>
        <p style="font-size:14px;color:#685761">${note}</p>
      </div></div>`;
}
