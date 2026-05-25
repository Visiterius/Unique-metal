import { redirect } from "next/navigation";
import { getSessionProfile, homePathForRole } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { nl } from "@/lib/i18n/nl";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function LoginPage() {
  // Already logged in? Skip the form.
  const session = await getSessionProfile();
  if (session) redirect(homePathForRole(session.profile));

  return (
    <main className="relative flex flex-1 items-center justify-center bg-muted/30 p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-center">
          <Brand />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{nl.auth.loginTitle}</CardTitle>
            <CardDescription>{nl.auth.loginSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
