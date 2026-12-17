import Image from "next/image";
import Link from "next/link";
import { Instagram, MapPin, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Salon in Evansville, IN — Coming Soon",
  description:
    "Quantum Beauty Group's brick-and-mortar salon is coming soon to 1730 N Burkhardt Rd. Suite A, Evansville, IN 47715. Follow along for opening updates.",
  path: "/salon",
});

const mapsQuery = encodeURIComponent(
  "1730 N Burkhardt Rd. Suite A, Evansville, IN 47715",
);
const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
const mapsEmbedUrl = `https://www.google.com/maps?q=${mapsQuery}&z=15&output=embed`;

export default function SalonPage() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="qbg-glow pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="qbg-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div className="qbg-container grid grid-cols-1 items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-24">
          <div>
            <p className="qbg-rise inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">
              <Scissors aria-hidden="true" className="size-4" />
              Coming soon to Evansville
            </p>
            <p className="qbg-rise mt-7 text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground [--rise-delay:80ms]">
              Quantum Beauty Group Salon
            </p>
            <h1 className="qbg-rise mt-4 text-balance text-5xl font-bold leading-[1.05] tracking-[-0.045em] [--rise-delay:160ms] sm:text-6xl lg:text-7xl">
              A new home <br className="hidden sm:block" />
              <span className="qbg-pink-gradient-text">for beauty.</span>
            </h1>
            <p className="qbg-rise mt-6 max-w-xl text-pretty text-lg leading-8 text-muted-foreground [--rise-delay:240ms]">
              We’re bringing Quantum Beauty Group to a space of our own.
              Our brick-and-mortar salon is in the works in Evansville, Indiana,
              and we can’t wait to welcome you through our doors.
            </p>
            <div className="qbg-rise mt-8 flex flex-col gap-3 [--rise-delay:320ms] sm:flex-row">
              <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/20">
                <a href="https://www.instagram.com/quantumbeautygroup" target="_blank" rel="noreferrer">
                  <Instagram aria-hidden="true" /> Follow our opening
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/contact">Get in touch</Link>
              </Button>
            </div>
          </div>

          <div data-snow="card" className="qbg-rise relative overflow-hidden rounded-3xl border border-border bg-card/85 p-5 shadow-xl shadow-primary/5 backdrop-blur [--rise-delay:240ms] sm:p-10">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-linear-to-r from-primary via-pink-400 to-primary" />
            <div className="flex items-center gap-4 border-b border-border pb-7">
              <Image src="/icon1.png" alt="" width={64} height={64} className="size-14 object-contain dark:hidden" />
              <Image src="/QBG_Logo_White.png" alt="" width={64} height={64} className="hidden size-14 object-contain dark:block" />
              <div>
                <p className="text-lg font-bold tracking-tight">Quantum Beauty Group</p>
                <p className="mt-1 text-sm text-muted-foreground">Our future salon</p>
              </div>
            </div>
            <div className="pt-7">
              <div className="flex items-center gap-2 text-primary">
                <MapPin aria-hidden="true" className="size-5 shrink-0" />
                <h2 className="text-sm font-bold uppercase tracking-[0.18em]">Our new location</h2>
              </div>
              <address className="mt-5 text-2xl font-semibold not-italic leading-relaxed tracking-tight sm:text-3xl">
                1730 N Burkhardt Rd.<br />
                Suite A<br />
                <span className="text-lg font-medium text-muted-foreground sm:text-xl">Evansville, IN 47715</span>
              </address>
              <iframe
                title="Quantum Beauty Group salon location in Evansville, Indiana"
                src={mapsEmbedUrl}
                width="600"
                height="256"
                className="mt-6 block h-64 w-full rounded-2xl border border-border bg-muted"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
              <Button asChild size="lg" variant="outline" className="mt-4 w-full rounded-full px-2 text-sm sm:text-base">
                <a href={mapsUrl} target="_blank" rel="noreferrer">
                  <MapPin aria-hidden="true" /> View on Google Maps
                </a>
              </Button>
              <p className="mt-4 text-center text-sm leading-6 text-muted-foreground">
                We’re getting the space ready. The salon is not open yet.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card/50 py-14 sm:py-16" aria-labelledby="opening-updates-heading">
        <div className="qbg-container">
          <div className="mx-auto max-w-2xl text-center" data-reveal>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">Getting ready to welcome you</p>
            <h2 id="opening-updates-heading" className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
              Good things are taking shape.
            </h2>
            <p className="mt-5 text-lg leading-8 text-muted-foreground">
              We’re working toward opening day. Our opening date, salon services,
              and booking details will be shared here as we get closer.
              Follow us on Instagram for updates along the way.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
