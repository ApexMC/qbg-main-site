"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import {
  locationPath,
  renterPath,
  requireBoothRenter,
  requireBusinessLocation,
  requireLocationOwner,
} from "@/lib/business-locations";
import {
  CONTRACT_STATUSES,
  isDashboardId,
  isRentalDate,
  LOCATION_KINDS,
  parseRentAmount,
  QBG_SALON,
  RENT_CADENCES,
  RENTER_STATUSES,
  salonToday,
  type RentalContract,
} from "@/lib/booth-rentals";
import { recordRentCash, startCashRent, syncRentBilling } from "@/lib/salon/rent";

export type FormResult = { error?: string; success?: string };

class ValidationError extends Error {}

function field(form: FormData, name: string, limit: number, label: string, required = false) {
  const value = form.get(name);
  const text = typeof value === "string" ? value.trim() : "";
  if (required && !text) throw new ValidationError(`Enter ${label}.`);
  if (text.length > limit) throw new ValidationError(`Use ${limit} characters or fewer for ${label}.`);
  return text;
}

function choice<T extends string>(form: FormData, name: string, options: readonly T[], label: string) {
  const value = options.find((option) => option === form.get(name));
  if (!value) throw new ValidationError(`Choose ${label}.`);
  return value;
}

function date(form: FormData, name: string, label: string, required: true): string;
function date(form: FormData, name: string, label: string, required?: false): string | null;
function date(form: FormData, name: string, label: string, required = false) {
  const value = field(form, name, 10, label, required);
  if (value && !isRentalDate(value)) throw new ValidationError(`Enter a valid ${label}.`);
  return value || null;
}

function amount(form: FormData) {
  const value = parseRentAmount(field(form, "amount", 9, "an amount in USD", true));
  if (value === null || value < 50) throw new ValidationError("Enter at least $0.50, with up to two decimal places.");
  return value;
}

function renterFields(form: FormData) {
  const email = field(form, "email", 254, "the email address");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError("Enter a valid email address.");
  }

  return {
    name: field(form, "name", 120, "the renter’s name", true),
    booth: field(form, "booth", 60, "the booth or station"),
    email: email || null,
    phone: field(form, "phone", 40, "the phone number"),
    status: choice(form, "status", RENTER_STATUSES, "a renter status"),
    notes: field(form, "notes", 2000, "the notes"),
  };
}

function contractFields(form: FormData) {
  const starts_on = date(form, "starts_on", "start date", true);
  const ends_on = date(form, "ends_on", "end date");
  const signed_on = date(form, "signed_on", "signature date");
  const status = choice(form, "status", CONTRACT_STATUSES, "a contract status");

  if (ends_on && ends_on < starts_on) throw new ValidationError("The end date must be on or after the start date.");
  if (status === "signed" && !signed_on) throw new ValidationError("Enter the date the contract was signed.");
  if (signed_on && signed_on > salonToday()) throw new ValidationError("The signature date must be today or earlier.");

  return {
    title: field(form, "title", 120, "the contract title", true),
    status,
    starts_on,
    ends_on,
    signed_on,
    amount_cents: amount(form),
    cadence: choice(form, "cadence", RENT_CADENCES, "a rent schedule"),
    notes: field(form, "notes", 2000, "the notes"),
  };
}

function refreshDashboards(locationId: string, renterId?: string) {
  revalidatePath(BUSINESS_DASHBOARD_PATH);
  revalidatePath(locationPath(locationId));
  if (renterId) revalidatePath(renterPath(locationId, renterId));
}

function saveError(error: unknown, message: string) {
  if (error instanceof ValidationError) return { error: error.message };
  console.error(message, error);
  return { error: message };
}

function requireChanged(data: { id: string } | null) {
  if (!data) throw new ValidationError("This record has changed. Reload the page and try again.");
}

export async function addLocation(preset: boolean, _: FormResult, form: FormData): Promise<FormResult> {
  const { supabase, organizationId } = await requireLocationOwner();
  let locationId: string;
  try {
    const fields = preset ? QBG_SALON : {
      name: field(form, "name", 120, "the location name", true),
      kind: choice(form, "kind", LOCATION_KINDS, "a location type"),
      address: field(form, "address", 240, "the address"),
    };
    const { data, error } = await supabase.from("business_locations")
      .insert({ organization_id: organizationId, ...fields })
      .select("id").single();
    if (error?.code === "23505") return { error: "That location already exists. Reload to see your Locations list." };
    if (error) throw error;
    locationId = data.id;
  } catch (error) {
    return saveError(error, "Couldn’t add the location. Try again.");
  }
  refreshDashboards(locationId);
  redirect(locationPath(locationId));
}

export async function editLocation(locationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const { supabase, organizationId, location } = await requireBusinessLocation(locationId);
  try {
    const { data, error } = await supabase.from("business_locations")
      .update({ name: field(form, "name", 120, "the location name", true), address: field(form, "address", 240, "the address") })
      .eq("organization_id", organizationId).eq("id", location.id).select("id").maybeSingle();
    if (error?.code === "23505") return { error: "A location with that name already exists." };
    if (error) throw error;
    requireChanged(data);
  } catch (error) {
    return saveError(error, "Couldn’t save the location. Try again.");
  }
  refreshDashboards(location.id);
  return { success: "Location updated." };
}

export async function editRenter(locationId: string, renterId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const { supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  try {
    const { data, error } = await supabase.from("booth_renters").update(renterFields(form))
      .eq("organization_id", organizationId).eq("location_id", location.id).eq("id", renter.id)
      .select("id").maybeSingle();
    if (error) throw error;
    requireChanged(data);
  } catch (error) {
    return saveError(error, "Couldn’t save the renter. Try again.");
  }
  refreshDashboards(location.id, renter.id);
  return { success: "Renter updated." };
}

export async function saveContract(
  locationId: string, renterId: string, contractId: string | null, _: FormResult, form: FormData,
): Promise<FormResult> {
  const { supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  let status: RentalContract["status"];
  try {
    if (contractId && !isDashboardId(contractId)) throw new ValidationError("Choose a valid contract.");
    const fields = contractFields(form);
    status = fields.status;
    const table = supabase.from("booth_rental_contracts");
    const scope = { organization_id: organizationId, location_id: location.id, renter_id: renter.id };
    const query = contractId
      ? table.update(fields).match({ ...scope, id: contractId })
      : table.insert({ ...scope, ...fields });
    const { data, error } = await query.select("id").maybeSingle();
    if (error?.code === "23505") return { error: "This renter already has a signed contract. End it before signing another." };
    if (error?.code === "23514") return { error: "Signed terms are locked. End this contract and add a new one to change them." };
    if (error) throw error;
    requireChanged(data);
  } catch (error) {
    return saveError(error, "Couldn’t save the contract. Try again.");
  }
  refreshDashboards(location.id, renter.id);
  if (contractId && status === "ended") {
    try {
      await syncRentBilling(contractId);
    } catch (error) {
      return saveError(error, "The contract has ended, but Stripe payments couldn’t be stopped. Save it again to retry.");
    }
    return { success: "Contract ended. No more rent will be charged." };
  }
  if (status === "sent") return { success: "Contract sent. The renter can review and sign it in their salon portal." };
  return { success: contractId ? "Contract updated." : "Contract added. You can attach a PDF below." };
}

export async function collectRentInCash(locationId: string, renterId: string): Promise<FormResult> {
  const { location, renter } = await requireBoothRenter(locationId, renterId);
  try {
    await startCashRent(renter.id);
  } catch (error) {
    return saveError(error, "Couldn’t finish setting up cash rent. Check that the renter is on the salon roster and their signed contract has started, then try again.");
  }
  refreshDashboards(location.id, renter.id);
  return { success: "Rent is now collected in cash." };
}

export async function recordCashPayment(
  locationId: string, renterId: string, invoiceId: string, cents: number, _: FormResult, form: FormData,
): Promise<FormResult> {
  const { user, supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  let result: Awaited<ReturnType<typeof recordRentCash>>;
  try {
    const receivedOn = date(form, "received_on", "date received", true);
    if (receivedOn > salonToday()) throw new ValidationError("The date received must be today or earlier.");
    if (form.get("received") !== "on") throw new ValidationError("Confirm that you received the full amount.");
    // The invoice id comes from the browser, so check that it is this renter's.
    const { data, error } = await supabase.from("booth_rent_invoices").select("id")
      .match({ organization_id: organizationId, location_id: location.id, renter_id: renter.id, id: invoiceId }).maybeSingle();
    if (error) throw error;
    requireChanged(data);
    result = await recordRentCash(invoiceId, { cents, receivedOn, recordedBy: user.id });
  } catch (error) {
    return saveError(error, "Couldn’t record the payment. Reload the page to check the invoice before trying again.");
  }
  refreshDashboards(location.id, renter.id);
  return result === "recorded"
    ? { success: "Cash payment recorded." }
    : { error: "This invoice has changed. Check its status and amount before recording a payment." };
}
