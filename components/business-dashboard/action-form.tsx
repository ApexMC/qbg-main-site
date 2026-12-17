"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/app/account/dashboard/locations/actions";

export function ActionForm({
  action,
  children,
  submitLabel,
  variant = "default",
  resetOnSuccess = false,
}: {
  action: (state: FormResult, form: FormData) => Promise<FormResult>;
  children?: ReactNode;
  submitLabel: string;
  variant?: "default" | "outline" | "destructive";
  resetOnSuccess?: boolean;
}) {
  const [result, dispatch, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (result.success && resetOnSuccess) form.current?.reset();
  }, [result, resetOnSuccess]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  return (
    <form ref={form} action={dispatch} onSubmit={submit} className="space-y-3">
      <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-65">
        {children}
        <Button type="submit" variant={variant}>{pending ? "Saving…" : submitLabel}</Button>
      </fieldset>
      {result.error && <p role="alert" className="text-sm font-medium text-destructive">{result.error}</p>}
      {result.success && <p role="status" className="text-sm font-medium text-foreground">{result.success}</p>}
    </form>
  );
}
