import { focusAreas } from "@/components/marketing/focus-areas";
import FocusAreaPage from "@/components/marketing/focus-area-page";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Beauty Apprenticeship Education",
  description:
    "Structured cosmetology apprenticeship education, state board preparation, mentorship resources, and hands-on training for future professionals.",
  path: "/apprenticeships",
});

export default function Page() {
  return <FocusAreaPage {...focusAreas["apprenticeships"]} />;
}
