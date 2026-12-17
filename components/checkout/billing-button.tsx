"use client";

import { PRO_LOOKUP_KEY } from "@/lib/plan";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function BillingButton({ checkout = false }: { checkout?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function openBilling() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(checkout ? "/api/checkout" : "/api/stripe/customer-portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: checkout ? JSON.stringify({ lookupKey: PRO_LOOKUP_KEY }) : undefined,
      });
      if (response.status === 401) {
        router.push("/sign-in?next=" + encodeURIComponent(checkout ? "/blend-iq/go-pro" : "/account"));
        return;
      }
      const data = await response.json();
      if (response.ok && data.url) {
        window.location.assign(data.url);
        return;
      }
      setError(data.error || "Billing is temporarily unavailable.");
    } catch {
      setError("We couldn’t connect to billing. Please try again.");
    }
    setBusy(false);
  }
  return (
    <div>
      <Button
        size="lg"
        className={checkout ? "w-full" : "w-full sm:w-auto"}
        disabled={busy}
        onClick={openBilling}
      >
        {busy && <LoaderCircle className="animate-spin" />}
        {busy ? "Opening Stripe…" : checkout ? "Continue to checkout" : "Manage subscription"}
      </Button>
      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
