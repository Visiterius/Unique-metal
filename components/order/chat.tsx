"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { nl, formatDateTime } from "@/lib/i18n/nl";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ChatMessage {
  id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
  author_id: string | null;
  author_name: string | null;
}

/**
 * Per-order chat thread, live via Supabase Realtime.
 *
 * Subscribes to INSERT and UPDATE on `messages` for this order. New messages
 * appear instantly; edits (with an "(bewerkt)" marker) update in place on every
 * open device. Authors can edit their own messages.
 */
export function Chat({
  orderId,
  currentUserId,
  currentUserName,
  initialMessages,
}: {
  orderId: string;
  currentUserId: string;
  currentUserName: string;
  initialMessages: ChatMessage[];
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Cache of author id -> display name, so realtime messages can show a name.
  const nameCache = useRef<Record<string, string>>({});
  useEffect(() => {
    for (const m of initialMessages) {
      if (m.author_id && m.author_name)
        nameCache.current[m.author_id] = m.author_name;
    }
    nameCache.current[currentUserId] = currentUserName;
  }, [initialMessages, currentUserId, currentUserName]);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    });
  }

  // Realtime subscription for this order's messages (inserts + edits).
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`messages-${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `order_id=eq.${orderId}`,
        },
        async (payload) => {
          if (payload.eventType === "UPDATE") {
            const row = payload.new as {
              id: string;
              body: string;
              edited_at: string | null;
            };
            setMessages((prev) =>
              prev.map((m) =>
                m.id === row.id
                  ? { ...m, body: row.body, edited_at: row.edited_at }
                  : m,
              ),
            );
            return;
          }
          if (payload.eventType !== "INSERT") return;

          const row = payload.new as {
            id: string;
            body: string;
            created_at: string;
            edited_at: string | null;
            author_id: string | null;
          };

          // Resolve the author's display name (cache, else fetch once).
          let authorName: string | null = null;
          if (row.author_id) {
            authorName = nameCache.current[row.author_id] ?? null;
            if (!authorName) {
              const { data } = await supabase
                .from("profiles")
                .select("full_name")
                .eq("id", row.author_id)
                .single();
              authorName = data?.full_name ?? null;
              if (authorName) nameCache.current[row.author_id] = authorName;
            }
          }

          setMessages((prev) =>
            prev.some((m) => m.id === row.id)
              ? prev
              : [...prev, { ...row, author_name: authorName }],
          );
          scrollToBottom();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  useEffect(scrollToBottom, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setSending(true);

    const supabase = createClient();
    const { data, error } = await supabase
      .from("messages")
      .insert({ order_id: orderId, author_id: currentUserId, body: text })
      .select()
      .single();

    setSending(false);
    if (error || !data) return;

    setBody("");
    setMessages((prev) =>
      prev.some((m) => m.id === data.id)
        ? prev
        : [...prev, { ...(data as ChatMessage), author_name: currentUserName }],
    );
    scrollToBottom();
  }

  function startEdit(m: ChatMessage) {
    setEditingId(m.id);
    setEditingBody(m.body);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    const text = editingBody.trim();
    if (!text || !editingId) return;
    const id = editingId;
    const editedAt = new Date().toISOString();

    // Optimistic update.
    setMessages((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, body: text, edited_at: editedAt } : m,
      ),
    );
    setEditingId(null);

    const supabase = createClient();
    const { error } = await supabase
      .from("messages")
      .update({ body: text, edited_at: editedAt })
      .eq("id", id);

    if (error) toast.error(nl.chat.editError);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{nl.chat.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          ref={scrollRef}
          className="mb-3 max-h-80 space-y-3 overflow-y-auto pr-1"
        >
          {messages.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {nl.chat.empty}
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.author_id === currentUserId;
              const isEditing = editingId === m.id;

              return (
                <div
                  key={m.id}
                  className={cn("group flex flex-col", mine && "items-end")}
                >
                  {isEditing ? (
                    <form
                      onSubmit={saveEdit}
                      className="flex w-full max-w-[90%] gap-2"
                    >
                      <Input
                        autoFocus
                        value={editingBody}
                        onChange={(e) => setEditingBody(e.target.value)}
                      />
                      <Button type="submit" size="sm">
                        {nl.chat.saveEdit}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                      >
                        {nl.chat.cancelEdit}
                      </Button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      {mine && (
                        // Edit affordance for your own messages.
                        <button
                          onClick={() => startEdit(m)}
                          className="opacity-0 transition group-hover:opacity-100"
                          aria-label={nl.chat.edit}
                        >
                          <Pencil className="size-3.5 text-muted-foreground hover:text-foreground" />
                        </button>
                      )}
                      <div
                        className={cn(
                          "max-w-full rounded-2xl px-3 py-2 text-sm",
                          mine
                            ? "bg-foreground text-background"
                            : "bg-muted text-foreground",
                        )}
                      >
                        {m.body}
                      </div>
                    </div>
                  )}
                  <span className="mt-1 px-1 text-xs text-muted-foreground">
                    {mine ? nl.common.you : m.author_name ?? "—"} ·{" "}
                    {formatDateTime(m.created_at)}
                    {m.edited_at && ` · (${nl.chat.edited})`}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={send} className="flex gap-2">
          <Input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={nl.chat.placeholder}
          />
          <Button type="submit" size="icon" disabled={sending || !body.trim()}>
            <Send className="size-4" />
            <span className="sr-only">{nl.chat.send}</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
