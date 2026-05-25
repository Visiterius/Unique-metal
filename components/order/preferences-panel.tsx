"use client";

import { useState } from "react";
import { Pin, Plus } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { nl, formatDate } from "@/lib/i18n/nl";
import type { ClientPreference } from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

/**
 * The pinned client-preferences panel — the persistent "tribal knowledge" that
 * used to live in a box of notes on the bench. Shown on every order for the
 * client. Staff can add new preferences; clients see them read-only.
 */
export function PreferencesPanel({
  clientId,
  canEdit,
  initialPreferences,
}: {
  clientId: string;
  canEdit: boolean;
  initialPreferences: ClientPreference[];
}) {
  const [prefs, setPrefs] = useState(initialPreferences);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);

    const supabase = createClient();
    const { data, error } = await supabase
      .from("client_preferences")
      .insert({
        client_id: clientId,
        note: note.trim(),
        category: category.trim() || null,
      })
      .select()
      .single();

    setSaving(false);
    if (error || !data) {
      toast.error(nl.common.error);
      return;
    }
    setPrefs((p) => [...p, data as ClientPreference]);
    setNote("");
    setCategory("");
    setOpen(false);
  }

  return (
    <Card className="border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Pin className="size-4 text-amber-600" />
          {nl.preferences.title}
        </CardTitle>
        <CardDescription>{nl.preferences.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {prefs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {nl.preferences.empty}
          </p>
        ) : (
          <ul className="space-y-2">
            {prefs.map((p) => (
              <li
                key={p.id}
                className="rounded-lg border bg-background px-3 py-2 text-sm"
              >
                {p.category && (
                  <Badge variant="secondary" className="mb-1">
                    {p.category}
                  </Badge>
                )}
                <p>{p.note}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDate(p.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}

        {canEdit &&
          (open ? (
            <form
              onSubmit={add}
              className="space-y-2 rounded-lg border bg-background p-3"
            >
              <Input
                placeholder={nl.preferences.categoryPlaceholder}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <Textarea
                placeholder={nl.preferences.placeholder}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
                rows={2}
              />
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? nl.preferences.saving : nl.preferences.save}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setOpen(false)}
                >
                  {nl.common.cancel}
                </Button>
              </div>
            </form>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setOpen(true)}
            >
              <Plus className="size-4" />
              {nl.preferences.add}
            </Button>
          ))}
      </CardContent>
    </Card>
  );
}
