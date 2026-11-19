import Image from "next/image";
import appointmentTextsImage from "@/public/blendiq/appointment-texts.png";
import AppointmentTextEditor from "./appointment-text-editor";
import { variableChipClass } from "./appointment-text-variables";

export default function AppointmentTexts() {
  return (
    <section id="appointment-texts" aria-labelledby="appointment-texts-title" className="scroll-mt-18 border-t border-border bg-card/60 py-14 sm:py-16 lg:py-18">
      <div className="qbg-container">
        <div data-reveal className="mx-auto max-w-4xl text-center">
          <h2 id="appointment-texts-title" className="text-4xl font-bold leading-[1.12] tracking-tight text-balance sm:text-5xl xl:text-[3.2rem]">
            Give your messages a{" "}
            <span className={`${variableChipClass} bg-pink-100 text-[0.80em] text-pink-800 dark:bg-pink-500/15 dark:text-pink-300`}>
              Personal Touch
            </span>
            .
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-pretty text-muted-foreground">
            Write booking confirmations, reminders, and change notices in your own voice. BlendIQ fills in names, dates, and times when each text goes out.
          </p>
        </div>

        <div data-reveal className="mt-10 grid grid-cols-1 items-center [--reveal-delay:120ms] gap-8 lg:mt-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-x-14 xl:gap-x-18">
          <div className="min-w-0">
            <AppointmentTextEditor />
          </div>

          <Image
            src={appointmentTextsImage}
            alt="BlendIQ’s appointment text editor on a phone, with pink variables and a green SMS preview."
            sizes="(min-width: 544px) 544px, 100vw"
            className="h-auto w-[calc(100%+2.5rem)] max-w-[34rem] justify-self-center sm:w-full lg:order-first lg:w-[calc(100%+4rem)]"
          />
        </div>
      </div>
    </section>
  );
}
