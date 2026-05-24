import { STATUS_CONFIG, type OrderStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

/**
 * The color-coded status pill. Used everywhere a status appears so the colors
 * stay consistent (board, order detail, portal). Colors come from lib/status.ts.
 */
export function StatusPill({
  status,
  size = "md",
  className,
}: {
  status: OrderStatus;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const config = STATUS_CONFIG[status];
  const sizes = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-2.5 py-1",
    lg: "text-base px-3.5 py-1.5",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-semibold leading-none",
        config.pill,
        sizes[size],
        className,
      )}
    >
      {config.label}
    </span>
  );
}
