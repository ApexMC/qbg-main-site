"use client";

import { useState } from "react";
import { LoaderCircle, Send } from "lucide-react";
import US_STATES from "@/utils/us_states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const selectClass = "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs outline-none transition-colors focus:border-ring focus:ring-3 focus:ring-ring/20";

export default function BetaTestForm() {
  const [status, setStatus] = useState<
    "idle" | "sending" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    setMessage("");

    const form = e.currentTarget;
    const formData = new FormData(form);

    const payload = {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      subject: "BlendIQ Beta Test Request",
      message: "Occupation: " + String(formData.get("occupation") || "") + "\n" +
               "Salon/Shop Name: " + String(formData.get("salonShopName") || "") + "\n" +
               "Address: " + String(formData.get("address") || "") + ", " + String(formData.get("city") || "") + ", " + String(formData.get("state") || "") + " " + String(formData.get("zipCode") || ""),
    };

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(data?.error || "Failed to send message.");

      setStatus("success");
      setMessage("Thanks! Your message has been sent.");
      form.reset();
    } catch (err: unknown) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <Card className="mt-8 w-full border-primary/10 bg-card/90 py-0 shadow-xl shadow-primary/5">
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Field id="beta-name" label="Name"><Input id="beta-name" name="name" autoComplete="name" required /></Field>
            <Field id="beta-email" label="Email"><Input id="beta-email" name="email" type="email" autoComplete="email" required /></Field>
            <Field id="beta-occupation" label="Occupation"><Input id="beta-occupation" name="occupation" autoComplete="organization-title" placeholder="Stylist, colorist, esthetician…" required /></Field>
            <Field id="beta-salon" label="Salon / Shop Name"><Input id="beta-salon" name="salonShopName" autoComplete="organization" required /></Field>
          </div>

          <div className="grid gap-6 border-t border-border pt-6 md:grid-cols-2">
            <Field id="beta-address" label="Address"><Input id="beta-address" name="address" autoComplete="street-address" required /></Field>
            <Field id="beta-city" label="City"><Input id="beta-city" name="city" autoComplete="address-level2" required /></Field>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <Field id="beta-state" label="State">
              <select id="beta-state" name="state" autoComplete="address-level1" required className={selectClass}>
                <option value="">Choose a state</option>
                {US_STATES.map((state) => (
                  <option key={state.value} value={state.value}>
                    {state.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="beta-zip" label="Zip Code"><Input id="beta-zip" name="zipCode" type="text" inputMode="numeric" pattern="\d*" maxLength={10} autoComplete="postal-code" required /></Field>
            <Field id="beta-country" label="Country"><Input id="beta-country" name="country" readOnly value="United States" className="bg-muted text-muted-foreground" /></Field>
          </div>

          <Button type="submit" size="lg" className="rounded-full" disabled={status === "sending"}>
            {status === "sending" ? <LoaderCircle className="animate-spin" /> : <Send />}
            {status === "sending" ? "Sending…" : "Submit Request"}
          </Button>

          {message ? (
            <p
              role="status"
              aria-live="polite"
              className={`text-sm ${status === "success" ? "text-success" : "text-destructive"}`}
            >
              {message}
            </p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{children}</div>;
}
