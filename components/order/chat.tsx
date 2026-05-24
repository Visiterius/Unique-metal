"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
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
  author_id: string | null;
  author_name: string | null;
}

/**
 * Per-order chat thread, live via Supabase Realtime.
 *
 * We subscribe to INSERTs on `messages` filtered to this order. New messages
 * (from any device) appear instantly. The realtime payload only contains the
 * raw row (no author name), so we keep a small name cache and look up unknown
 * authors once.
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
  const scrollRef = useRef<HTMLDivElement>(null);

  // Cache of author id -> display name, so realtime messages can show a name.
  const nameCache = useRef<Record<string, string>>({});
  useEffect(() => {
    for (const m of initialMessages) {
      if (m.author_id && m.author_name) nameCache.current[m.author_id] = m.author_name;
    }
    nameCache.current[currentUserId] = currentUserName;
  }, [initialMessages, currentUserId, currentUserName]);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    });
  }

  // Realtime subscription for this order's messages.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`messages-${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `order_id=eq.${orderId}`,
        },
        async (payload) => {
          const row = payload.new as {
            id: string;
            body: string;
            created_at: string;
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
            // Dedupe — our own messages are also echoed back by realtime.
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
    // Append immediately (dedupe guards against the realtime echo).
    setMessages((prev) =>
      prev.some((m) => m.id === data.id)
        ? prev
        : [...prev, { ...(data as ChatMessage), author_name: currentUserName }],
    );
    scrollToBottom();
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
              return (
                <div
                  key={m.id}
                  className={cn("flex flex-col", mine && "items-end")}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                      mine
                        ? "bg-foreground text-background"
                        : "bg-muted text-foreground",
                    )}
                  >
                    {m.body}
                  </div>
                  <span className="mt-1 px-1 text-xs text-muted-foreground">
                    {mine ? nl.common.you : m.author_name ?? "—"} ·{" "}
                    {formatDateTime(m.created_at)}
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
