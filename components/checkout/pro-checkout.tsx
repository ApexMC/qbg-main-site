"use client";

import { useRouter } from "next/navigation";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import { PRO_LOOKUP_KEY } from "@/lib/plan";

export function ProCheckout() {
  const router = useRouter();

  async function start() {
    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lookupKey: PRO_LOOKUP_KEY }),
    });
    if (response.status === 401) router.push("/sign-in?next=" + encodeURIComponent("/blend-iq/go-pro"));
    return response.json();
  }

  return (
    <CheckoutForm
      start={start}
      startLabel="Continue to checkout"
      collectContact
      onComplete={(sessionId) => router.push(`/blend-iq/success?session_id=${encodeURIComponent(sessionId)}`)}
    />
  );
}
