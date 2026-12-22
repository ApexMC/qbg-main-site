"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import type { FormResult } from "@/app/account/dashboard/locations/actions";
import { PORTAL_PATH, requireSalonAccount } from "@/lib/salon/access";
import { signContract, type ContractTerms } from "@/lib/salon/contracts";
import { rentCheckoutSecret } from "@/lib/salon/rent";

export async function startRentCheckout(): Promise<{ clientSecret?: string; error?: string }> {
  const { account, user } = await requireSalonAccount();
  if (account.role !== "booth_renter") notFound();
  try {
    return { clientSecret: await rentCheckoutSecret(user.id) };
  } catch (error) {
    console.error("Couldn’t start rent checkout.", error);
    return { error: "Couldn’t open the payment form. Refresh this page to check your subscription and try again." };
  }
}

export async function signRentalContract(shown: ContractTerms, _: FormResult, form: FormData): Promise<FormResult> {
  const { account, user } = await requireSalonAccount();
  if (!account.renter_id) notFound();
  const name = String(form.get("signed_name") ?? "").trim();
  if (!name || name.length > 120) return { error: "Type your full legal name to sign." };
  if (form.get("agree") !== "on") return { error: "Confirm that you agree to this contract." };
  let result: Awaited<ReturnType<typeof signContract>>;
  try {
    result = await signContract({ renterId: account.renter_id, userId: user.id, name }, shown);
  } catch (error) {
    console.error("Couldn’t sign the rental contract.", error);
    return { error: "Couldn’t save your signature. Try again." };
  }
  if (result === "changed") return { error: "This contract has changed. Reload the page and review it before signing." };
  if (result === "already-signed") return { error: "You already have a signed contract. Ask your salon to end it before you sign this one." };
  revalidatePath(PORTAL_PATH);
  return { success: "Contract signed." };
}
