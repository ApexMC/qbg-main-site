import Link from "next/link";
import { ArrowRight, Car, Check, Plane } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Beauty Class Pricing Guide",
  description:
    "Compare virtual and private in-person beauty education rates, materials, and travel pricing for schools, salons, teams, and professionals.",
  path: "/class-pricing-guide",
});

const virtualClasses = [
  {
    title: "Virtual Class",
    price: "$50/Hr",
    description: "A live virtual class designed to educate, inspire, and introduce modern techniques in a lower-commitment virtual format.",
    details: [
      "Unlimited seats for your whole team",
      "Great for students, apprentices, and licensed professionals",
      "Certificates of completion awarded to all attendees",
      "Typically 1–3 hours",
    ],
  },
];

const privateTrainings = [
  {
    title: "In-Person Class",
    price: "+ $100/Hr",
    description: "A private, customizable in-salon education for schools, salons, or apprentices wanting a hands-in focused workshop.",
    details: [
      "Great for students, apprentices, and licensed professionals",
      "Learner-centered education tailored to your team’s needs",
      "Certificates of completion awarded to all attendees",
      "Scenario sessions and model calls can be requested for two day classes",
      "Typically 4–6 hours — Minimum of 4 hours.",
    ],
},
];

const faqs = [
  {
    question: "Is travel included in the class price?",
    answer: "Local travel is included at no cost within 30 miles of Evansville, IN. Additional travel, overnight stays, and fly-in bookings are quoted separately.",
  },
  {
    question: "How are fly-in trainings priced?",
    answer: "Fly-in trainings are priced as instruction fee plus airfare and lodging costs.",
  },
  {
    question: "Do you offer custom quotes for schools and salon teams?",
    answer: "Yes. Private bookings can be customized based on class content, length, audience size, materials, travel requirements, and more.",
  },
  {
    question: "Are materials included?",
    answer: "All classes include digital materials by default. Physical kits, mannequins, and specialty materials for in-person classes are typically priced separately unless otherwise noted.",
  },
];


function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div data-reveal className="mx-auto mb-12 max-w-3xl text-center">
      {eyebrow ? <p className="qbg-eyebrow mb-3">{eyebrow}</p> : null}
      <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-4 text-base text-muted-foreground md:text-lg">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function PriceCard({
  title,
  price,
  description,
  details,
  index,
}: {
  title: string;
  price: string;
  description: string;
  details?: string[];
  index: number;
}) {
  const isVirtual = title === "Virtual Class";

  return (
    <div
      data-reveal
      style={{ "--reveal-delay": `${index * 100}ms` } as React.CSSProperties}
      className="flex h-full flex-col rounded-3xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-xl hover:shadow-primary/5 sm:p-8"
    >
      <div className="flex flex-row items-start justify-between gap-4">
        <div className="flex flex-col items-start gap-2 lg:flex-row lg:items-center">
          <h3 className="text-2xl font-bold">
            {title}
          </h3>
          {isVirtual ? (
            <Badge className="border-transparent bg-blue-600 uppercase text-white">Zoom</Badge>
          ) : (
            <Badge className="uppercase">Consultation Required</Badge>
          )}
        </div>

        <div className="shrink-0 rounded-2xl border border-primary/15 bg-primary/8 px-4 py-3 text-right">
          {!isVirtual && (
            <p className="text-xs uppercase text-muted-foreground">
              Travel & Materials
            </p>
          )}
          <p className="text-xl font-bold text-primary md:text-2xl">
            {price}
          </p>
        </div>
      </div>
      <p className="mt-4 leading-relaxed text-muted-foreground">
        {description}
      </p>

      {details?.length ? (
        <ul className="mt-6 space-y-3 border-t border-border pt-6 text-sm">
          {details.map((detail) => (
            <li key={detail} className="flex items-start gap-3">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function PricingPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <main className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c"),
        }}
      />
      <section className="relative isolate overflow-hidden border-b border-border">
        <div aria-hidden="true" className="qbg-glow pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="qbg-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div className="qbg-container py-20 md:py-28">
          <div className="max-w-3xl">
            <p className="qbg-eyebrow qbg-rise">
              Education Pricing
            </p>
            <h1 className="qbg-rise mt-4 text-4xl font-bold tracking-[-0.04em] [--rise-delay:80ms] md:text-6xl">
              Professional beauty education,
              <span className="qbg-pink-gradient-text block pb-1">priced with clarity.</span>
            </h1>
            <p className="qbg-rise mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground [--rise-delay:160ms] md:text-lg">
              Explore virtual class pricing, private in-person class rates, and
              travel guidance for local, regional, and fly-in education
              experiences.
            </p>

            <div className="qbg-rise mt-8 flex flex-col gap-3 [--rise-delay:240ms] sm:flex-row">
              <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/25">
                <Link href="/#book-a-class">Request a Class <ArrowRight /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/#focus-points">View Classes</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="qbg-section">
        <div className="qbg-container">
          <SectionHeading
            eyebrow="Class Models"
            title="Pricing Overview"
            description="Built for teams and individuals alike looking for accessible, high-impact education."
          />
          <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
            {[...virtualClasses, ...privateTrainings].map((item, index) => (
              <PriceCard
                key={item.title}
                title={item.title}
                price={item.price}
                description={item.description}
                details={item.details}
                index={index}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="qbg-section border-y border-border bg-card/60">
        <div className="qbg-container">
          <SectionHeading
            eyebrow="Travel"
            title="Travel + Fly-In Pricing"
          />

          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div data-reveal className="rounded-3xl border border-border bg-card p-8 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary"><Car className="size-5" /></span>
                <h3 className="text-2xl font-bold">Travel Structure</h3>
              </div>
              <div className="mt-6 space-y-5 text-muted-foreground">
                <div>
                  <p className="font-semibold text-foreground">
                      Local travel
                  </p>
                  <p className="mt-1">
                      Travel within 30 miles of Evansville, IN is included for all class bookings.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-foreground">
                      Regional travel
                  </p>
                  <p className="mt-1">
                      Our on-site rate for locations further than our local travel limit is $0.70/mile. All details including route information will be outlined on your pre-confirmation invoice.
                  </p>
                </div>
                <div>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                      <p className="font-semibold text-foreground">
                          Fly-in bookings
                      </p>
                      <p className="text-sm">
                          (exceeds 6 hours of drive time)
                      </p>
                  </div>
                  <p className="mt-1">
                      Fly-in classes are priced dependent on airfare. All details will be outlined on your pre-confirmation invoice.
                  </p>
                </div>
              </div>
            </div>

            <div data-reveal className="rounded-3xl border border-primary/20 bg-primary/6 p-8 [--reveal-delay:100ms]">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Plane className="size-5" /></span>
                <p className="qbg-eyebrow">
                    Travel & Material Policy
                </p>
              </div>
              <ul className="mt-6 space-y-4 text-sm">
                {[
                  "Overnight stays quoted separately",
                  "Regional and fly-in bookings require custom quote",
                  "Materials and kits priced per attendee",
                  "Mannequins are provided and may be kept for an additional fee",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="qbg-section">
        <div className="qbg-container max-w-6xl">
          <SectionHeading
            eyebrow="FAQ"
            title="Common Questions"
            description="Clarifying answers to our most commonly asked questions."
          />

          <div className="grid gap-6 md:grid-cols-2">
            {faqs.map((faq, index) => (
              <div
                key={faq.question}
                data-reveal
                style={{ "--reveal-delay": `${(index % 2) * 100}ms` } as React.CSSProperties}
                className="rounded-3xl border border-border bg-card p-8 shadow-sm"
              >
                <h3 className="text-lg font-bold">{faq.question}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-24">
        <div className="qbg-container max-w-6xl">
          <div data-reveal className="qbg-dark-surface relative isolate overflow-hidden rounded-[2rem] px-6 py-16 shadow-2xl ring-1 ring-border sm:px-12 sm:py-20">
            <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 -z-10 size-96 rounded-full bg-primary/25 blur-3xl" />
            <div className="max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-[0.24em] text-primary">
                Ready to Book?
              </p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight md:text-5xl">
                Let’s build the right class experience for your team.
              </h2>
              <p className="mt-5 leading-relaxed text-muted-foreground">
                Reach out for public event details, private training inquiries,
                travel quotes, or custom school and salon education packages.
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/30">
                <Link href="/#book-a-class">Book A Class <ArrowRight /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white dark:border-white/20 dark:bg-white/5 dark:hover:bg-white/10">
                <Link href="/contact">Contact Us</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
