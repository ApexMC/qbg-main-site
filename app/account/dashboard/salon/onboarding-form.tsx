"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, Mail, Scissors, Store } from "lucide-react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { Input } from "@/components/ui/input";
import { passwordGuidance } from "@/lib/salon/password";
import { createSalonAccount } from "./actions";

const roles = [
  { value: "stylist", label: "Stylist", Icon: Scissors },
  { value: "booth_renter", label: "Booth renter", Icon: Store },
];

const methods = [
  { value: "email", label: "Email a setup link", Icon: Mail },
  { value: "password", label: "Set an initial password", Icon: KeyRound },
];

export function OnboardingForm({ locations, locationId, owner, onOptimistic }: {
  locations: { id: string; name: string }[];
  locationId?: string;
  owner: boolean;
  onOptimistic: (form: FormData) => void;
}) {
  const [role, setRole] = useState(locationId ? "booth_renter" : "stylist");
  const [method, setMethod] = useState("email");
  return (
    <ActionForm action={createSalonAccount} submitLabel={method === "email" ? "Send invitation" : "Create account"} resetOnSuccess onOptimistic={onOptimistic}>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-2 text-sm font-semibold">Portal role</legend>
        {roles.map(({ value, label, Icon }) => (
          <label key={value} className="flex cursor-pointer flex-wrap items-center justify-center gap-2 rounded-lg border border-border px-2 py-3 text-sm font-medium has-checked:border-primary has-checked:bg-primary/5 has-checked:text-primary has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <input type="radio" className="sr-only" value={value} name="role" checked={role === value} onChange={() => setRole(value)} />
            <Icon className="size-4" aria-hidden />{label}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-3 text-sm font-medium">
        <label>First name<Input className="mt-1.5" name="first_name" maxLength={60} autoComplete="off" required /></label>
        <label>Last name<Input className="mt-1.5" name="last_name" maxLength={60} autoComplete="off" required /></label>
        <label className="col-span-2">Email<Input className="mt-1.5" name="email" type="email" maxLength={254} autoComplete="off" required /></label>
        <label className="col-span-2">Phone <span className="font-normal text-muted-foreground">(optional)</span>
          <Input className="mt-1.5" name="phone" type="tel" maxLength={40} autoComplete="off" />
        </label>
        {role === "booth_renter" && (
          <>
            <label className="col-span-2">Salon
              <select name="location_id" required defaultValue={locationId ?? locations[0]?.id ?? ""}
                className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3">
                {!locations.length && <option value="">No salon locations</option>}
                {locations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            {!locations.length && <p className="col-span-2 text-muted-foreground">
              {owner ? <Link href="/account/dashboard" className="underline">Set up a salon in Locations first.</Link>
                : "Ask an owner to add a salon location first."}
            </p>}
            <p className="col-span-2 font-normal text-muted-foreground">
              Next, {owner ? "add" : "ask an owner to add"} a contract to the renter’s page and mark it Sent. The renter signs it in their salon portal, and it sets their rent and payment schedule.
            </p>
          </>
        )}
      </div>
      <fieldset className="space-y-3">
        <legend className="mb-3 w-full border-t border-border pt-4 text-sm font-semibold">Account setup</legend>
        {methods.map(({ value, label, Icon }) => (
          <label key={value} className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} className="size-4 accent-primary" />
            <Icon className="size-4 text-muted-foreground" aria-hidden /> {label}
          </label>
        ))}
        {method === "email" ? (
          <p className="text-sm text-muted-foreground">The link expires in 24 hours and works once.</p>
        ) : (
          <div className="space-y-3 text-sm font-medium">
            <label className="block">Initial password
              <Input className="mt-1.5" type="password" autoComplete="new-password" name="password" minLength={8} required />
              <span className="mt-1.5 block font-normal text-muted-foreground">{passwordGuidance}</span>
            </label>
            <label className="block">Confirm password
              <Input className="mt-1.5" type="password" autoComplete="new-password" name="confirm" required />
            </label>
          </div>
        )}
      </fieldset>
    </ActionForm>
  );
}
