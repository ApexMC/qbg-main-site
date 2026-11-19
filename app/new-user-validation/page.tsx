import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Account Confirmed",
  description: "Quantum Beauty Group account confirmation.",
  path: "/new-user-validation",
  noIndex: true,
});

export default function NewUserValidationPage() {
  return (
    <main className="relative isolate flex min-h-[60vh] flex-col items-center justify-center overflow-hidden px-5 py-20">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[36rem] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/12 blur-3xl" />
      <h1 className="qbg-rise text-center font-bold">
        <span className="qbg-pink-gradient-text block text-6xl font-black tracking-[-0.05em] sm:text-7xl">
            YOU&apos;RE IN!
        </span>
        <span className="mt-4 block text-2xl tracking-tight">Welcome to Quantum Beauty Group!</span>
      </h1>
      <p className="qbg-rise mt-4 max-w-lg text-center text-muted-foreground [--rise-delay:120ms]">
        Your account has been successfully created.<br/>This account is used to login to both BlendIQ and the website.
      </p>
    </main>
  );
}
