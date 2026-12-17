import { focusAreas } from "@/components/marketing/focus-areas";
import FocusAreaPage from "@/components/marketing/focus-area-page";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Beauty School Curriculum Support",
  description:
    "Curriculum support, career readiness, professional development, and hands-on workshops designed for modern beauty schools and their students.",
  path: "/beauty-schools",
});

export default function Page() {
  return <FocusAreaPage {...focusAreas["beauty-schools"]} />;
}
