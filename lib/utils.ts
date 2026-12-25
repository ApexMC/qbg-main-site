import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** A stored role or status as a label, such as "Booth renter". */
export function formatRole(role: string) {
  return role ? role.charAt(0).toUpperCase() + role.slice(1).replace(/_/g, " ") : "Unassigned";
}

/** A submitted text field, trimmed. */
export function formText(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}
