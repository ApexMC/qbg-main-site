"use client";

import { useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { finishCardUpdate, startCardUpdate } from "@/app/account/billing/actions";
import {
  FormError, InlinePanel, PanelButtons, StripeFields, StripeUnavailable, useStripeFields,
} from "@/components/billing/form-parts";
import { useStripeForm } from "@/components/billing/use-stripe-form";
import { Button } from "@/components/ui/button";
import type { BillingScope } from "@/lib/self-service-billing";

function SetupStep({ submitLabel, onSaved, onCancel }: {
  submitLabel: string; onSaved: (setupIntentId: string) => Promise<void>; onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { status, events } = useStripeFields();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError("");
    try {
      const result = await stripe.confirmSetup({
        elements,
        redirect: "if_required",
        confirmParams: { return_url: window.location.href },
      });
      if (result.setupIntent) return await onSaved(result.setupIntent.id);
      setError(result.error.message ?? "Check your payment details and try again.");
    } catch {
      setError("We couldn’t reach the payment service. Please try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <StripeFields form="payment" status={status}><PaymentElement {...events} /></StripeFields>
      <FormError>{error}</FormError>
      <PanelButtons submitLabel={submitLabel} busy={busy} disabled={status !== "ready"} onCancel={onCancel} />
    </form>
  );
}

/** `automatic` also moves cash rent to card payments. Tell the renter what they will be charged beside it. */
export function PaymentMethodForm({ scope, replacing, automatic = false }: { scope: BillingScope; replacing: boolean; automatic?: boolean }) {
  const { stripe, failed, appearance } = useStripeForm();
  const [clientSecret, setClientSecret] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ error?: string; success?: string }>({});

  async function open() {
    setBusy(true);
    setResult({});
    const setup = await startCardUpdate(scope).catch(() => ({
      clientSecret: undefined, error: "We couldn’t connect to billing. Please try again.",
    }));
    setClientSecret(setup.clientSecret);
    setResult({ error: setup.error });
    setBusy(false);
  }

  // A setup can only be confirmed once, so any retry starts from a new one.
  async function finish(setupIntentId: string) {
    const saved = await finishCardUpdate(scope, setupIntentId, automatic).catch(() => ({
      error: "We couldn’t confirm your new payment method. Refresh this page to check it.",
    }));
    setClientSecret(undefined);
    setResult(saved);
  }

  if (failed) return <StripeUnavailable />;
  if (clientSecret) {
    return (
      <InlinePanel label="New payment method">
        <Elements stripe={stripe} options={{ clientSecret, appearance }}>
          <SetupStep submitLabel={automatic ? "Turn on card payments" : "Save payment method"} onSaved={finish} onCancel={() => setClientSecret(undefined)} />
        </Elements>
      </InlinePanel>
    );
  }
  return (
    <div className="space-y-3">
      <Button variant="outline" disabled={busy} onClick={open}>
        {busy ? "Opening…" : automatic ? "Pay by card instead" : replacing ? "Update payment method" : "Add payment method"}
      </Button>
      <FormError>{result.error}</FormError>
      {result.success && <p role="status" className="text-sm font-medium">{result.success}</p>}
    </div>
  );
}
