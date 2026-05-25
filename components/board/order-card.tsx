"use client";

import { useRouter } from "next/navigation";
import {
  GripVertical,
  User,
  CalendarClock,
  MoveRight,
  Check,
  X,
  AlertCircle,
} from "lucide-react";
import { STATUS_LIST, type OrderStatus } from "@/lib/status";
import { nl, formatDate } from "@/lib/i18n/nl";
import type { ApprovalStatus, OrderWithClient } from "@/lib/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function OrderCard({
  order,
  onChangeStatus,
  onApprove,
}: {
  order: OrderWithClient;
  onChangeStatus: (id: string, status: OrderStatus) => void;
  onApprove: (id: string, approval: ApprovalStatus) => void;
}) {
  const router = useRouter();
  const pending = order.approval === "pending";
  const denied = order.approval === "denied";

  return (
    <div
      // HTML5 drag source — the board's columns are the drop targets.
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", order.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={() => router.push(`/orders/${order.id}`)}
      className={cn(
        "group cursor-pointer rounded-lg border bg-card p-3 shadow-sm transition",
        "hover:border-foreground/30 hover:shadow-md active:cursor-grabbing",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold tabular-nums">{order.order_number}</div>
          <div className="truncate text-sm text-muted-foreground">
            {order.client?.practice_name ?? nl.common.none}
          </div>
        </div>

        {/* Move-to-status menu (works on touch / mobile, where drag is awkward) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="rounded-md p-1 text-muted-foreground opacity-60 transition hover:bg-muted hover:opacity-100"
              aria-label={nl.status.changeTitle}
            >
              <GripVertical className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            onClick={(e) => e.stopPropagation()}
          >
            {pending && (
              <>
                <DropdownMenuLabel>{nl.approval.newRequest}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => onApprove(order.id, "accepted")}>
                  <Check className="size-3.5 text-emerald-600" />
                  {nl.approval.accept}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onApprove(order.id, "denied")}>
                  <X className="size-3.5 text-red-600" />
                  {nl.approval.deny}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel>{nl.status.changeTitle}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {STATUS_LIST.filter((s) => s.value !== order.status).map((s) => (
              <DropdownMenuItem
                key={s.value}
                onSelect={() => onChangeStatus(order.id, s.value)}
              >
                <span className={cn("size-2.5 rounded-full", s.dot)} />
                <MoveRight className="size-3 text-muted-foreground" />
                {s.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Approval signal for client-submitted orders */}
      {pending && (
        <div className="mt-2 flex items-center gap-1.5 rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          <AlertCircle className="size-3.5" />
          {nl.approval.pending}
        </div>
      )}
      {denied && (
        <div className="mt-2 flex items-center gap-1.5 rounded-md bg-red-100 px-2 py-1 text-xs font-medium text-red-800 dark:bg-red-950/60 dark:text-red-300">
          <X className="size-3.5" />
          {nl.approval.denied}
        </div>
      )}

      <div className="mt-3 space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <User className="size-3.5" />
          <span>{order.assignee?.full_name ?? nl.order.unassigned}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <CalendarClock className="size-3.5" />
          <span>
            {nl.order.dueDate}: {formatDate(order.due_date)}
          </span>
        </div>
      </div>
    </div>
  );
}
