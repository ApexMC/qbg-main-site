import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, GraduationCap, Scissors, Sparkles } from "lucide-react";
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

const focusAreas = [
  { href: "/beauty-schools",
    title: "Beauty Schools",
    description: "Build the systems behind a healthier beauty business.",
    image: "beauty_school_icon2.png",
    icon: BriefcaseBusiness,
    topics: ["Curriculum Support", "Professional Development", "Career Readiness", "Hands-On Workshops"]
  },
  { href: "/apprenticeships",
    title: "Beauty Apprenticeships",
    description: "Turn expertise into education people remember.",
    image: "beauty_apprenticeship_icon1.png",
    icon: GraduationCap,
    topics: ["Stylist Resources", "State Board Prep", "Professional Development", "Hands-On Training"]
  },
  { href: "/licensed-professionals",
    title: "Licensed Professionals",
    description: "Create consistent, confident results behind the chair.",
    image: "licensed_professional_icon1.png",
    icon: Scissors,
    topics: ["Cosmetologists", "Estheticians", "Business Building", "Hands-On Training"]
  },
  { href: "/educators",
    title: "Educators",
    description: "Elevate the full client experience—from skin to lashes.",
    image: "educator_icon.png",
    icon: Sparkles,
    topics: ["Educator Empowerment", "Facilitation", "Methodology", "Industry Focused Workshops"]
  },
];

export default function Home() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="qbg-glow pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="qbg-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div className="qbg-container grid min-h-[calc(88svh-4.5rem)] grid-cols-1 items-center gap-12 py-16 lg:py-24">
        <div className="max-w-4xl">
          <p className="qbg-rise inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-semibold text-muted-foreground shadow-xs backdrop-blur">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Education in motion
          </p>
          <h1 className="qbg-rise mt-6 text-balance text-5xl font-bold leading-[0.98] tracking-[-0.045em] [--rise-delay:80ms] sm:text-6xl lg:text-7xl">
            Beauty education and software that moves <span className="qbg-pink-gradient-text">with you.</span>
          </h1>
          <p className="qbg-rise mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground [--rise-delay:160ms] sm:text-xl">
            The Quantum Beauty Group is where beauty education meets innovation.
            We create smarter, more engaging learning experiences and software that help beauty professionals, educators, schools, and apprentices thrive.
          </p>
          <div className="qbg-rise mt-9 flex flex-col gap-3 [--rise-delay:240ms] sm:flex-row">
            <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/25">
              <a href="#focus-points">Book a class
                <ArrowRight />
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full">
              <Link href="/blend-iq">
                Explore BlendIQ
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full">
              <Link href="/salon">
                See our salon
              </Link>
            </Button>
          </div>
          <div className="qbg-rise mt-12 grid max-w-xl grid-cols-3 gap-5 border-t border-border pt-6 [--rise-delay:320ms]">
            <div>
              <p className="text-2xl font-bold text-primary">15+</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Years of experience
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-primary">4</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Education focus areas
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-primary">2</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Ways to learn
              </p>
            </div>
          </div>
        </div>
        </div>
      </section>

      <section className="pb-8"><div data-reveal><VideoBanner /></div></section>

      <section id="who-we-are" className="qbg-section scroll-mt-24">
        <div className="qbg-container grid gap-12 lg:grid-cols-[.7fr_1.3fr]">
          <div data-reveal>
            <p className="qbg-eyebrow">
              Who we are
            </p>
            <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
              We do the studying. You keep your passion.
            </h2>
          </div>
          <div data-reveal className="space-y-5 text-lg leading-8 text-muted-foreground [--reveal-delay:120ms]">
            <p>
              Quantum Beauty Group is a team of licensed instructors who believe education should evolve as quickly as the beauty industry does.
            </p>
            <p>
              We turn research, experience, and real salon challenges into learning that fits your life—in person, virtually, and through BlendIQ.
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

      <section id="focus-points" className="qbg-section scroll-mt-8 md:scroll-mt-0 border-y border-border bg-card/55">
        <div className="qbg-container">
          <div data-reveal className="mx-auto max-w-2xl text-center"><p className="qbg-eyebrow">What we teach</p><h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">Grow the craft and the career.</h2><p className="mt-5 text-lg text-muted-foreground">Choose a focus area and shape a class around the skills your team needs next.</p></div>
          <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {focusAreas.map((area, index) => {
              const Icon = area.icon;
              return (
                <Link key={area.href} href={area.href} data-reveal style={{ "--reveal-delay": `${index * 90}ms` } as React.CSSProperties} className="group min-w-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Card className="h-full gap-3 rounded-2xl py-0 shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-primary/10 group-hover:ring-primary/30 sm:gap-4">
                    <div className="relative aspect-4/3 overflow-hidden">
                      <Image 
                        src={`https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/focus-points/${area.image}`}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 25vw, 50vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <CardHeader className="px-3 sm:px-4">
                      <span className="mb-2 flex size-8 items-center justify-center rounded-xl bg-secondary text-primary sm:mb-3 sm:size-10">
                        <Icon className="size-4 sm:size-5" />
                      </span>
                      <CardTitle className="break-words text-base sm:text-xl">
                        {area.title}
                      </CardTitle>
                      <CardDescription className="leading-5 sm:leading-6">
                        {area.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-3 pb-4 sm:px-4 sm:pb-5">
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        {area.topics.map((topic) => (
                          <li key={topic} className="flex items-start gap-1.5 sm:items-center sm:gap-2">
                            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary sm:mt-0" />
                            {topic}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-4 flex items-center gap-1 text-sm font-semibold text-primary sm:mt-5">
                        Explore classes <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-1" />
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
        <div aria-hidden="true" className="pointer-events-none absolute right-[-10%] top-1/2 -z-10 size-[42rem] -translate-y-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="qbg-container mx-auto grid items-center gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
          <div data-reveal>
            <Badge variant="outline">
              Pre-release
            </Badge>
            <p className="qbg-gradient-text mt-5 w-fit text-5xl font-black tracking-[-0.06em] sm:text-6xl">
              BLEND IQ
            </p>
            <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
              Salon software without the clutter.
            </h2>
            <p className="mt-5 text-lg leading-8 text-muted-foreground">
              Booking, client notes, formulas, finances, inventory, and reminders—designed around the way independent beauty professionals actually work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="rounded-full">
                <Link href="/blend-iq">
                  See what’s inside <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full">
                <Link href="/blend-iq/get-beta-access">
                  Apply for beta access
                </Link>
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
            <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
              Book a class
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Tell us what your team needs. We’ll help shape the right virtual or in-person experience.
            </p>
            <Button asChild variant="link" className="mt-2">
              <Link href="/class-pricing-guide">
                View pricing overview <ArrowRight />
              </Link>
            </Button>
          </div>
          <div data-reveal className="[--reveal-delay:100ms]"><BookAClassSelector /></div>
        </div>
      </section>
    </main>
  );
}
