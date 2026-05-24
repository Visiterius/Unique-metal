import { Boxes } from "lucide-react";
import { nl } from "@/lib/i18n/nl";
import { cn } from "@/lib/utils";

/** LabFlow wordmark + logo. Used in the header and on auth pages. */
export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
        <Boxes className="size-5" />
      </span>
      <div className="leading-tight">
        <span className="block font-semibold tracking-tight">
          {nl.app.name}
        </span>
        <span className="block text-xs text-muted-foreground">
          {nl.app.lab}
        </span>
      </div>
    </div>
  );
}
