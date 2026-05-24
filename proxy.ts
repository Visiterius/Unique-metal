/**
 * Next.js 16 "proxy" (formerly "middleware"). Runs on every matched request to
 * keep the Supabase auth session fresh and redirect logged-out users to /login.
 *
 * The matcher below excludes static assets and image files for performance.
 */
import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt
     * - common image/file extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|stl|dcm)$).*)",
  ],
};
