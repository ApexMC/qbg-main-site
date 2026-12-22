import { Skeleton } from "@/components/ui/skeleton";

export default function SuccessLoading() {
  return (
    <main className="qbg-container qbg-section flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 shadow-xl shadow-primary/5">
        <p className="qbg-eyebrow">BlendIQ Pro</p>
        <h1 className="mt-4 text-3xl font-bold">Confirming checkout…</h1>
        <p role="status" className="mt-4 leading-7 text-muted-foreground">
          We’re checking your payment with Stripe. This usually takes a moment.
        </p>
        <Skeleton className="mt-6 block h-10 w-32 rounded-lg" />
      </div>
    </main>
  );
}
