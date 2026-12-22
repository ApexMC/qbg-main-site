import { getInvoicePdf, type BillingScope } from "@/lib/self-service-billing";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ scope: string; invoiceId: string }> },
) {
  const { scope, invoiceId } = await params;
  try {
    // An unknown scope, another customer's invoice and a signed-out visitor all fail here.
    const { body, name } = await getInvoicePdf(scope as BillingScope, invoiceId);
    return new Response(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Invoice not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
}
