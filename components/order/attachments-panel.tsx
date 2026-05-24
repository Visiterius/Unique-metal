"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Box, FileImage, FileText, File as FileIcon, Upload, Eye, Download } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { nl } from "@/lib/i18n/nl";
import type { Attachment, AttachmentType } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// Lazy-load the three.js viewer only when needed (keeps it off the main bundle).
const StlViewer = dynamic(
  () => import("@/components/stl-viewer").then((m) => m.StlViewer),
  { ssr: false },
);

const BUCKET = "attachments";

function fileTypeFromName(name: string): AttachmentType {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "stl") return "stl";
  if (ext === "dcm") return "dcm";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext ?? "")) return "image";
  return "other";
}

function humanSize(bytes: number | null): string {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

function TypeIcon({ type }: { type: AttachmentType }) {
  if (type === "stl") return <Box className="size-5 text-indigo-500" />;
  if (type === "image") return <FileImage className="size-5 text-sky-500" />;
  if (type === "dcm") return <FileText className="size-5 text-rose-500" />;
  return <FileIcon className="size-5 text-muted-foreground" />;
}

export function AttachmentsPanel({
  orderId,
  currentUserId,
  initialAttachments,
}: {
  orderId: string;
  currentUserId: string;
  initialAttachments: Attachment[];
}) {
  const [items, setItems] = useState<Attachment[]>(initialAttachments);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();

  function publicUrl(path: string): string {
    return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);

    const type = fileTypeFromName(file.name);
    const path = `${orderId}/${crypto.randomUUID()}-${file.name}`;

    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { upsert: false });

    if (upErr) {
      setUploading(false);
      toast.error(nl.common.error);
      return;
    }

    const { data, error } = await supabase
      .from("attachments")
      .insert({
        order_id: orderId,
        file_name: file.name,
        file_type: type,
        storage_path: path,
        size_bytes: file.size,
        uploaded_by: currentUserId,
      })
      .select()
      .single();

    setUploading(false);
    if (error || !data) {
      toast.error(nl.common.error);
      return;
    }
    setItems((prev) => [...prev, data as Attachment]);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>{nl.attachments.title}</CardTitle>
        <Button
          size="sm"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="size-4" />
          {uploading ? nl.attachments.uploading : nl.attachments.upload}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".stl,.dcm,image/*"
          className="hidden"
          onChange={onUpload}
        />
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {nl.attachments.empty}
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-3 rounded-lg border p-2"
              >
                <TypeIcon type={a.file_type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.file_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {nl.attachments.type[a.file_type]}
                    {a.size_bytes ? ` · ${humanSize(a.size_bytes)}` : ""}
                  </p>
                </div>

                {a.file_type === "stl" ? (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="secondary">
                        <Eye className="size-4" />
                        {nl.attachments.view3d}
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-3xl">
                      <DialogHeader>
                        <DialogTitle>{nl.attachments.viewerTitle}</DialogTitle>
                        <DialogDescription>{a.file_name}</DialogDescription>
                      </DialogHeader>
                      <StlViewer url={publicUrl(a.storage_path)} />
                    </DialogContent>
                  </Dialog>
                ) : (
                  <Button asChild size="sm" variant="ghost">
                    <a
                      href={publicUrl(a.storage_path)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download className="size-4" />
                    </a>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
