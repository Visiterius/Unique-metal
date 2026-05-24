import { requireSession } from "@/lib/auth";
import { AppHeader } from "@/components/app-header";

/**
 * Layout for all authenticated pages (board, orders, portal). Requires a logged
 * in user (redirects to /login otherwise) and renders the top nav.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await requireSession();

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader profile={profile} email={email} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
