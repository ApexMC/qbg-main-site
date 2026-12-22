import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Salon Account Setup",
  description: "Finish setting up your Quantum Beauty Group salon account.",
  path: "/account/salon/setup",
  noIndex: true,
});

export default function SalonSetupLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
