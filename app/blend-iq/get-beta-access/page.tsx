import { ClipboardCheck } from "lucide-react";
import BetaTestForm from "@/components/team/beta_test";
import { Badge } from "@/components/ui/badge";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Apply for BlendIQ Beta Access",
  description:
    "Apply to beta test BlendIQ salon business software and help shape tools built for independent beauty professionals.",
  path: "/blend-iq/get-beta-access",
});

export default function GetBetaAccessPage() {
    return (
        <main className="relative isolate overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[30rem] w-[56rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl" />
            <div aria-hidden="true" className="qbg-dots pointer-events-none absolute inset-x-0 top-0 -z-10 h-[40rem] opacity-60" />
            <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-5 py-20 sm:px-8 lg:py-28">
                <Badge variant="outline" className="qbg-rise backdrop-blur">
                    <span className="mr-2 size-1.5 rounded-full bg-primary" aria-hidden="true" />
                    Request early access
                </Badge>
                <h1 className="qbg-rise mt-6 text-center text-5xl font-black uppercase tracking-[-0.05em] [--rise-delay:80ms] sm:text-6xl">
                    Beta Test <span className="qbg-pink-gradient-text">Blend IQ</span>
                </h1>
                <p className="qbg-rise mt-4 text-center text-lg text-muted-foreground [--rise-delay:160ms]">
                    Request early access to BlendIQ.
                </p>

                <section aria-labelledby="beta-expectations" className="qbg-rise mt-12 w-full rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur [--rise-delay:240ms] sm:p-8">
                    <div className="flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary"><ClipboardCheck className="size-5" /></span>
                        <h2 id="beta-expectations" className="text-lg font-bold">What we ask of beta testers</h2>
                    </div>
                    <div className="mt-5 space-y-4 leading-relaxed text-muted-foreground">
                        <p>
                            Beta testers will be expected to use the application on a consistent basis and report any bugs
                            or suggestions encountered during normal use. Testers should feel free to suggest anything they
                            feel could improve the application to the development team. Testers approved for use should direct
                            any inquiries to the development team at <a href="mailto:dev@quantumbeautygroup.com" className="font-medium text-primary underline-offset-4 hover:underline">dev@quantumbeautygroup.com</a>.
                        </p>
                        <p>
                            Approved testers are assigned a “Pro” membership for the purposes of testing all features during the
                            beta stage. Testers are NOT guaranteed a permanent free membership once the testing phase has
                            concluded. However, the development team may use their own discretion in gifting permanent free
                            memberships to those testers who provide consistent, valuable feedback.
                        </p>
                    </div>
                </section>

                <BetaTestForm />
            </div>
        </main>
    );
}
