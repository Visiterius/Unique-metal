import { ClipboardList } from "lucide-react";
import { nl } from "@/lib/i18n/nl";
import type { SpecialRequirement } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Per-order special instructions (distinct from client-level preferences). */
export function Requirements({
  requirements,
}: {
  requirements: SpecialRequirement[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="size-4" />
          {nl.order.specialRequirements}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {requirements.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {nl.order.noSpecialRequirements}
          </p>
        ) : (
          <ul className="space-y-2">
            {requirements.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/30"
              >
                {r.text}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
