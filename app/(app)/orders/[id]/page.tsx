import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Wrench } from "lucide-react";
import { requireSession, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nl } from "@/lib/i18n/nl";
import type {
  Attachment,
  ClientPreference,
  OrderItem,
  SpecialRequirement,
} from "@/lib/types";
import type { ChatMessage } from "@/components/order/chat";
import { StatusPill } from "@/components/status-pill";
import { ApprovalBadge } from "@/components/approval-badge";
import { StatusSelect } from "@/components/order/status-select";
import { OrderInfo } from "@/components/order/order-info";
import { ApprovalActions } from "@/components/order/approval-actions";
import { ItemsTable } from "@/components/order/items-table";
import { Requirements } from "@/components/order/requirements";
import { PreferencesPanel } from "@/components/order/preferences-panel";
import { AttachmentsPanel } from "@/components/order/attachments-panel";
import { Chat } from "@/components/order/chat";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  // Next.js 16: params is a Promise and must be awaited.
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, profile } = await requireSession();
  const staff = isStaff(profile);

  const supabase = await createClient();

  // One query pulls the order + everything attached to it.
  const { data: order } = await supabase
    .from("orders")
    .select(
      `*,
       client:clients!client_id(*),
       assignee:profiles!assigned_to(id, full_name),
       items:order_items(*),
       special_requirements(*),
       attachments(*),
       messages(*, author:profiles!author_id(full_name))`,
    )
    .eq("id", id)
    .single();

  if (!order) notFound();

  // Client preferences are pinned to the CLIENT, not the order, so fetch them
  // separately and show them on every order for that client.
  const { data: preferences } = await supabase
    .from("client_preferences")
    .select("*")
    .eq("client_id", order.client_id)
    .order("created_at", { ascending: true });

  const items = (order.items ?? []) as OrderItem[];
  const requirements = (order.special_requirements ?? []) as SpecialRequirement[];
  const attachments = (order.attachments ?? []) as Attachment[];

  // Flatten the joined author name into a simple shape for the chat component.
  type RawMessage = {
    id: string;
    body: string;
    created_at: string;
    edited_at: string | null;
    author_id: string | null;
    author: { full_name: string | null } | null;
  };
  const messages: ChatMessage[] = ((order.messages ?? []) as RawMessage[])
    .map((m) => ({
      id: m.id,
      body: m.body,
      created_at: m.created_at,
      edited_at: m.edited_at,
      author_id: m.author_id,
      author_name: m.author?.full_name ?? null,
    }))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      {/* Back + header */}
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link href={staff ? "/board" : "/portal"}>
          <ArrowLeft className="size-4" />
          {staff ? nl.order.backToBoard : nl.nav.portal}
        </Link>
      </Button>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight tabular-nums">
            {order.order_number}
          </h1>
          {staff ? (
            <StatusSelect orderId={order.id} status={order.status} />
          ) : (
            <StatusPill status={order.status} size="lg" />
          )}
          {/* Clients see whether their request is accepted / pending / declined */}
          {!staff && order.approval !== "accepted" && (
            <ApprovalBadge approval={order.approval} size="md" />
          )}
          {order.is_repair && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-sm font-semibold text-orange-800 dark:bg-orange-950/50 dark:text-orange-300">
              <Wrench className="size-3.5" />
              {nl.repair.badge}
            </span>
          )}
        </div>
        <span className="text-sm text-muted-foreground">
          {order.client?.practice_name}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          {staff && (
            <ApprovalActions orderId={order.id} approval={order.approval} />
          )}
          <OrderInfo order={order} />
          <ItemsTable items={items} />
          <Requirements requirements={requirements} />
          <Chat
            orderId={order.id}
            currentUserId={userId}
            currentUserName={profile?.full_name ?? nl.common.you}
            initialMessages={messages}
          />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <PreferencesPanel
            clientId={order.client_id}
            canEdit={staff}
            initialPreferences={(preferences ?? []) as ClientPreference[]}
          />
          {/* Repairs don't take STL/scan files, so hide the panel for them. */}
          {!order.is_repair && (
            <AttachmentsPanel
              orderId={order.id}
              currentUserId={userId}
              initialAttachments={attachments}
            />
          )}
        </div>
      </div>
    </main>
  );
}
