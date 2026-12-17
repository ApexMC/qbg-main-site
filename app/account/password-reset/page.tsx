"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import createClient, { authConfigured } from "@/app/supabase/client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const invalidLink = "This link is invalid or expired. Request a new one and open it in the same browser.";
type Step = "checking" | "request" | "sent" | "update" | "done";

export default function ResetPasswordPage() {
  const [step, setStep] = useState<Step>("checking");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const recoveryUser = useRef<string | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (!authConfigured) return;

    async function checkLink() {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.slice(1));
      const reset = url.searchParams.get("reset");
      if (!hash.size && !reset && !url.searchParams.has("error")) {
        setStep("request");
        return;
      }
      window.history.replaceState(window.history.state, "", url.pathname);
      const supabase = createClient();
      // Older BlendIQ links carry a token pair. New web links use PKCE in proxy.ts.
      if (hash.get("type") === "recovery" && hash.get("access_token") && hash.get("refresh_token")) {
        const { error } = await supabase.auth.setSession({
          access_token: hash.get("access_token")!,
          refresh_token: hash.get("refresh_token")!,
        });
        if (error) throw error;
      } else if (reset !== "ready") {
        throw new Error(invalidLink);
      }
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error(invalidLink);
      recoveryUser.current = data.user.id;
      setStep("update");
    }

    function readLink() {
      recoveryUser.current = null;
      setStep("checking");
      setError("");
      void checkLink().catch(() => {
        setError(invalidLink);
        setStep("request");
      });
    }
    if (!initialized.current) {
      initialized.current = true;
      readLink();
    }
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const supabase = createClient();
    setBusy(true);
    setError("");
    try {
      if (step === "request") {
        const { error } = await supabase.auth.resetPasswordForEmail(String(fields.get("email")).trim(), {
          redirectTo: new URL("/account/password-reset", window.location.origin).href,
        });
        if (error) throw error;
        setStep("sent");
      } else if (step === "update") {
        const password = String(fields.get("password"));
        if (password !== fields.get("confirm")) {
          setError("Passwords do not match.");
          return;
        }
        const { data } = await supabase.auth.getUser();
        if (!data.user || data.user.id !== recoveryUser.current) {
          setError(invalidLink);
          setStep("request");
          return;
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setStep("done");
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) setError("Please sign out of your account before signing back in.");
      }
    } catch {
      setError(
        step === "request"
          ? "We couldn’t send a link. Wait a moment and try again."
          : "We couldn’t update your password. Try a new password or request another link.",
      );
    } finally {
      setBusy(false);
    }
  }

  const updating = step === "update";
  return (
    <main className="qbg-container qbg-section min-h-[75vh]">
      <Card className="mx-auto max-w-md bg-card/90 py-6 shadow-xl shadow-primary/5 sm:p-4">
        <CardHeader>
          <h1 className="text-3xl font-bold tracking-tight">
            {updating ? "Choose a new password" : "Reset password"}
          </h1>
        </CardHeader>
        <CardContent className="space-y-5">
          {!authConfigured ? (
            <p role="alert">Password reset is temporarily unavailable.</p>
          ) : (
            <>
              {step === "checking" && <p role="status">Checking your link…</p>}
              {step === "sent" && (
                <p role="status">
                  If an account matches that email, you’ll receive a reset link. Open it in this browser to
                  choose a new password.
                </p>
              )}
              {step === "done" && (
                <p role="status" className="text-success">
                  Your password has been updated. Sign in with your new password.
                </p>
              )}
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              {(updating || step === "request") && (
                <form key={step} onSubmit={submit} className="space-y-5">
                  {updating ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="new-password">New password (at least 8 characters)</Label>
                        <Input
                          type="password"
                          id="new-password"
                          name="password"
                          autoComplete="new-password"
                          minLength={8}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirm-password">Confirm new password</Label>
                        <Input
                          type="password"
                          id="confirm-password"
                          name="confirm"
                          autoComplete="new-password"
                          required
                        />
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <Label htmlFor="reset-email">Account email</Label>
                      <Input type="email" id="reset-email" name="email" autoComplete="email" required />
                    </div>
                  )}
                  <Button className="w-full" disabled={busy} type="submit" size="lg">
                    {busy ? "Please wait…" : updating ? "Update password" : "Send reset link"}
                  </Button>
                </form>
              )}
              {(step === "sent" || (updating && error)) && (
                <Button
                  variant="link"
                  disabled={busy}
                  onClick={() => {
                    setStep("request");
                    setError("");
                  }}
                >
                  Request another link
                </Button>
              )}
            </>
          )}
          <Link href="/sign-in" className="block text-center font-medium text-primary hover:underline">
            Back to sign in
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
