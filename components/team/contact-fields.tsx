"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Send } from "lucide-react";
import { type ContactMessage, limits, spamTrap } from "@/lib/contact";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import US_STATES from "@/utils/us_states";

export const selectClass =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base sm:text-sm shadow-xs outline-none focus:border-ring focus:ring-3 focus:ring-ring/30";

export function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function ContactFields({ prefix }: { prefix: string }) {
  return (
    <>
      <Field id={prefix + "-name"} label="Name">
        <Input id={prefix + "-name"} name="name" autoComplete="name" maxLength={limits.name} required />
      </Field>
      <Field id={prefix + "-email"} label="Email">
        <Input
          id={prefix + "-email"}
          name="email"
          type="email"
          autoComplete="email"
          maxLength={limits.email}
          required
        />
      </Field>
    </>
  );
}

export function AddressFields({ prefix }: { prefix: string }) {
  return (
    <div className="grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
      <Field id={prefix + "-address"} label="Street address">
        <Input
          id={prefix + "-address"}
          name="address"
          autoComplete="street-address"
          maxLength={200}
          required
        />
      </Field>
      <Field id={prefix + "-city"} label="City">
        <Input id={prefix + "-city"} name="city" autoComplete="address-level2" maxLength={100} required />
      </Field>
      <Field id={prefix + "-state"} label="State">
        <select
          id={prefix + "-state"}
          name="state"
          autoComplete="address-level1"
          required
          className={selectClass}
        >
          <option value="">Choose a state</option>
          {US_STATES.map((state) => (
            <option key={state.value} value={state.value}>
              {state.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id={prefix + "-zip"} label="ZIP code">
        <Input
          id={prefix + "-zip"}
          name="zipCode"
          inputMode="numeric"
          autoComplete="postal-code"
          pattern="[0-9]{5}(-?[0-9]{4})?"
          title="Enter a 5-digit ZIP code or ZIP+4"
          maxLength={10}
          required
        />
      </Field>
    </div>
  );
}

export function addressLine(data: FormData) {
  return `Address: ${data.get("address")}, ${data.get("city")}, ${data.get("state")} ${data.get("zipCode")}`;
}

type Details = Pick<ContactMessage, "subject" | "message">;
export function useContactForm(details: (data: FormData) => Details, success: string) {
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setNotice(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.get("name"), email: data.get("email"), [spamTrap]: data.get(spamTrap), ...details(data) }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        setNotice({ text: result.error || "We couldn’t send your message. Please try again.", error: true });
        return;
      }
      form.reset();
      setNotice({ text: success });
    } catch {
      setNotice({ text: "We couldn’t connect. Check your connection and try again.", error: true });
    } finally {
      setSending(false);
    }
  }
  return { sending, notice, submit, clearNotice: () => setNotice(null) };
}

export function ContactSubmit({ state, label }: { state: ReturnType<typeof useContactForm>; label: string }) {
  const { sending, notice } = state;
  return (
    <>
      {/* People never see this field. Spam bots tend to fill it, and the server turns those away. */}
      <div className="hidden" aria-hidden="true">
        <label>Leave this field blank <input name={spamTrap} tabIndex={-1} autoComplete="off" /></label>
      </div>
      <Button type="submit" size="lg" className="w-full rounded-full sm:w-auto" disabled={sending}>
        {sending ? <LoaderCircle className="animate-spin" /> : <Send />}
        {sending ? "Sending…" : label}
      </Button>
      {notice && (
        <p
          role={notice.error ? "alert" : "status"}
          className={notice.error ? "wrap-anywhere text-destructive" : "text-success"}
        >
          {notice.text}
        </p>
      )}
    </>
  );
}
