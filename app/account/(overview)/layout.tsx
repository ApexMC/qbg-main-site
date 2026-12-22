import { getDisplayName, requireUser } from "@/lib/auth";

export default async function AccountOverviewLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");
  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <div className="text-center">
          <p className="qbg-eyebrow">Your QBG account</p>
          <h1 className="mt-4 text-4xl font-bold">Account</h1>
          <p className="mt-3 wrap-anywhere text-muted-foreground">
            Signed in as <span className="font-medium text-foreground">{getDisplayName(user)}</span>
            {user.email && (
              <span className="block text-sm sm:inline sm:before:content-['_·_']">{user.email}</span>
            )}
          </p>
        </div>
        {children}
      </div>
    </main>
  );
}
