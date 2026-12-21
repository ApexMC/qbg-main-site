"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordGuidance } from "@/lib/salon/password";
import { finishSetup } from "./actions";

export default function SalonSetupPage() {
  const [link, setLink] = useState<{ token: string; existing: boolean } | null>(null);

  useEffect(() => {
    function readLink() {
      if (!window.location.hash) return;
      const params = new URLSearchParams(window.location.hash.slice(1));
      const token = params.get("existing") ?? params.get("setup") ?? "";
      setLink(/^[0-9a-f]{64}$/.test(token) ? { token, existing: params.has("existing") } : null);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  return (
    <main className="qbg-section qbg-glow min-h-[70vh] px-5">
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <p className="qbg-eyebrow">Quantum Beauty Group</p>
          <h1 className="mt-3 text-3xl font-bold">Welcome to the salon</h1>
        </CardHeader>
        <CardContent>
          {link ? (
            <ActionForm key={link.token} action={finishSetup} submitLabel="Continue to salon portal">
              <input type="hidden" name="token" value={link.token} />
              <p className="text-sm text-muted-foreground">
                {link.existing ? "Use the password for your existing QBG account." : passwordGuidance}
              </p>
              <Label htmlFor="password">{link.existing ? "Current password" : "New password"}</Label>
              <Input id="password" name="password" type="password" minLength={link.existing ? 1 : 8}
                autoComplete={link.existing ? "current-password" : "new-password"} required />
              {link.existing ? (
                <Link className="block text-sm font-medium text-primary underline" href="/account/password-reset">Forgot password?</Link>
              ) : (
                <>
                  <Label htmlFor="confirm">Confirm password</Label>
                  <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
                </>
              )}
            </ActionForm>
          ) : (
            <p>Open the most recent link in your invitation email or ask your salon admin to resend it.</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
