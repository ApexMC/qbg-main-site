import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="qbg-section qbg-container min-h-[60vh] text-center">
      <p className="qbg-eyebrow">404</p>
      <h1 className="mt-4 text-4xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-4 text-muted-foreground">Check the address or start again from the home page.</p>
      <Button asChild className="mt-6 rounded-full">
        <Link href="/">Back to home</Link>
      </Button>
    </main>
  );
}
