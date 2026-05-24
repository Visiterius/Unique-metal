/**
 * Supabase client for use in the BROWSER (Client Components).
 *
 * Uses the public anon key, which is safe to expose — Row Level Security on the
 * database is what actually protects the data. This client is what powers the
 * live Realtime subscriptions on the board and chat.
 */
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
