"use client";

import { useState, type FormEvent } from "react";
import { AddressElement, Elements, useElements } from "@stripe/react-stripe-js";
import { saveBillingProfile } from "@/app/account/billing/actions";
import {
  FormError, InlinePanel, PanelButtons, StripeFields, StripeUnavailable, useStripeFields,
} from "@/components/billing/form-parts";
import { useStripeForm } from "@/components/billing/use-stripe-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BillingProfile, BillingScope } from "@/lib/self-service-billing";

function ProfileFields({
  scope, profile, onSaved, onCancel,
}: { scope: BillingScope; profile: BillingProfile; onSaved: (message: string) => void; onCancel: () => void }) {
  const elements = useElements();
  const [email, setEmail] = useState(profile.email);
  const { status, events } = useStripeFields();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = elements?.getElement("address");
    if (!element) return;
    setBusy(true);
    setError("");
    try {
      // Also marks any missing fields inside the address form.
      const { complete, value } = await element.getValue();
      if (complete) {
        const { name, phone, address } = value;
        const result = await saveBillingProfile(scope, {
          name, email, phone: phone ?? "", address: { ...address, line2: address.line2 ?? "" },
        });
        if (result.success) return onSaved(result.success);
        setError(result.error ?? "");
      } else {
        setError("Complete your name and billing address.");
      }
    } catch {
      setError("We couldn’t save your billing details. Please try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="billing-email">Invoice email</Label>
        <Input
          id="billing-email" type="email" autoComplete="email" maxLength={254} required
          value={email} onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <StripeFields form="address" status={status}>
        <AddressElement
          {...events}
          options={{
            mode: "billing",
            fields: { phone: "always" },
            validation: { phone: { required: "never" } },
            defaultValues: { name: profile.name, phone: profile.phone, address: profile.address },
          }}
        />
      </StripeFields>
      <FormError>{error}</FormError>
      <PanelButtons submitLabel="Save billing details" busy={busy} disabled={status !== "ready"} onCancel={onCancel} />
    </form>
  );
}

export function ProfileForm({ scope, profile }: { scope: BillingScope; profile: BillingProfile }) {
  const { stripe, failed, appearance } = useStripeForm();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("");

  if (failed) return <StripeUnavailable />;
  if (open) {
    return (
      <InlinePanel label="Billing details">
        <Elements stripe={stripe} options={{ appearance }}>
          <ProfileFields
            scope={scope}
            profile={profile}
            onSaved={(message) => {
              setSaved(message);
              setOpen(false);
            }}
            onCancel={() => setOpen(false)}
          />
        </Elements>
      </InlinePanel>
    );
  }
  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={() => { setSaved(""); setOpen(true); }}>Edit billing details</Button>
      {saved && <p role="status" className="text-sm font-medium">{saved}</p>}
    </div>
  );
}
