"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function FormError({ children }: { children?: string }) {
  return children ? <p role="alert" className="text-sm font-medium text-destructive">{children}</p> : null;
}

export function StripeUnavailable() {
  return (
    <FormError>The secure payment form couldn’t load. Turn off any content blocker for this site, then refresh.</FormError>
  );
}

// The fields Stripe draws for each form, sized in quarters of a row. Stripe lays them out
// by the width of the form, not the screen.
const full = "col-span-4";
const halfWhenWide = "col-span-4 @lg:col-span-2";
const cardDetail = "col-span-4 @sm:col-span-2 @xl:col-span-1";
const stripeFields = {
  // Card number, expiry, security code, country, ZIP code.
  payment: ["col-span-4 @xl:col-span-2", cardDetail, cardDetail, halfWhenWide, halfWhenWide],
  // Name, country, two address lines, city, state, ZIP code, phone.
  address: [full, full, full, full, full, halfWhenWide, halfWhenWide, full],
};
type StripeForm = keyof typeof stripeFields;

/** Holds a form's place until Stripe can draw its own fields. */
export function StripeLoading({ form }: { form: StripeForm }) {
  return (
    <div className="@container">
      <LoadingStatus>Loading secure payment form…</LoadingStatus>
      <div className="grid grid-cols-4 gap-3">
        {stripeFields[form].map((width, index) => (
          <div key={index} className={width}>
            <p className="text-sm"><Skeleton className="w-20" /></p>
            <Skeleton className="mt-0.5 block h-11 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Follows a Stripe element as it loads. Spread `events` on the element and wrap it in `StripeFields`. */
export function useStripeFields() {
  const [status, setStatus] = useState<"waiting" | "drawing" | "ready" | "failed">("waiting");
  return {
    status,
    events: {
      onLoaderStart: () => setStatus("drawing"),
      onReady: () => setStatus("ready"),
      onLoadError: () => setStatus("failed"),
    },
  };
}

/**
 * Stripe shows its own placeholders once it starts drawing. Ours are hidden then, but keep
 * their space until its fields have grown to full height, which takes a moment after they're
 * ready. Otherwise the form would collapse and grow back.
 */
export function StripeFields({ form, status, children }: {
  form: StripeForm; status: ReturnType<typeof useStripeFields>["status"]; children: ReactNode;
}) {
  if (status === "failed") return <StripeUnavailable />;
  return (
    <div className="grid *:col-start-1 *:row-start-1 *:min-w-0">
      <div className={cn(status !== "waiting" && "invisible", status === "ready" && "hidden transition-[display] transition-discrete duration-400")}>
        <StripeLoading form={form} />
      </div>
      <div>{children}</div>
    </div>
  );
}

/** A form that opens in place. It takes focus from the button it replaces. */
export function InlinePanel({ label, children }: { label: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);
  return (
    <div
      ref={panel}
      role="group"
      aria-label={label}
      tabIndex={-1}
      className="rounded-xl border border-border bg-background/70 p-4 text-left outline-none sm:p-5"
    >
      {children}
    </div>
  );
}

export function PanelButtons({
  submitLabel, busy, disabled = false, onCancel,
}: { submitLabel: string; busy: boolean; disabled?: boolean; onCancel: () => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit" size="lg" disabled={busy || disabled}>
        {busy && <LoaderCircle className="animate-spin" aria-hidden />}
        {busy ? "Processing…" : submitLabel}
      </Button>
      <Button type="button" size="lg" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
    </div>
  );
}
