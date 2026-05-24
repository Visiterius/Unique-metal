/**
 * Server-side auth helpers. Use these in Server Components / Route Handlers to
 * find out who is logged in and what role they have.
 */
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export interface SessionProfile {
  userId: string;
  email: string | null;
  profile: Profile | null;
}

/** Returns the current user + their profile, or null if not logged in. */
export async function getSessionProfile(): Promise<SessionProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return { userId: user.id, email: user.email ?? null, profile };
}

/** Like getSessionProfile, but redirects to /login when not authenticated. */
export async function requireSession(): Promise<SessionProfile> {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  return session;
}

export function isStaff(profile: Profile | null): boolean {
  return profile?.role === "staff" || profile?.role === "admin";
}

/** Where a user should land based on their role. */
export function homePathForRole(profile: Profile | null): string {
  return isStaff(profile) ? "/board" : "/portal";
}
