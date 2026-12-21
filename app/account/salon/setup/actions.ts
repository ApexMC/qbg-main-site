"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import createClient from "@/app/supabase/server";
import { PORTAL_PATH, salonService } from "@/lib/salon/access";
import { setupHash } from "@/lib/salon/invitations";
import { passwordError, passwordGuidance } from "@/lib/salon/password";
import type { FormResult } from "../../dashboard/locations/actions";

const invalid = { error: "This link has expired or has already been used. Ask your salon admin to resend it." };

export async function finishSetup(_: FormResult, form: FormData): Promise<FormResult> {
  const token = form.get("token");
  const organizationId = process.env.QBG_ORGANIZATION_ID?.trim();
  if (!organizationId || typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return invalid;
  const service = salonService();
  const hash = setupHash(token);
  const { data: account, error } = await service.from("salon_accounts").select("id,user_id,email")
    .eq("organization_id", organizationId).eq("status", "pending")
    .eq("setup_hash", hash).gt("setup_expires_at", new Date().toISOString()).maybeSingle();
  if (error || !account) return invalid;

  const { data: identity } = await service.auth.admin.getUserById(account.user_id);
  const user = identity.user;
  if (!user || user.email?.toLowerCase() !== account.email) return invalid;
  const client = await createClient();
  const password = String(form.get("password") ?? "");
  const credentials = { email: account.email, password };
  const existing = Boolean(user.email_confirmed_at);
  if (!existing) {
    if (user.app_metadata.qbg_salon_invite !== organizationId) return invalid;
    const validation = passwordError(form);
    if (validation) return { error: validation };
  }

  // Exchange the digest atomically before touching credentials. A concurrent
  // submission, resend or archive cannot reuse this link. A crashed request
  // releases the resend lock after two minutes.
  const claim = randomBytes(32).toString("hex");
  const { data: claimed } = await service.from("salon_accounts").update({
    setup_hash: claim, claim_until: new Date(Date.now() + 120000).toISOString(),
  }).eq("organization_id", organizationId).eq("id", account.id).eq("status", "pending")
    .eq("setup_hash", hash).gt("setup_expires_at", new Date().toISOString()).select("id").maybeSingle();
  if (!claimed) return invalid;

  const result = existing
    ? await client.auth.signInWithPassword(credentials)
    : await service.auth.admin.updateUserById(account.user_id, {
        password, email_confirm: true, app_metadata: { qbg_salon_invite: null },
      });
  if (result.error || result.data.user?.id !== account.user_id) {
    await service.from("salon_accounts").update({ setup_hash: hash, claim_until: null })
      .eq("id", account.id).eq("setup_hash", claim).eq("status", "pending");
    if (existing) return { error: "Enter the current password for the invited QBG account." };
    if (result.error?.code === "weak_password") return { error: passwordGuidance };
    return { error: "Couldn’t save your password. Please try again or request a new link." };
  }

  const { data: activated } = await service.from("salon_accounts").update({
    activated_at: new Date().toISOString(), setup_hash: null, setup_expires_at: null,
    claim_until: null, delivery: null,
  }).eq("organization_id", organizationId).eq("id", account.id)
    .eq("status", "pending").eq("setup_hash", claim).select("id").maybeSingle();
  if (!activated) return invalid;
  if (!existing) {
    const login = await client.auth.signInWithPassword(credentials);
    if (login.error || login.data.user?.id !== account.user_id) redirect(`/sign-in?next=${PORTAL_PATH}`);
  }
  redirect(PORTAL_PATH);
}
