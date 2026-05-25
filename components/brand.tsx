/* eslint-disable @next/next/no-img-element */
import { nl } from "@/lib/i18n/nl";
import { cn } from "@/lib/utils";

/**
 * Unique Metal logo lockup. Uses the company vector logo from /public.
 * Two variants so the wordmark stays legible in both themes:
 *   - light mode: original (dark grey text)
 *   - dark mode:  light-text variant
 * Plain <img> is used (not next/image) so the SVG is served untouched.
 */
export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center", className)}>
      <img
        src="/Unique-Metal-vector.svg"
        alt={`${nl.app.lab} — ${nl.app.name}`}
        className="block h-9 w-auto dark:hidden"
      />
      <img
        src="/Unique-Metal-vector-dark.svg"
        alt={`${nl.app.lab} — ${nl.app.name}`}
        className="hidden h-9 w-auto dark:block"
      />
    </div>
  );
}
