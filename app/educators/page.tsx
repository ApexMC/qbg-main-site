import { focusAreas } from "@/components/marketing/focus-areas";
import FocusAreaPage from "@/components/marketing/focus-area-page";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Beauty Educator Development",
  description:
    "Professional development, curriculum support, and facilitation resources that help beauty educators create engaging, effective learning experiences.",
  path: "/educators",
});

export default function Page() {
  return <FocusAreaPage {...focusAreas["educators"]} />;
}
