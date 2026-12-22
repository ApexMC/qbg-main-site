export const limits = { name: 120, email: 254, subject: 160, message: 5000 };
/** A hidden form field that only automated submissions fill in. */
export const spamTrap = "referral_note";
export type ContactMessage = Record<keyof typeof limits, string>;

export function parseContact(input: unknown): ContactMessage | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const fields = {} as ContactMessage;
  for (const key of Object.keys(limits) as (keyof ContactMessage)[]) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value !== "string" || !value.trim() || value.length > limits[key]) return null;
    if (key !== "message" && /[\r\n]/.test(value)) return null;
    fields[key] = value.trim();
  }
  if (!/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(fields.email)) return null;
  return fields;
}
