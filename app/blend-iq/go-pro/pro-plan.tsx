import type { ReactNode } from "react";
import Image from "next/image";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PRO_MONTHLY_PRICE } from "@/lib/plan";

const features = [
  "Client vault",
  "Appointment book",
  "Finance tracker",
  "Backbar Butler",
  "Online booking",
  "Level calculator",
  "Formula selector",
  "Unlimited storage",
  "Unlimited SMS notifications",
];

/** What BlendIQ Pro includes, above the action that fits this visitor. */
export function ProPlan({ children }: { children: ReactNode }) {
  return (
    <main className="qbg-container qbg-section min-h-[75vh]">
      <Card className="mx-auto max-w-2xl border-primary/20 shadow-2xl shadow-primary/10">
        <CardHeader className="justify-items-center text-center">
          <Image
            src="https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/logos/logo.png"
            alt="BlendIQ"
            width={84}
            height={84}
            className="mb-3 size-20 rounded-2xl object-contain"
          />
          <Badge>Monthly subscription</Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">BlendIQ Pro</h1>
          <p className="mt-3 text-3xl font-bold tabular-nums">
            {PRO_MONTHLY_PRICE} <span className="text-base font-normal text-muted-foreground">/ month</span>
          </p>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-3 rounded-xl bg-muted p-3 text-sm">
                <Check className="size-4 text-primary" />
                {feature}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            {children}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
