import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { requireSession, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nl, formatDate } from "@/lib/i18n/nl";
import type { Order } from "@/lib/types";
import { StatusPill } from "@/components/status-pill";
import { ApprovalBadge } from "@/components/approval-badge";
import { NewRequest } from "@/components/portal/new-request";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const { userId, profile } = await requireSession();
  // Staff use the board, not the portal.
  if (isStaff(profile)) redirect("/board");

  const supabase = await createClient();
  // RLS automatically scopes this to the client's own orders.
  const { data: orders } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  const list = (orders ?? []) as Order[];
  const clientId = profile?.client_id ?? null;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {nl.portal.title}
          </h1>
          <p className="text-sm text-muted-foreground">{nl.portal.subtitle}</p>
        </div>
        {clientId && <NewRequest clientId={clientId} currentUserId={userId} />}
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {nl.portal.noOrders}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((order) => (
            <Link key={order.id} href={`/orders/${order.id}`}>
              <Card className="transition hover:border-foreground/30 hover:shadow-md">
                <CardContent className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tabular-nums">
                        {order.order_number}
                      </span>
                      {/* Awaiting review / accepted / declined */}
                      {order.approval === "accepted" ? (
                        <StatusPill status={order.status} size="sm" />
                      ) : (
                        <ApprovalBadge approval={order.approval} size="sm" />
                      )}
                    </div>
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {order.notes ?? nl.order.noNotes}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                    <span className="hidden sm:inline">
                      {nl.order.dueDate}: {formatDate(order.due_date)}
                    </span>
                    <ChevronRight className="size-4" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
