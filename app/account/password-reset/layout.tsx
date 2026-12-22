import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Reset Password",
  description: "Choose a new password for your Quantum Beauty Group account.",
  path: "/account/password-reset",
  noIndex: true,
});

export default function PasswordResetLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
