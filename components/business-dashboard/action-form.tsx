"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/app/account/dashboard/locations/actions";

/** An unanswered request may still have been saved, so ask people to look before repeating it. */
export function connectionError(error: unknown): FormResult {
  // Redirects and "not found" also arrive as errors. Next.js handles those.
  unstable_rethrow(error);
  return { error: "We couldn’t confirm this was saved. Refresh the page to check before trying again." };
}

export function ActionForm({
  action,
  children,
  submitLabel,
  variant = "default",
  resetOnSuccess = false,
  onOptimistic,
}: {
  action: (state: FormResult, form: FormData) => Promise<FormResult>;
  children?: ReactNode;
  submitLabel: string;
  variant?: "default" | "outline" | "destructive";
  resetOnSuccess?: boolean;
  /**
   * Show the expected result with a `useOptimistic` setter. React replaces it with the saved
   * data, or undoes it if the action fails. Leave it out when money moves or a contract is
   * signed or ended, so the page never claims something that hasn't happened.
   */
  onOptimistic?: (form: FormData) => void;
}) {
  const [result, dispatch, pending] = useActionState(
    (state: FormResult, form: FormData) => action(state, form).catch(connectionError), {},
  );
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (result.success && resetOnSuccess) form.current?.reset();
  }, [result, resetOnSuccess]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => {
      onOptimistic?.(data);
      dispatch(data);
    });
  }

  return (
    <form ref={form} action={dispatch} onSubmit={submit} className="space-y-3">
      <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-65">
        {children}
        <Button type="submit" variant={variant}>{pending ? "Saving…" : submitLabel}</Button>
      </fieldset>
      {!pending && result.error && <p role="alert" className="text-sm font-medium text-destructive">{result.error}</p>}
      {!pending && result.success && <p role="status" className="text-sm font-medium text-foreground">{result.success}</p>}
    </form>
  );
}
