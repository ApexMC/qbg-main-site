import nodemailer from "nodemailer";
import { parseContact } from "@/lib/contact";

export async function POST(req: Request) {
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ error: "Expected JSON." }, { status: 415 });
  }
  if (Number(req.headers.get("content-length")) > 36_000) {
    return Response.json({ error: "Your message is too long." }, { status: 413 });
  }
  const fields = parseContact(await req.json().catch(() => null));
  if (!fields)
    return Response.json({ error: "Check each field and enter a valid email address." }, { status: 400 });

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL } = process.env;
  const port = Number(SMTP_PORT);
  if (
    !SMTP_HOST ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !CONTACT_FROM_EMAIL ||
    !CONTACT_TO_EMAIL
  ) {
    return Response.json(
      { error: "Messaging is temporarily unavailable. Please email support@quantumbeautygroup.com." },
      { status: 503 },
    );
  }
  try {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    await transporter.sendMail({
      from: CONTACT_FROM_EMAIL,
      to: CONTACT_TO_EMAIL,
      subject: `Contact Form: ${fields.subject}`,
      text: `Name: ${fields.name}\nEmail: ${fields.email}\n\n${fields.message}`,
      replyTo: fields.email,
    });
    return Response.json({ ok: true });
  } catch {
    console.error("Contact email delivery failed.");
    return Response.json(
      { error: "We couldn’t send your message. Please try again or email support@quantumbeautygroup.com." },
      { status: 502 },
    );
  }
}
