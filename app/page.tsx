import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { focusAreas } from "@/components/marketing/focus-areas";
import BookAClassSelector from "@/components/home/BookAClass";
import VideoBanner from "@/components/home/VideoHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Beauty Education & Salon Tools",
  description:
    "Practical beauty education, professional development, and salon technology for beauty professionals, educators, schools, and apprentices.",
  path: "/",
});

export default function Home() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="qbg-glow pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="qbg-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div className="qbg-container grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
          <div className="max-w-4xl">
            <p className="qbg-rise inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-semibold text-muted-foreground shadow-xs backdrop-blur">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Education in motion
            </p>
            <h1 className="qbg-rise mt-6 text-balance text-[clamp(2.5rem,9vw,4rem)] font-bold leading-[1.03] tracking-[-0.045em] [--rise-delay:80ms] lg:text-[clamp(3.25rem,5vw,4.25rem)]">
              Beauty education and software that move{" "}
              <span className="qbg-pink-gradient-text">with you.</span>
            </h1>
            <p className="qbg-rise mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground [--rise-delay:160ms] sm:text-xl">
              Learn from licensed instructors, build a class for your team, or explore BlendIQ for your salon.
            </p>
            <div className="qbg-rise mt-8 flex flex-wrap items-center gap-3 [--rise-delay:240ms] [&_a]:max-sm:w-full lg:max-xl:[&_a]:px-4 lg:max-xl:[&_a]:text-sm">
              <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/25">
                <a href="#book-a-class">
                  Book a class
                  <ArrowRight />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/blend-iq">Explore BlendIQ</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/salon">See our salon</Link>
              </Button>
            </div>
            <div className="qbg-rise mt-9 grid max-w-xl grid-cols-3 gap-5 border-t border-border pt-6 [--rise-delay:320ms]">
              <div>
                <p className="text-2xl font-bold text-primary">15+</p>
                <p className="mt-1 text-xs text-muted-foreground">Years of experience</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-primary">4</p>
                <p className="mt-1 text-xs text-muted-foreground">Focus areas</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-primary">2</p>
                <p className="mt-1 text-xs text-muted-foreground">Class formats</p>
              </div>
            </div>
          </div>
          <VideoBanner />
        </div>
      </section>

      <section id="who-we-are" className="qbg-section scroll-mt-24 border-t border-border">
        <div className="qbg-container grid gap-12 lg:grid-cols-[.7fr_1.3fr]">
          <div data-reveal>
            <p className="qbg-eyebrow">Who we are</p>
            <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
              We do the studying. You keep your passion.
            </h2>
          </div>
          <div
            data-reveal
            className="space-y-5 text-lg leading-8 text-muted-foreground [--reveal-delay:120ms]"
          >
            <p>
              Quantum Beauty Group is a team of licensed instructors who believe education should evolve as
              quickly as the beauty industry does.
            </p>
            <p>
              We turn research, experience, and real salon challenges into learning that fits your life—in
              person, virtually, and through BlendIQ.
            </p>
            <Button asChild variant="outline" className="mt-3">
              <Link href="/about">
                Meet the team
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="focus-points" className="qbg-section scroll-mt-24 border-y border-border bg-card/55">
        <div className="qbg-container">
          <div data-reveal className="mx-auto max-w-2xl text-center">
            <p className="qbg-eyebrow">What we teach</p>
            <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
              Grow the craft and the career.
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Choose a focus area and shape a class around the skills your team needs next.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Object.values(focusAreas).map((area, index) => {
              return (
                <Link
                  key={area.href}
                  href={area.href}
                  data-reveal
                  style={{ "--reveal-delay": `${index * 90}ms` } as React.CSSProperties}
                  className="group min-w-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Card className="h-full gap-3 rounded-2xl py-0 shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-primary/10 group-hover:ring-primary/30 sm:gap-4">
                    <div className="relative h-36 overflow-hidden sm:h-44">
                      <Image
                        src={area.image}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                        className="object-contain transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <CardHeader className="px-5">
                      <CardTitle as="h3" className="text-xl font-bold">
                        {area.title}
                      </CardTitle>
                      <CardDescription className="leading-5 sm:leading-6">{area.summary}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col px-5 pb-5">
                      <ul className="hidden flex-1 space-y-2 text-sm text-muted-foreground sm:block">
                        {area.topics.map((topic) => (
                          <li key={topic} className="flex items-start gap-1.5 sm:items-center sm:gap-2">
                            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary sm:mt-0" />
                            {topic}
                          </li>
                        ))}
                      </ul>
                      <p className="flex items-center gap-1 text-sm font-semibold text-primary sm:mt-5">
                        Explore classes{" "}
                        <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-1" />
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section id="blend-iq" className="qbg-section relative isolate scroll-mt-24 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-10%] top-1/2 -z-10 size-[42rem] -translate-y-1/2 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="qbg-container mx-auto grid items-center gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
          <div data-reveal>
            <Badge variant="outline">Pre-release</Badge>
            <p className="qbg-gradient-text mt-5 w-fit text-5xl font-black tracking-[-0.06em] sm:text-6xl">
              BlendIQ
            </p>
            <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
              Salon software without the clutter.
            </h2>
            <p className="mt-5 text-lg leading-8 text-muted-foreground">
              Booking, client notes, formulas, finances, inventory, and reminders—designed around the way
              independent beauty professionals actually work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="rounded-full">
                <Link href="/blend-iq">
                  See what’s inside <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full">
                <Link href="/blend-iq/get-beta-access">Apply for beta access</Link>
              </Button>
            </div>
          </div>
          <Image
            data-reveal
            src="https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/blendiq_hero.png"
            alt="BlendIQ dashboard on a phone"
            width={2160}
            height={2160}
            sizes="(min-width: 1280px) 40rem, (min-width: 1024px) 50vw, (min-width: 768px) 42rem, 100vw"
            className="mx-auto -my-6 h-auto w-full max-w-2xl [--reveal-delay:150ms] lg:my-0"
          />
        </div>
      </section>

      <section id="book-a-class" className="qbg-section scroll-mt-24 border-t border-border bg-card/60">
        <div className="qbg-container">
          <div data-reveal className="mx-auto max-w-2xl text-center">
            <p className="qbg-eyebrow">Let’s learn together</p>
            <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">Book a class</h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Tell us what your team needs. We’ll help shape the right virtual or in-person experience.
            </p>
            <Button asChild variant="link" className="mt-2">
              <Link href="/class-pricing-guide">
                View pricing overview <ArrowRight />
              </Link>
            </Button>
          </div>
          <div data-reveal className="[--reveal-delay:100ms]">
            <BookAClassSelector />
          </div>
        </div>
      </section>
    </main>
  );
}
