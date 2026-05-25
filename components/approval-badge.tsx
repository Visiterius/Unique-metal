import { Clock, Check, X } from "lucide-react";
import { nl } from "@/lib/i18n/nl";
import type { ApprovalStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Read-only approval indicator (for clients). Shows whether their request is
 * still awaiting review, has been accepted, or was declined.
 */
export function ApprovalBadge({
  approval,
  size = "md",
  className,
}: {
  approval: ApprovalStatus;
  size?: "sm" | "md";
  className?: string;
}) {
  const map = {
    pending: {
      label: nl.approval.pending,
      icon: Clock,
      cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    },
    accepted: {
      label: nl.approval.accepted,
      icon: Check,
      cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    denied: {
      label: nl.approval.denied,
      icon: X,
      cls: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
    },
  } as const;

  const { label, icon: Icon, cls } = map[approval];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-medium",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
        cls,
        className,
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  );
}
