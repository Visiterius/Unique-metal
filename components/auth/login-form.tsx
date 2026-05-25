"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { nl } from "@/lib/i18n/nl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Demo accounts shown as quick-fill buttons so the boss can log in instantly.
const DEMO_ACCOUNTS = [
  { label: nl.roles.staff, email: "wouter@uniquemetal.demo" },
  { label: "Directie", email: "karen@uniquemetal.demo" },
  { label: nl.roles.client, email: "balie@dentallux.demo" },
];
const DEMO_PASSWORD = "demo1234";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(nl.auth.invalidCredentials);
      setLoading(false);
      return;
    }

    // Send to "/" which redirects to the right home for this role.
    router.push("/");
    router.refresh();
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">{nl.auth.email}</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">{nl.auth.password}</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? nl.auth.loggingIn : nl.auth.login}
      </Button>

      {/* Quick demo logins */}
      <div className="rounded-lg border bg-muted/40 p-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          Demo-accounts (wachtwoord: {DEMO_PASSWORD})
        </p>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((a) => (
            <Button
              key={a.email}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fillDemo(a.email)}
            >
              {a.label}
            </Button>
          ))}
        </div>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        {nl.auth.noAccount}{" "}
        <Link href="/signup" className="font-medium text-foreground underline">
          {nl.auth.signup}
        </Link>
      </p>
    </form>
  );
}
