"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  BillingAddressElement,
  CheckoutProvider,
  PaymentElement,
  useCheckout,
} from "@stripe/react-stripe-js/checkout";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import {
  FormError, InlinePanel, PanelButtons, StripeFields, StripeLoading, StripeUnavailable, useStripeFields,
} from "@/components/billing/form-parts";
import { useStripeForm } from "@/components/billing/use-stripe-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { toE164 } from "@/lib/phone";

const summary = "space-y-2 rounded-lg bg-muted p-4 text-sm";
const summaryLine = "flex justify-between gap-4";
const summaryTotal = "flex justify-between gap-4 border-t border-border pt-2 font-semibold";

type CheckoutProps = {
  /** Ask for the billing address and phone number the Checkout Session requires. */
  collectContact?: boolean;
  onComplete: (sessionId: string) => void;
};

/** The order summary and payment fields, before Stripe has priced the order. */
function CheckoutSkeleton({ collectContact }: Pick<CheckoutProps, "collectContact">) {
  return (
    <div className="space-y-5">
      <dl className={summary}>
        <div className={summaryLine}>
          <dt><Skeleton className="w-40" /></dt>
          <dd><Skeleton className="w-14" /></dd>
        </div>
        <div className={summaryTotal}>
          <dt>Due today</dt>
          <dd><Skeleton className="w-14" /></dd>
        </div>
        <div className={summaryLine}>
          <dt><Skeleton className="w-28" /></dt>
          <dd><Skeleton className="w-14" /></dd>
        </div>
      </dl>
      {collectContact && <StripeLoading form="address" />}
      <StripeLoading form="payment" />
    </div>
  );
}

function PaymentStep({ collectContact = false, onComplete, onCancel }: CheckoutProps & { onCancel: () => void }) {
  const state = useCheckout();
  const address = useStripeFields();
  const payment = useStripeFields();
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (state.type === "loading") return <CheckoutSkeleton collectContact={collectContact} />;
  if (state.type === "error") {
    return (
      <div className="space-y-3">
        <FormError>We couldn’t load this checkout. Close it and try again.</FormError>
        <Button type="button" variant="outline" onClick={onCancel}>Close</Button>
      </div>
    );
  }
  const { checkout } = state;
  const { recurring, total } = checkout;

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phoneNumber = collectContact ? toE164(phone) : undefined;
    if (phoneNumber === null) {
      setError("Enter a valid phone number. Include the country code if it’s outside the US.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      // Bank approval opens over this page, so the customer never leaves it.
      const result = await checkout.confirm({ redirect: "if_required", ...(phoneNumber && { phoneNumber }) });
      if (result.type === "success") {
        onComplete(result.session.id);
        return;
      }
      setError(result.error.message);
    } catch {
      setError("We couldn’t reach the payment service. Check your account before trying again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={pay} className="space-y-5">
      <dl className={summary}>
        {checkout.lineItems.map((item) => (
          <div key={item.id} className={summaryLine}>
            <dt className="min-w-0 wrap-anywhere">{item.name}</dt>
            <dd className="tabular-nums">{item.total.amount}</dd>
          </div>
        ))}
        <div className={summaryTotal}>
          <dt>Due today</dt>
          <dd className="tabular-nums">{total.total.amount}</dd>
        </div>
        {recurring && (
          <div className="flex justify-between gap-4 text-muted-foreground">
            <dt>Then every {recurring.intervalCount === 1 ? recurring.interval : `${recurring.intervalCount} ${recurring.interval}s`}</dt>
            <dd className="tabular-nums">{recurring.dueNext.total.amount}</dd>
          </div>
        )}
      </dl>
      {collectContact && (
        <>
          <StripeFields form="address" status={address.status}><BillingAddressElement {...address.events} /></StripeFields>
          <div className="space-y-2">
            <Label htmlFor="checkout-phone">Phone number</Label>
            <Input
              id="checkout-phone" type="tel" autoComplete="tel" maxLength={24} required
              value={phone} onChange={(event) => setPhone(event.target.value)}
            />
          </div>
        </>
      )}
      <StripeFields form="payment" status={payment.status}><PaymentElement {...payment.events} /></StripeFields>
      <FormError>{error}</FormError>
      <PanelButtons submitLabel={`Pay ${total.total.amount}`} busy={busy} onCancel={onCancel} />
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <LockKeyhole className="size-3.5 shrink-0" aria-hidden /> Payments are encrypted and processed by Stripe.
      </p>
    </form>
  );
}

function CheckoutPanel({ clientSecret, ...props }: CheckoutProps & { clientSecret: string; onCancel: () => void }) {
  const { stripe, failed, appearance } = useStripeForm();
  const options = useMemo(() => ({ clientSecret, elementsOptions: { appearance } }), [clientSecret, appearance]);
  if (failed) return <StripeUnavailable />;
  return (
    <CheckoutProvider stripe={stripe} options={options}>
      <PaymentStep {...props} />
    </CheckoutProvider>
  );
}

/** A button that opens a complete Stripe checkout in place. */
export default function CheckoutForm({
  start, startLabel, onComplete, collectContact,
}: CheckoutProps & {
  start: () => Promise<{ clientSecret?: string; error?: string }>;
  startLabel: string;
}) {
  const [clientSecret, setClientSecret] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setBusy(true);
    setError("");
    const result = await start().catch(() => ({ clientSecret: undefined, error: "We couldn’t connect to billing. Please try again." }));
    setClientSecret(result.clientSecret);
    setError(result.error ?? "");
    setBusy(false);
  }

  if (clientSecret) {
    return (
      <InlinePanel label="Checkout">
        <CheckoutPanel
          clientSecret={clientSecret}
          collectContact={collectContact}
          onComplete={onComplete}
          onCancel={() => setClientSecret(undefined)}
        />
      </InlinePanel>
    );
  }
  return (
    <div className="space-y-3">
      <Button size="lg" className="w-full" disabled={busy} onClick={open}>
        {busy && <LoaderCircle className="animate-spin" aria-hidden />}
        {busy ? "Opening checkout…" : startLabel}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}
