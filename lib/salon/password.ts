export const passwordGuidance =
  "Use at least 8 characters with uppercase and lowercase letters, a number, and a symbol.";

export function passwordError(form: FormData) {
  const password = form.get("password");
  if (typeof password !== "string" || password.length < 8) return passwordGuidance;
  if (new TextEncoder().encode(password).length > 72) return "Use at most 72 bytes for the password.";
  if (password !== form.get("confirm")) return "Passwords do not match.";
}
