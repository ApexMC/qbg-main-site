import { requireSalonAccount } from "@/lib/salon/access";
import { contractPdf } from "@/lib/salon/contracts";

export async function GET(_: Request, { params }: { params: Promise<{ contractId: string }> }) {
  const { contractId } = await params;
  const { account } = await requireSalonAccount();
  const pdf = account.renter_id && await contractPdf(account.renter_id, contractId);
  if (!pdf) return new Response("Contract not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="booth-rental-contract.pdf"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
