"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ContactFields,
  AddressFields,
  Field,
  addressLine,
  ContactSubmit,
  useContactForm,
} from "./contact-fields";

export default function BetaTestForm() {
  const state = useContactForm(
    (data) => ({
      subject: "BlendIQ Beta Test Request",
      message: [
        `Occupation: ${data.get("occupation")}`,
        `Salon/shop: ${data.get("salonShopName")}`,
        addressLine(data),
      ].join("\n"),
    }),
    "Thanks for applying to test BlendIQ. We’ve received your request.",
  );
  return (
    <Card className="mt-8 w-full bg-card/90 py-0 shadow-xl shadow-primary/5">
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={state.submit} onChange={state.clearNotice}>
          <fieldset disabled={state.sending} className="min-w-0 space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <ContactFields prefix="beta" />
              <Field id="beta-occupation" label="Occupation">
                <Input
                  id="beta-occupation"
                  name="occupation"
                  autoComplete="organization-title"
                  placeholder="Stylist, colorist, esthetician…"
                  maxLength={120}
                  required
                />
              </Field>
              <Field id="beta-salon" label="Salon or shop name">
                <Input
                  id="beta-salon"
                  name="salonShopName"
                  autoComplete="organization"
                  maxLength={160}
                  required
                />
              </Field>
            </div>
            <AddressFields prefix="beta" />
            <ContactSubmit state={state} label="Submit application" />
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
