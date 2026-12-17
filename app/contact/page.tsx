import ContactForm from "@/components/team/contact_form";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Contact",
  description:
    "Contact Quantum Beauty Group about beauty education classes, curriculum support, BlendIQ, or partnership opportunities.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <main className="qbg-section min-h-[70vh]">
      <section className="mx-auto max-w-3xl px-5 sm:px-8">
        <div className="text-center">
          <p className="qbg-eyebrow qbg-rise">Start a conversation</p>
          <h1 className="qbg-rise mt-4 text-5xl font-bold tracking-tight [--rise-delay:80ms]">Contact us</h1>
          <p className="qbg-rise mx-auto mt-5 max-w-xl text-lg leading-8 text-muted-foreground [--rise-delay:160ms]">
            Questions about a class, BlendIQ, or a collaboration? Tell us what you’re thinking and we’ll get
            back to you soon.
          </p>
        </div>
        <div className="qbg-rise [--rise-delay:240ms]">
          <ContactForm />
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Prefer email?{" "}
          <a
            className="wrap-anywhere font-medium text-primary underline underline-offset-4"
            href="mailto:support@quantumbeautygroup.com"
          >
            support@quantumbeautygroup.com
          </a>
        </p>
      </section>
    </main>
  );
}
