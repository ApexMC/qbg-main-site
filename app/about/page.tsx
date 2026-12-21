import TeamCard from "@/components/team/team_card";
import { team } from "@/components/team/team";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "About Our Beauty Education Team",
  description:
    "Meet the licensed educators and technical team behind Quantum Beauty Group's modern beauty education and salon technology.",
  path: "/about",
});

const teamSections = ["Beauty Ambassadors", "Technical Operations"];

export default function About() {
  return (
    <main className="qbg-section min-h-screen">
      <div className="qbg-container">
        <div className="mx-auto max-w-3xl text-center">
          <p className="qbg-eyebrow qbg-rise">The people behind QBG</p>
          <h1 className="qbg-rise mt-4 text-5xl font-bold tracking-tight [--rise-delay:80ms] sm:text-6xl">
            Meet your <span className="qbg-pink-gradient-text">team.</span>
          </h1>
          <p className="qbg-rise mt-5 text-lg leading-8 text-muted-foreground [--rise-delay:160ms]">
            A small crew with big energy, here to help you navigate an ever-changing industry, work smarter,
            and keep your craft at the center.
          </p>
        </div>

        {teamSections.map((section) => {
          const members = team.filter((member) => member.team === section);

          return (
            <div key={section} className="mt-12 text-center lg:mb-8 lg:mt-16">
              <h2 data-reveal className="text-2xl font-bold">
                {section}
              </h2>
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((member, i) => {
                  const offsetClass = i % 3 === 1 ? "lg:translate-y-8" : "";
                  return (
                    <div
                      key={member.name}
                      data-reveal
                      style={{ "--reveal-delay": `${(i % 3) * 90}ms` } as React.CSSProperties}
                    >
                      <TeamCard
                        member={member}
                        eager={section === teamSections[0] && i === 0}
                        offsetClass={offsetClass}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
