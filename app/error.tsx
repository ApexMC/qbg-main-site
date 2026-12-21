"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <main className="qbg-container qbg-section min-h-[60vh] text-center">
      <h1 className="text-3xl font-bold">We couldn’t load this page</h1>
      <p role="alert" className="mt-4 text-muted-foreground">
        Try again or contact us if the problem continues.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={retry}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/contact">Contact us</Link>
        </Button>
      </div>
    </main>
  );
}
