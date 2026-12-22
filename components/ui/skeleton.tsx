import { cn } from "@/lib/utils";

/**
 * A placeholder for something still loading. It is sized in text units and sits on the
 * baseline, so inside the element it stands in for, the line keeps its height when the
 * text arrives. Set a height to stand in for anything else.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block h-[0.75em] max-w-full animate-pulse rounded-md bg-foreground/10", className)}
    />
  );
}

/** Tells screen readers what the placeholders show everyone else. */
export function LoadingStatus({ children = "Loading…" }: { children?: string }) {
  return <p role="status" className="sr-only">{children}</p>;
}
