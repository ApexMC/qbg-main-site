"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [messageClass, setMessageClass] = useState<"" | "qbg-success" | "qbg-error">("");
  const [isReady, setIsReady] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const supabase = useMemo(() => configured ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { flowType: "implicit" } }) : null, [configured]);

  const updateMessage = (
    text: string,
    cls: "" | "qbg-success" | "qbg-error" = ""
  ) => {
    setMessage(text);
    setMessageClass(cls);
  };

  useEffect(() => {
    async function initFromHash() {
      try {
        if (!supabase) throw new Error("Password reset is temporarily unavailable.");
        const hash = window.location.hash.startsWith("#")
          ? window.location.hash.slice(1)
          : "";

        const params = new URLSearchParams(hash);
        const type = params.get("type");
        const access_token = params.get("access_token");
        const refresh_token = params.get("refresh_token");

        if (type !== "recovery" || !access_token || !refresh_token) {
          throw new Error("Invalid or expired reset link. Please request a new one.");
        }

        const { error } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });

        if (error) throw error;

        window.history.replaceState(
          {},
          document.title,
          window.location.pathname + window.location.search
        );
        setIsReady(true);
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Invalid or expired reset link. Please request a new one.";

        updateMessage(errorMessage, "qbg-error");
        setIsDisabled(true);
      }
    }

    initFromHash();
  }, [supabase]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    updateMessage("");

    const pw = password.trim();

    if (pw.length < 8) {
      updateMessage("Password must be at least 8 characters.", "qbg-error");
      return;
    }

    const { data } = await supabase.auth.getSession();

    if (!data?.session) {
      updateMessage("Session missing. Reopen the reset link.", "qbg-error");
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: pw });

    if (error) {
      updateMessage(error.message, "qbg-error");
      return;
    }

    updateMessage(
      "Password updated successfully. You can return to the app and log in.",
      "qbg-success"
    );

    await supabase.auth.signOut();
    setPassword("");
  }

  return (
      <main className="qbg-section min-h-[75vh]">
        <div className="mx-auto w-full max-w-md px-5 sm:px-8">
          <Card className="border-primary/10 bg-card/90 shadow-xl shadow-primary/5">
            <CardHeader>
              <CardTitle className="text-2xl">Reset Password</CardTitle>
              <CardDescription>
                {message && (
                  messageClass === "qbg-success" ? (
                    <p role="status" className={`mt-2 rounded-xl bg-success/10 p-3 text-success ${messageClass}`}>{message}</p>
                  ) : (
                    <p role="alert" className={`mt-2 rounded-xl bg-destructive/10 p-3 text-destructive ${messageClass}`}>{message}</p>
                  ))
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="new-password">
                    New Password
                  </Label>
                  <Input
                    type="password"
                    id="new-password"
                    name="new-password"
                    autoComplete="new-password"
                    required
                    disabled={isDisabled}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter a strong new password"
                  />
                  <p className="text-sm text-muted-foreground">
                    Tip: Use at least 8 characters with a mix of letters, numbers &amp; symbols.
                  </p>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={isDisabled || !isReady}
                >
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
  );
}
