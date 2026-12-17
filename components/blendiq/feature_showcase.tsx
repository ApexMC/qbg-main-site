"use client";

import { useState } from "react";
import Image from "next/image";
import {
  CalendarCheck,
  ContactRound,
  CalendarDays,
  DollarSign,
  ShelvingUnit,
  Calculator,
  WandSparkles,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

const features = [
  {
    title: "Online Booking",
    icon: CalendarCheck,
    imageSrc:
      "https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/OnlineBooking_Render_Web.png",
    pages: [
      {
        title: "A smoother way for clients to book",
        description:
          "Let clients request appointments online through a clean, simple booking experience customized for your brand down to the link.",
        bullets: ["No client account required to book", "Simple Service Selection", "SMS Confirmations"],
      },
      {
        title: "Built for busy stylists",
        description: "Keep booking organized without needing to go back and forth through messages all day.",
        bullets: [
          "Simple website and service setup",
          "Maintain availability and review requests",
          "Custom booking link",
        ],
      },
    ],
  },
  {
    title: "Client Vault",
    icon: ContactRound,
    imageSrc:
      "https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/ClientVault_Render_Web.png",
    pages: [
      {
        title: "Every client detail in one place",
        description:
          "Store notes, formulas, service history, preferences, and important client information inside one organized vault.",
        bullets: ["Appointment history", "Saved Services", "Photo library"],
      },
      {
        title: "Remember what matters",
        description:
          "Quickly reference past services and personal details so every appointment feels customized.",
        bullets: ["Before / After photos", "Visit history", "Favorite formulas"],
      },
    ],
  },
  {
    title: "Appointment Book",
    icon: CalendarDays,
    imageSrc:
      "https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/AppointmentBook_Render_Web.png",
    pages: [
      {
        title: "Your schedule, simplified",
        description:
          "View and manage appointments in a clean calendar-style layout built for salon professionals.",
        bullets: ["Daily schedule", "Upcoming appointments", "Client-linked bookings"],
      },
    ],
  },
  {
    title: "Finance Tracker",
    icon: DollarSign,
    imageSrc:
      "https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/FinanceTracker_Render_Web.png",
    pages: [
      {
        title: "Know your numbers",
        description:
          "Track income, expenses, and business snapshots without needing a complicated finance system.",
        bullets: ["Revenue tracking", "Expense logs", "Weekly snapshots"],
      },
      {
        title: "See what your business is doing",
        description:
          "Understand where your money is coming from and where it is going so you can make better decisions.",
        bullets: ["Service income", "Product costs", "Simple reporting"],
      },
    ],
  },
  {
    title: "Backbar Butler",
    icon: ShelvingUnit,
    imageSrc:
      "https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/BackbarButler_Render_Web.png",
    pages: [
      {
        title: "Smarter backbar tracking",
        description:
          "Keep an eye on product usage, inventory, and what needs to be restocked before you run out.",
        bullets: ["Product tracking", "Usage awareness", "Restock reminders"],
      },
    ],
  },
  {
    title: "Level Calculator",
    icon: Calculator,
    imageSrc:
      "https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/LevelCalculator_Render_Web.png",
    pages: [
      {
        title: "Color support at your fingertips",
        description:
          "Quickly reference starting levels, target levels, and formulation guidance during the consultation process.",
        bullets: ["Starting level", "Target level", "Lift planning"],
      },
    ],
  },
  {
    title: "Formula Selector",
    icon: WandSparkles,
    imageSrc:
      "https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/blendiq/FormulaSelector_Render_Web.png",
    pages: [
      {
        title: "Choose formulas faster",
        description:
          "Use guided formula support to help organize, save, and reference color formulas with confidence.",
        bullets: ["Formula ideas", "Saved formulas", "Color notes"],
      },
      {
        title: "Built for repeatable results",
        description:
          "Create a cleaner formula workflow so you can reference what worked and build consistency over time.",
        bullets: ["Gloss formulas", "Toner notes", "Client-specific records"],
      },
    ],
  },
];

export default function FeatureShowcaseCard() {
  const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);
  const [activePageIndex, setActivePageIndex] = useState(0);

  const activeFeature = features[activeFeatureIndex];
  const activePage = activeFeature.pages[activePageIndex];
  const ActiveIcon = activeFeature.icon;

  const hasMultiplePages = activeFeature.pages.length > 1;

  const selectFeature = (index: number) => {
    setActiveFeatureIndex(index);
    setActivePageIndex(0);
  };

  const goPreviousPage = () => {
    setActivePageIndex((current) => (current === 0 ? activeFeature.pages.length - 1 : current - 1));
  };

  const goNextPage = () => {
    setActivePageIndex((current) => (current === activeFeature.pages.length - 1 ? 0 : current + 1));
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div data-snow="card" className="overflow-hidden rounded-[2rem] border border-border bg-card text-card-foreground shadow-2xl shadow-black/5 dark:shadow-black/40">
        <div className="border-b border-border bg-muted/50 p-3">
          <div
            className="flex gap-2 overflow-x-auto p-1 sm:flex-wrap sm:justify-center"
            role="group"
            aria-label="BlendIQ features"
          >
            {features.map((feature, index) => {
              const FeatureIcon = feature.icon;
              const isActive = activeFeatureIndex === index;
              return (
                <button
                  key={feature.title}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => selectFeature(index)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <FeatureIcon className="size-4" />
                  {feature.title}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 p-3 sm:p-6 md:grid-cols-[0.6fr_1fr] md:p-8">
          <div className="flex justify-center">
            <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[1.8rem] bg-muted">
              <div
                aria-hidden="true"
                className="absolute inset-x-8 bottom-0 h-1/2 rounded-full bg-primary/15 blur-3xl"
              />
              <Image
                key={activeFeature.imageSrc}
                src={activeFeature.imageSrc}
                alt={`${activeFeature.title} app screen`}
                width={420}
                height={840}
                sizes="(min-width:768px) 280px, 45vw"
                className="relative h-auto w-[50%] animate-in fade-in zoom-in-95 duration-500 md:w-[80%]"
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col rounded-[1.5rem] border border-border bg-muted/40 p-3 sm:p-5">
            <div className="mb-4 flex items-center gap-3 justify-center">
              <div className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
                <ActiveIcon className="size-5" />
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
                  {activeFeature.title}
                </p>
                <p className="text-sm text-muted-foreground">
                  Page {activePageIndex + 1} of {activeFeature.pages.length}
                </p>
              </div>
            </div>

            <div
              key={`${activeFeatureIndex}-${activePageIndex}`}
              className="min-h-65 rounded-[1.25rem] bg-background p-3 sm:p-6 text-foreground shadow-sm ring-1 ring-border animate-in fade-in slide-in-from-bottom-2 duration-300"
              aria-live="polite"
            >
              <h3 className="text-2xl font-bold tracking-tight">{activePage.title}</h3>

              <p className="mt-4 text-sm leading-7 text-muted-foreground">{activePage.description}</p>

              <div className="mt-6 grid gap-3">
                {activePage.bullets.map((bullet) => (
                  <div
                    key={bullet}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-muted/50 px-4 py-3 text-sm font-medium"
                  >
                    <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {bullet}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex">
                {hasMultiplePages &&
                  activeFeature.pages.map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setActivePageIndex(index)}
                      className={`grid size-8 place-items-center rounded-full after:h-2.5 after:rounded-full after:transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${activePageIndex === index ? "after:w-6 after:bg-primary" : "after:w-2.5 after:bg-foreground/45 hover:after:bg-foreground/65"}`}
                      aria-label={`Go to ${activeFeature.title} page ${index + 1}`}
                      aria-current={activePageIndex === index ? "true" : undefined}
                    />
                  ))}
              </div>

              {hasMultiplePages && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={goPreviousPage}
                    className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    aria-label="Previous page"
                  >
                    <ArrowLeft className="size-4" />
                  </button>

                  <button
                    type="button"
                    onClick={goNextPage}
                    className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    aria-label="Next page"
                  >
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
