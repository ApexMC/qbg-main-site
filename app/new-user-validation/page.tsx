import Link from "next/link";
import { Button } from "@/components/ui/button";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Welcome to QBG",
  description: "Quantum Beauty Group account confirmation.",
  path: "/new-user-validation",
  noIndex: true,
});

export default function NewUserValidationPage() {
  return (
    <main className="relative isolate flex min-h-[60vh] flex-col items-center justify-center overflow-hidden px-5 py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[36rem] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/12 blur-3xl"
      />
      <h1 className="qbg-rise text-center font-bold">
        <span className="block text-4xl tracking-tight sm:text-5xl">
          Welcome to <span className="qbg-pink-gradient-text">Quantum Beauty Group</span>
        </span>
      </h1>
      <p className="qbg-rise mt-4 max-w-lg text-center text-muted-foreground [--rise-delay:120ms]">
        Once your email is confirmed, you can sign in to BlendIQ and this website with the same account.
      </p>
      <Button asChild className="mt-6 rounded-full">
        <Link href="/account">Continue to account</Link>
      </Button>
    </main>
  );
}
