"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startInvoicePayment } from "@/app/account/billing/actions";
import { FormError } from "@/components/billing/form-parts";
import { Button } from "@/components/ui/button";
import type { BillingScope } from "@/lib/self-service-billing";
import getStripe from "@/utils/get-stripejs";

/** Pay an open invoice with the saved method. Bank approval opens over this page. */
export function PayInvoice({ scope, invoiceId, amount }: { scope: BillingScope; invoiceId: string; amount: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "paid">("idle");
  const [error, setError] = useState("");

  async function pay() {
    setState("busy");
    setError("");
    try {
      const payment = await startInvoicePayment(scope, invoiceId);
      const stripe = await getStripe();
      if (payment.clientSecret && stripe) {
        const result = await stripe.confirmPayment({
          clientSecret: payment.clientSecret,
          redirect: "if_required",
          confirmParams: { payment_method: payment.paymentMethod, return_url: window.location.href },
        });
        if (result.paymentIntent && ["succeeded", "processing"].includes(result.paymentIntent.status)) {
          setState("paid");
          router.refresh();
          return;
        }
        setError(result.error?.message ?? "This payment didn’t go through. Update your payment method and try again.");
      } else {
        setError(payment.error ?? "Payments are temporarily unavailable. Please try again later.");
      }
    } catch {
      setError("We couldn’t reach the payment service. Refresh this page to check the invoice before trying again.");
    }
    setState("idle");
  }

  if (state === "paid") return <p role="status" className="text-sm font-medium">Payment received</p>;
  return (
    <div className="space-y-2">
      <Button size="sm" disabled={state === "busy"} onClick={pay}>{state === "busy" ? "Paying…" : `Pay ${amount}`}</Button>
      <FormError>{error}</FormError>
    </div>
  );
}
