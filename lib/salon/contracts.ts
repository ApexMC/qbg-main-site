import "server-only";
import { CONTRACT_BUCKET, isDashboardId, salonToday, type RentalContract } from "@/lib/booth-rentals";
import { salonService } from "@/lib/salon/access";

/** What the renter is shown and agrees to. `pdf` identifies the attached version. */
export type ContractTerms = Pick<RentalContract, "id" | "title" | "starts_on" | "ends_on" | "amount_cents" | "cadence"> & {
  pdf: string | null;
};
export type PortalContract = ContractTerms & Pick<RentalContract, "status" | "signed_on">;

async function pdfVersions(renterId: string) {
  const { data, error } = await salonService().storage.from(CONTRACT_BUCKET).list(renterId, { limit: 1000 });
  if (error) throw error;
  return new Map(data.map(({ name, updated_at }) => [name, updated_at]));
}

/** The renter's current contracts. Drafts stay private to the owner. */
export async function portalContracts(renterId: string): Promise<PortalContract[]> {
  const [contracts, pdfs] = await Promise.all([
    salonService().from("booth_rental_contracts")
      .select("id,title,status,starts_on,ends_on,signed_on,amount_cents,cadence")
      .eq("renter_id", renterId).in("status", ["sent", "signed"])
      .or(`ends_on.is.null,ends_on.gte.${salonToday()}`)
      .order("starts_on", { ascending: false }).order("id")
      .returns<Omit<PortalContract, "pdf">[]>(),
    pdfVersions(renterId),
  ]);
  if (contracts.error) throw contracts.error;
  return contracts.data.map((contract) => ({ ...contract, pdf: pdfs.get(`${contract.id}.pdf`) ?? null }));
}

/** Sign a sent contract, but only if it still matches what the renter was shown. */
export async function signContract(
  signer: { renterId: string; userId: string; name: string }, shown: ContractTerms,
): Promise<"signed" | "changed" | "already-signed"> {
  const { id, title, starts_on, ends_on, amount_cents, cadence } = shown;
  const today = salonToday();
  const pdf = (await pdfVersions(signer.renterId)).get(`${id}.pdf`) ?? null;
  if (pdf !== shown.pdf || (ends_on && ends_on < today)) return "changed";

  const update = salonService().from("booth_rental_contracts").update({
    status: "signed", signed_on: today,
    signed_name: signer.name, signed_by: signer.userId, signed_at: new Date().toISOString(),
  }).match({ renter_id: signer.renterId, status: "sent", id, title, starts_on, amount_cents, cadence });
  const { data, error } = await (ends_on ? update.eq("ends_on", ends_on) : update.is("ends_on", null))
    .select("id").maybeSingle();
  // The database allows one signed contract per renter.
  if (error?.code === "23505") return "already-signed";
  if (error) throw error;
  return data ? "signed" : "changed";
}

/** The PDF attached to one of the renter's own contracts, or null. */
export async function contractPdf(renterId: string, contractId: string) {
  if (!isDashboardId(contractId)) return null;
  const service = salonService();
  const { data: contract, error } = await service.from("booth_rental_contracts").select("id")
    .eq("id", contractId).eq("renter_id", renterId).neq("status", "draft").maybeSingle<{ id: string }>();
  if (error || !contract) return null;
  return (await service.storage.from(CONTRACT_BUCKET).download(`${renterId}/${contract.id}.pdf`)).data;
}
