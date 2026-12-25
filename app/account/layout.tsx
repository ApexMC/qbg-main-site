import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Pages in here pair a loading skeleton with a layout that checks access first. A skeleton
 * starts the response, after which it can't become a redirect or a 404, and it would show
 * the page's outline to someone who may not see it. Layouts are not re-run on every
 * navigation, so each page and action still checks access itself.
 */
export default function AccountLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

