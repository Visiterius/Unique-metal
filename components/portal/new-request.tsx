"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { nl } from "@/lib/i18n/nl";
import type { AttachmentType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const BUCKET = "attachments";

function fileTypeFromName(name: string): AttachmentType {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "stl") return "stl";
  if (ext === "dcm") return "dcm";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext ?? "")) return "image";
  return "other";
}

/**
 * Client portal: submit a new order request. Creates an order (status "new"),
 * a workpiece line from the description, and optionally uploads a scan file.
 * RLS guarantees the client can only create orders for their own practice.
 */
export function NewRequest({
  clientId,
  currentUserId,
}: {
  clientId: string;
  currentUserId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim()) return;
    setSubmitting(true);
    const supabase = createClient();

    // A simple human-friendly order number for portal requests.
    const orderNumber = `WEB-${Date.now().toString().slice(-6)}`;

    const { data: order, error } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        client_id: clientId,
        status: "new",
        notes: description.trim(),
      })
      .select()
      .single();

    if (error || !order) {
      setSubmitting(false);
      toast.error(nl.common.error);
      return;
    }

    // The request description becomes the first workpiece line.
    await supabase.from("order_items").insert({
      order_id: order.id,
      description: description.trim(),
      quantity: 1,
    });

    // Optional scan upload.
    const file = fileRef.current?.files?.[0];
    if (file) {
      const path = `${order.id}/${crypto.randomUUID()}-${file.name}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, file);
      if (!upErr) {
        await supabase.from("attachments").insert({
          order_id: order.id,
          file_name: file.name,
          file_type: fileTypeFromName(file.name),
          storage_path: path,
          size_bytes: file.size,
          uploaded_by: currentUserId,
        });
      }
    }

    setSubmitting(false);
    setDescription("");
    if (fileRef.current) fileRef.current.value = "";
    setOpen(false);
    toast.success(nl.portal.submitted);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          {nl.portal.newRequest}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{nl.portal.newRequestTitle}</DialogTitle>
            <DialogDescription>{nl.app.tagline}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="description">{nl.portal.description}</Label>
              <Textarea
                id="description"
                rows={4}
                required
                placeholder={nl.portal.descriptionPlaceholder}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="scan">{nl.portal.attachScan}</Label>
              <Input
                id="scan"
                ref={fileRef}
                type="file"
                accept=".stl,.dcm,image/*"
              />
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {nl.common.cancel}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>
              {submitting ? nl.portal.submitting : nl.portal.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
