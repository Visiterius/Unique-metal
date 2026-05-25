import Link from "next/link";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { isStaff } from "@/lib/auth";
import { nl } from "@/lib/i18n/nl";
import type { Profile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function initials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** Top navigation bar for all authenticated pages. */
export function AppHeader({
  profile,
  email,
}: {
  profile: Profile | null;
  email: string | null;
}) {
  const staff = isStaff(profile);
  const roleLabel = profile ? nl.roles[profile.role] : "";

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
        <Link href="/" className="shrink-0">
          <Brand />
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {staff ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/board">{nl.nav.board}</Link>
              </Button>
              {profile?.role === "admin" && (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/dashboard">{nl.nav.dashboard}</Link>
                </Button>
              )}
            </>
          ) : (
            <Button asChild variant="ghost" size="sm">
              <Link href="/portal">{nl.nav.portal}</Link>
            </Button>
          )}

          <ThemeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={nl.nav.myAccount}
              >
                <Avatar className="size-8">
                  <AvatarFallback className="text-xs">
                    {initials(profile?.full_name ?? email)}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="truncate">
                    {profile?.full_name ?? email}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {roleLabel}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <SignOutButton />
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </div>
    </header>
  );
}
