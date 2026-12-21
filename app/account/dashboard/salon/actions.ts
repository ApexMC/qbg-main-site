"use server";

import { revalidatePath } from "next/cache";
import { isDashboardId, parseRentAmount } from "@/lib/booth-rentals";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import { locationPath } from "@/lib/business-locations";
import { requireSalonManager, ROSTER_PATH, salonService } from "@/lib/salon/access";
import { invitePending } from "@/lib/salon/invitations";
import { passwordError, passwordGuidance } from "@/lib/salon/password";
import type { FormResult } from "../locations/actions";

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function createSalonAccount(_: FormResult, form: FormData): Promise<FormResult> {
  const { organizationId, supabase } = await requireSalonManager();
  const first = field(form, "first_name");
  const last = field(form, "last_name");
  const phone = field(form, "phone");
  const email = field(form, "email").toLowerCase();
  const role = field(form, "role");
  const method = field(form, "method") || "email";
  if (!first || !last || first.length > 60 || last.length > 60 || (first + last).length > 119)
    return { error: "Enter a first and last name, up to 120 characters together." };
  if (email.length > 254 || !/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))
    return { error: "Enter a valid email address." };
  if (phone && (phone.length > 40 || !/^[+()\d .-]+$/.test(phone) || phone.replace(/\D/g, "").length < 7))
    return { error: "Check the phone number or leave it blank." };
  if (role !== "stylist" && role !== "booth_renter") return { error: "Choose a salon role." };
  if (method !== "password" && method !== "email") return { error: "Choose a setup method." };
  const immediate = method === "password";
  if (immediate) {
    const error = passwordError(form);
    if (error) return { error };
  }

  const service = salonService();
  const location = role === "booth_renter" ? field(form, "location_id") : null;
  const weekly = role === "booth_renter" ? parseRentAmount(field(form, "weekly")) : null;
  if (role === "booth_renter") {
    if (!weekly || weekly < 50) return { error: "Enter weekly rent of at least $0.50." };
    if (!location || !isDashboardId(location)) return { error: "Choose a salon location." };
    const { data } = await service.from("business_locations").select("id")
      .eq("organization_id", organizationId).eq("id", location).eq("kind", "salon").maybeSingle();
    if (!data) return { error: "Choose a salon in this organization." };
  }

  const duplicate = "This email is already on the roster. Use its existing account.";
  const check = await supabase.from("salon_accounts").select("id")
    .eq("organization_id", organizationId).eq("email", email).maybeSingle();
  if (check.error) return { error: "Couldn’t check the roster. Try again." };
  if (check.data) return { error: duplicate };

  const { data, error } = await service.auth.admin.createUser({
    email,
    // Supabase applies the project's password policy to any supplied password.
    ...(immediate && { password: String(form.get("password")) }),
    email_confirm: immediate,
    app_metadata: immediate ? {} : { qbg_salon_invite: organizationId },
    user_metadata: { full_name: `${first} ${last}` },
  });
  if (error) {
    if (immediate && error.code === "weak_password") return { error: passwordGuidance };
    if (error.code !== "email_exists" && error.code !== "user_already_exists")
      return { error: "Couldn’t create the login. Please try again." };
    if (immediate) return { error: "This email has a QBG login. Choose email setup to invite them with their existing password." };
  }

  // A retry can link a login created by an earlier attempt. The database
  // resolves the email and links rental history in the same transaction.
  const saved = await service.from("salon_accounts").insert({
    organization_id: organizationId,
    user_id: data.user?.id ?? null,
    first_name: first, last_name: last, email, phone: phone || null, role,
    weekly_cents: weekly, location_id: location,
    activated_at: immediate ? new Date().toISOString() : null,
  }).select("id").single();
  if (saved.error) {
    if (saved.error.code === "23505") return { error: duplicate };
    if (saved.error.code === "21000") return { error: "Multiple rental records match. Check their email addresses before retrying." };
    if (saved.error.message === "Existing login requires confirmation")
      return { error: "Ask the recipient to confirm their existing QBG login before inviting them." };
    return { error: "Couldn’t link the login. Retry with email setup to finish onboarding." };
  }

  const result = immediate ? { success: `${first} can sign in now.` } : await invitePending(organizationId, saved.data.id);
  revalidatePath(ROSTER_PATH);
  if (location) {
    revalidatePath(BUSINESS_DASHBOARD_PATH);
    revalidatePath(locationPath(location));
  }
  return result;
}

export async function manageSalonAccount(id: string, action: "resend" | "archive" | "restore"): Promise<FormResult> {
  const { organizationId } = await requireSalonManager();
  if (!isDashboardId(id)) return { error: "Invalid account." };
  if (action === "resend") {
    const result = await invitePending(organizationId, id);
    revalidatePath(ROSTER_PATH);
    return result;
  }
  if (action !== "archive" && action !== "restore") return { error: "Invalid action." };

  const archive = action === "archive";
  const { data, error } = await salonService().from("salon_accounts").update({
    archived_at: archive ? new Date().toISOString() : null,
    setup_hash: null, setup_expires_at: null, claim_until: null, delivery: null,
  }).eq("organization_id", organizationId).eq("id", id)
    .in("status", archive ? ["pending", "active"] : ["archived"])
    .select("id").maybeSingle();
  revalidatePath(ROSTER_PATH);
  if (error || !data) return { error: "Couldn’t update this account. Refresh and try again." };
  return { success: archive ? "Account archived." : "Account restored." };
}
