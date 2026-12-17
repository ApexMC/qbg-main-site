import { focusAreas } from "@/components/marketing/focus-areas";
import FocusAreaPage from "@/components/marketing/focus-area-page";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Continuing Education for Beauty Professionals",
  description:
    "Practical cosmetology, esthetics, business-building, and hands-on continuing education for licensed beauty professionals at every career stage.",
  path: "/licensed-professionals",
});

export default function Page() {
  return <FocusAreaPage {...focusAreas["licensed-professionals"]} />;
}
