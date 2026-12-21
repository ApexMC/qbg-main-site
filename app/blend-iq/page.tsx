import { PRO_MONTHLY_PRICE } from "@/lib/plan";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Smartphone } from "lucide-react";
import AppointmentTexts from "@/components/blendiq/appointment-texts";
import FeatureShowcaseCard from "@/components/blendiq/feature_showcase";
import ClientSmsConfiguration from "@/components/blendiq/sms_configuration";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "BlendIQ Salon Business Software",
  description:
    "Simplify booking, client notes, formulas, finances, inventory, and reminders with salon software designed for independent beauty professionals.",
  path: "/blend-iq",
});
const platforms = [["apple_logo.png", "Apple"], ["android_logo.png", "Android"], ["windows_logo.png", "Windows"], ["chrome_logo.png", "Web"], ["macOS_logo.png", "macOS"]] as const;

export default function BlendIqPage() {
  return (
    <main>
      <section className="qbg-section relative isolate overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[34rem] w-[60rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl" />
        <div aria-hidden="true" className="qbg-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div className="flex flex-col lg:flex-row items-center justify-center">
          <div className="flex flex-col items-center text-center">
            <Badge variant="outline" className="qbg-rise backdrop-blur">
              <span className="mr-2 size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Now accepting beta applications
            </Badge>
            <p className="qbg-gradient-text qbg-rise mt-6 text-6xl font-black tracking-[-0.07em] [--rise-delay:80ms] sm:text-8xl">
              BlendIQ
            </p>
            <h1 className="qbg-rise mx-auto mt-6 max-w-4xl text-balance px-5 text-4xl font-bold tracking-tight [--rise-delay:160ms] sm:text-6xl">
              The business side of beauty, finally simplified
            </h1>
            <p className="qbg-rise mx-auto mt-6 max-w-2xl px-6 text-lg leading-8 text-muted-foreground [--rise-delay:240ms]">
              Built for solo and commission beauty professionals who want capable tools without the clutter, surprise fees, or desk-job learning curve.
            </p>
            <div className="qbg-rise mt-9 flex flex-wrap justify-center gap-3 px-5 [--rise-delay:320ms]">
              <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/25">
                <Link href="/blend-iq/get-beta-access">
                  Apply for beta access
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <a href="#appointment-texts">Try the text builder</a>
              </Button>
              <Button asChild size="lg" variant="ghost" className="rounded-full">
                <a href="#features">Explore features</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section
        id="features"
        className="qbg-section scroll-mt-24 border-y border-border bg-card/60">
        <div className="qbg-container">
          <div data-reveal className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
              Built for solo & commission beauty professionals
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Move between the parts of your business without moving between a dozen apps.
            </p>
          </div>
          <div data-reveal className="[--reveal-delay:100ms]"><FeatureShowcaseCard /></div>
        </div>
      </section>

      <section className="qbg-section">
        <div className="qbg-container grid items-center gap-12 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-16">
          <div data-reveal>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Smartphone />
            </span>
            <h2 className="mt-5 text-4xl font-bold tracking-tight">
              Client reminders without counting every text.
            </h2>
            <p className="mt-5 text-lg leading-8 text-muted-foreground">
              Keep clients in the loop with configurable appointment messages and unlimited SMS reminders included with Pro.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {["Appointment-created confirmations", "Flexible reminder timing", "Clear client communication"].map((item) =>
                <li key={item} className="flex items-center gap-3">
                  <Check className="size-4 text-primary" />{item}
                </li>
              )}
            </ul>
          </div>
          <div data-reveal className="min-w-0 [--reveal-delay:120ms]"><ClientSmsConfiguration appointmentCreationEnabled remindersEnabled reminderLeadDays={3} /></div>
        </div>
      </section>

      <AppointmentTexts />

      <section className="qbg-section border-t border-border">
        <div className="qbg-container">
          <div data-snow="card" data-reveal className="relative isolate overflow-hidden rounded-[2rem] bg-card px-4 py-12 text-center text-card-foreground shadow-2xl shadow-black/5 ring-1 ring-border sm:px-12 sm:py-20 dark:shadow-black/40">
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-[48rem] max-w-[160%] -translate-x-1/2 -translate-y-1/3 rounded-full bg-primary/25 blur-3xl" />
            <p className="text-sm font-bold uppercase tracking-[0.22em] text-primary">
              BlendIQ Pro
            </p>
            <h2 className="mt-4 text-5xl font-bold tracking-tight sm:text-6xl">
              {PRO_MONTHLY_PRICE} <span className="text-xl font-normal tracking-normal text-muted-foreground">/ month</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
              All core tools, unlimited storage, and unlimited SMS notifications in one straightforward membership.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {platforms.map(([image, label]) =>
                <span key={image} className="flex size-14 items-center justify-center rounded-2xl bg-muted ring-1 ring-border">
                  <Image
                    src={`https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/${image}`}
                    alt={label}
                    width={44}
                    height={44}
                    className="size-8 object-contain invert dark:invert-0"
                  />
                </span>
              )}
            </div>
            <Button asChild size="lg" className="mt-10 rounded-full px-4 text-sm sm:px-6 sm:text-base shadow-lg shadow-primary/30">
              <Link href="/blend-iq/get-beta-access">
                Apply for beta access
                <ArrowRight
                />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
