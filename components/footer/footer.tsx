import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Instagram, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";

const explore = [
  ["About", "/about"],
  ["Salon", "/salon"],
  ["BlendIQ", "/blend-iq"],
  ["Services", "/services"],
  ["Class pricing", "/class-pricing-guide"],
  ["Contact", "/contact"],
] as const;
const linkClass = "transition-colors hover:text-foreground";

export default function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-border bg-card/60">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/50 to-transparent"
      />
      <div className="qbg-container grid gap-10 py-14 md:grid-cols-[1.6fr_1fr_1fr] lg:py-16">
        <div className="max-w-md">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Image
              src="/icon1.png"
              alt=""
              width={48}
              height={48}
              className="size-11 object-contain dark:hidden"
            />
            <Image
              src="/QBG_Logo_White.png"
              alt=""
              width={48}
              height={48}
              className="hidden size-11 object-contain dark:block"
            />
            <span className="font-bold">Quantum Beauty Group</span>
          </Link>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Education in motion—practical learning and thoughtful technology for beauty professionals who want
            to work smarter.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Button asChild size="sm" className="h-9 rounded-full px-4">
              <Link href="/#book-a-class">
                Book a class <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" className="rounded-full">
              <a href="mailto:support@quantumbeautygroup.com" aria-label="Email Quantum Beauty Group">
                <Mail />
              </a>
            </Button>
            <Button asChild variant="ghost" size="icon" className="rounded-full">
              <a
                href="https://www.instagram.com/quantumbeautygroup"
                target="_blank"
                rel="noreferrer"
                aria-label="Quantum Beauty Group on Instagram"
              >
                <Instagram />
              </a>
            </Button>
          </div>
        </div>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Explore</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {explore.map(([label, href]) => (
              <li key={href}>
                <Link href={href} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Legal</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li>
              <Link href="/privacy-policy" className={linkClass}>
                Privacy policy
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Quantum Beauty Group. All rights reserved.
      </div>
    </footer>
  );
}
