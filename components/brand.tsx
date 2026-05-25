import { nl } from "@/lib/i18n/nl";
import { cn } from "@/lib/utils";

/**
 * Unique Metal brand lockup: an isometric cube mark (in the brand blue #005CAC
 * + grey, a nod to 3D printing) next to the wordmark. The mark is inline SVG so
 * it's crisp at any size and needs no asset file. The text uses theme colors so
 * it stays legible in both day and night mode.
 *
 * To use the exact company logo instead, drop it in /public and swap the <svg>
 * for an <Image src="/logo.svg" .../>.
 */
export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 48 48"
        className="size-8 shrink-0"
        aria-hidden="true"
        role="img"
      >
        {/* top face (grey) */}
        <polygon points="24,4 44,15 24,26 4,15" fill="#9aa3ab" />
        {/* left face (brand blue) */}
        <polygon points="4,15 24,26 24,46 4,35" fill="#005cac" />
        {/* right face (darker blue) */}
        <polygon points="44,15 44,35 24,46 24,26" fill="#00467f" />
      </svg>
      <div className="leading-tight">
        <span className="block font-semibold tracking-tight">{nl.app.lab}</span>
        <span className="block text-xs text-muted-foreground">
          {nl.app.name} · Orderbeheer
        </span>
      </div>
    </div>
  );
}
