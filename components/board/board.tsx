"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Radio } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { STATUS_LIST, type OrderStatus } from "@/lib/status";
import { nl } from "@/lib/i18n/nl";
import type { ApprovalStatus, OrderWithClient } from "@/lib/types";
import { OrderCard } from "@/components/board/order-card";
import { cn } from "@/lib/utils";

/**
 * The live order board (hero screen).
 *
 * - Renders one column per status, color-coded from lib/status.ts.
 * - Subscribes to Supabase Realtime on the `orders` table. When ANY browser
 *   changes a status, the Postgres change streams here and the card moves
 *   columns instantly — no refresh. This is the thing to demo.
 * - Status changes happen via drag-and-drop (desktop) or the card menu (mobile).
 */
export function Board({
  initialOrders,
}: {
  initialOrders: OrderWithClient[];
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderWithClient[]>(initialOrders);
  const [live, setLive] = useState(false);
  const [dragOver, setDragOver] = useState<OrderStatus | null>(null);
  const [tab, setTab] = useState<"orders" | "repairs">("orders");

  // Resync local state when the server sends fresh data (e.g. after we call
  // router.refresh() on a realtime INSERT/DELETE). This is React's recommended
  // "adjust state during render" pattern — no effect needed.
  const [lastInitial, setLastInitial] = useState(initialOrders);
  if (initialOrders !== lastInitial) {
    setLastInitial(initialOrders);
    setOrders(initialOrders);
  }

  // ---- Realtime subscription -------------------------------------------------
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel("orders-board")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          if (payload.eventType === "UPDATE") {
            // Merge the changed columns into the existing card so we keep the
            // joined client/assignee info (the realtime payload has only the
            // raw row, not the joins).
            const next = payload.new as Partial<OrderWithClient> & {
              id: string;
            };
            setOrders((prev) =>
              prev.map((o) => (o.id === next.id ? { ...o, ...next } : o)),
            );
          } else {
            // INSERT or DELETE: refetch from the server so we get full joins.
            router.refresh();
          }
        },
      )
      .subscribe((status) => {
        setLive(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router]);

  // ---- Change a status -------------------------------------------------------
  async function changeStatus(id: string, status: OrderStatus) {
    const previous = orders;
    // Optimistic: move the card immediately.
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status } : o)),
    );

    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ status })
      .eq("id", id);

    if (error) {
      setOrders(previous); // roll back
      toast.error(nl.status.changeError);
    } else {
      toast.success(nl.status.changed);
    }
  }

  // ---- Accept / deny a client-submitted order --------------------------------
  async function changeApproval(id: string, approval: ApprovalStatus) {
    const previous = orders;
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, approval } : o)),
    );

    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ approval })
      .eq("id", id);

    if (error) {
      setOrders(previous);
      toast.error(nl.common.error);
    } else {
      toast.success(
        approval === "accepted"
          ? nl.approval.accepted_toast
          : nl.approval.denied_toast,
      );
    }
  }

  // Normal orders vs reparations are shown in separate tabs.
  const visible = useMemo(
    () => orders.filter((o) => o.is_repair === (tab === "repairs")),
    [orders, tab],
  );
  const repairCount = useMemo(
    () => orders.filter((o) => o.is_repair).length,
    [orders],
  );
  const orderCount = orders.length - repairCount;

  // Group the visible orders by status for the columns.
  const byStatus = useMemo(() => {
    const map: Record<OrderStatus, OrderWithClient[]> = {
      new: [],
      designing: [],
      printing: [],
      finishing: [],
      finished: [],
      on_hold: [],
    };
    for (const o of visible) map[o.status]?.push(o);
    return map;
  }, [visible]);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {nl.board.title}
          </h1>
          <p className="text-sm text-muted-foreground">{nl.board.subtitle}</p>
        </div>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
            live
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-muted bg-muted text-muted-foreground",
          )}
          title="Supabase Realtime"
        >
          <Radio className={cn("size-3.5", live && "animate-pulse")} />
          {nl.board.liveOn}
        </div>
      </div>

      {/* Orders vs Reparaties tabs */}
      <div className="mb-4 inline-flex rounded-lg border bg-muted/40 p-1">
        {(
          [
            { id: "orders" as const, label: nl.board.tabOrders, count: orderCount },
            { id: "repairs" as const, label: nl.board.tabRepairs, count: repairCount },
          ]
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition",
              tab === t.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            <span className="ml-1.5 text-xs text-muted-foreground">
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* Columns scroll horizontally on small screens, grid on large. */}
      <div className="flex gap-4 overflow-x-auto pb-4 lg:grid lg:grid-cols-6 lg:overflow-visible">
        {STATUS_LIST.map((s) => {
          const items = byStatus[s.value];
          return (
            <div
              key={s.value}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(s.value);
              }}
              onDragLeave={() => setDragOver((d) => (d === s.value ? null : d))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                const id = e.dataTransfer.getData("text/plain");
                if (id) changeStatus(id, s.value);
              }}
              className={cn(
                "flex w-72 shrink-0 flex-col rounded-xl border lg:w-auto",
                s.columnBg,
                dragOver === s.value && "ring-2 ring-foreground/30",
              )}
            >
              {/* Color accent bar + header */}
              <div className={cn("h-1.5 rounded-t-xl", s.columnAccent)} />
              <div className="flex items-center justify-between px-3 py-2">
                <span className={cn("text-sm font-semibold", s.columnText)}>
                  {s.label}
                </span>
                <span className="rounded-full bg-background/70 px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {items.length}
                </span>
              </div>

              <div className="flex flex-col gap-2 px-2 pb-3">
                {items.length === 0 ? (
                  <p className="px-1 py-6 text-center text-xs text-muted-foreground">
                    {nl.board.empty}
                  </p>
                ) : (
                  items.map((o) => (
                    <OrderCard
                      key={o.id}
                      order={o}
                      onChangeStatus={changeStatus}
                      onApprove={changeApproval}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
