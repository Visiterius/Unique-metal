/**
 * Supabase client for use on the SERVER (Server Components, Route Handlers,
 * Server Actions).
 *
 * Next.js 16 made `cookies()` async, so this factory is async and must be
 * awaited: `const supabase = await createClient()`. The cookie handlers below
 * let Supabase read the user's session from the request and refresh it.
 */
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // In Server Components you cannot set cookies; that throws. It is safe
          // to ignore here because the proxy (proxy.ts) refreshes the session on
          // every request. Setting cookies works fine from Server Actions and
          // Route Handlers.
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component — ignore.
          }
        },
      },
    },
  );
}
