"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Upload, Check, Wrench, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { nl, formatEuro, formatDate } from "@/lib/i18n/nl";
import {
  WORK_TYPES,
  REPAIR_TYPES,
  EXTRAS,
  SHIPPING_COST,
  buildPriceLines,
  linesTotal,
  jawLabel,
  type RequestSelection,
} from "@/lib/pricing";
import type { AttachmentType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { cn } from "@/lib/utils";

const BUCKET = "attachments";

function fileTypeFromName(name: string): AttachmentType {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "stl") return "stl";
  if (ext === "dcm") return "dcm";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext ?? "")) return "image";
  return "other";
}

// Minimum lead time before a client can ask the work back.
const MIN_LEAD_DAYS = 5;
function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

export function NewRequest({
  clientId,
  currentUserId,
}: {
  clientId: string;
  currentUserId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [description, setDescription] = useState("");

  // Desired return date — earliest is today + 5 days.
  const minDate = addDaysIso(MIN_LEAD_DAYS);
  const [dueDate, setDueDate] = useState(() => addDaysIso(MIN_LEAD_DAYS));

  // The full selection that drives the live price.
  const [sel, setSel] = useState<RequestSelection>({
    isRepair: false,
    workTypeId: undefined,
    elements: 1,
    backing: false,
    printModel: false,
    repairTypeId: undefined,
    upperJaw: false,
    lowerJaw: false,
  });

  const lines = useMemo(() => buildPriceLines(sel), [sel]);
  const total = useMemo(() => linesTotal(lines), [lines]);
  const isCrownBridge = sel.workTypeId === "crown_bridge";
  const canSubmit = lines.length > 0 && !submitting;

  function set<K extends keyof RequestSelection>(
    key: K,
    value: RequestSelection[K],
  ) {
    setSel((s) => ({ ...s, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0) return;
    setSubmitting(true);
    const supabase = createClient();

    const orderNumber = `WEB-${Date.now().toString().slice(-6)}`;
    const primaryLabel = lines[0]?.description ?? "Aanvraag";

    // Create the order: client-submitted → approval 'pending' for staff review.
    const { data: order, error } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        client_id: clientId,
        status: "new",
        approval: "pending",
        is_repair: sel.isRepair,
        repair_type: sel.isRepair ? sel.repairTypeId : null,
        received_date: new Date().toISOString().slice(0, 10),
        due_date: dueDate < minDate ? minDate : dueDate,
        total_amount: total,
        notes: description.trim() || primaryLabel,
      })
      .select()
      .single();

    if (error || !order) {
      setSubmitting(false);
      toast.error(nl.common.error);
      return;
    }

    // Workpiece lines from the priced selection.
    await supabase.from("order_items").insert(
      lines.map((l) => ({
        order_id: order.id,
        description: l.description,
        tariff_code: l.tariff,
        quantity: l.quantity,
        amount: l.amount,
      })),
    );

    // Jaw choice → a special requirement note on the order.
    const jaw = jawLabel(sel);
    if (jaw) {
      await supabase
        .from("special_requirements")
        .insert({ order_id: order.id, text: `Kaak: ${jaw}` });
    }

    // Optional scan upload — repairs don't take STL files.
    const file = fileRef.current?.files?.[0];
    if (!sel.isRepair && file) {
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
    resetForm();
    setOpen(false);
    toast.success(nl.portal.submitted);
    router.refresh();
  }

  function resetForm() {
    setSel({
      isRepair: false,
      workTypeId: undefined,
      elements: 1,
      backing: false,
      printModel: false,
      repairTypeId: undefined,
      upperJaw: false,
      lowerJaw: false,
    });
    setDescription("");
    setDueDate(addDaysIso(MIN_LEAD_DAYS));
    setFileName(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          {nl.portal.newRequest}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{nl.portal.newRequestTitle}</DialogTitle>
            <DialogDescription>{nl.app.tagline}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Repair toggle */}
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition hover:bg-muted/40">
              <Checkbox
                checked={sel.isRepair}
                onCheckedChange={(v) => set("isRepair", v === true)}
              />
              <span className="flex items-center gap-2 text-sm font-medium">
                <Wrench className="size-4 text-muted-foreground" />
                {nl.portal.isRepair}
              </span>
            </label>

            {sel.isRepair ? (
              /* ---- Repair mode ---- */
              <div className="space-y-2">
                <Label>{nl.portal.repairTypeLabel}</Label>
                <Select
                  value={sel.repairTypeId}
                  onValueChange={(v) => set("repairTypeId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={nl.portal.chooseRepairType} />
                  </SelectTrigger>
                  <SelectContent>
                    {REPAIR_TYPES.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.label} — {formatEuro(r.price)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              /* ---- Normal mode ---- */
              <>
                <div className="space-y-2">
                  <Label>{nl.portal.workType}</Label>
                  <Select
                    value={sel.workTypeId}
                    onValueChange={(v) => set("workTypeId", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={nl.portal.chooseWorkType} />
                    </SelectTrigger>
                    <SelectContent>
                      {WORK_TYPES.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.label} — {formatEuro(w.price)}
                          {w.perElement ? ` ${nl.portal.perElement}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {isCrownBridge && (
                  <div className="space-y-2">
                    <Label htmlFor="elements">{nl.portal.elements}</Label>
                    <Input
                      id="elements"
                      type="number"
                      min={1}
                      value={sel.elements ?? 1}
                      onChange={(e) =>
                        set("elements", Math.max(1, Number(e.target.value)))
                      }
                      className="w-24"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label>{nl.portal.extras}</Label>
                  {EXTRAS.map((ex) => {
                    const key = ex.id === "backing" ? "backing" : "printModel";
                    return (
                      <label
                        key={ex.id}
                        className="flex cursor-pointer items-center gap-3 text-sm"
                      >
                        <Checkbox
                          checked={Boolean(sel[key as keyof RequestSelection])}
                          onCheckedChange={(v) =>
                            set(
                              key as "backing" | "printModel",
                              v === true,
                            )
                          }
                        />
                        <span>
                          {ex.label}{" "}
                          <span className="text-muted-foreground">
                            (+{formatEuro(ex.price)})
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </>
            )}

            {/* Jaw selection (both modes) */}
            <div className="space-y-2">
              <Label>{nl.portal.jaw}</Label>
              <div className="flex gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={sel.upperJaw}
                    onCheckedChange={(v) => set("upperJaw", v === true)}
                  />
                  {nl.portal.upperJaw}
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={sel.lowerJaw}
                    onCheckedChange={(v) => set("lowerJaw", v === true)}
                  />
                  {nl.portal.lowerJaw}
                </label>
              </div>
              {!sel.isRepair && (
                <p className="text-xs text-muted-foreground">
                  {nl.portal.jawHint}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">{nl.portal.description}</Label>
              <Textarea
                id="description"
                rows={3}
                placeholder={nl.portal.descriptionPlaceholder}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Desired return date — minimum 5 days out, with quick presets */}
            <div className="space-y-2">
              <Label htmlFor="dueDate" className="flex items-center gap-1.5">
                <CalendarDays className="size-4" />
                {nl.portal.returnDate}
              </Label>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: nl.portal.presetMin, days: 5 },
                  { label: nl.portal.presetWeek, days: 7 },
                  { label: nl.portal.presetTwoWeeks, days: 14 },
                  { label: nl.portal.presetMonth, days: 30 },
                ].map((p) => {
                  const v = addDaysIso(p.days);
                  return (
                    <Button
                      key={p.days}
                      type="button"
                      size="sm"
                      variant={dueDate === v ? "default" : "outline"}
                      onClick={() => setDueDate(v)}
                    >
                      {p.label}
                    </Button>
                  );
                })}
              </div>
              <Input
                id="dueDate"
                type="date"
                min={minDate}
                value={dueDate}
                onChange={(e) =>
                  setDueDate(
                    e.target.value && e.target.value < minDate
                      ? minDate
                      : e.target.value,
                  )
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                {nl.portal.returnDateHint} · {nl.order.dueDate}:{" "}
                <span className="font-medium text-foreground">
                  {formatDate(dueDate)}
                </span>
              </p>
            </div>

            {/* File upload (normal mode only — repairs take no STL) */}
            {!sel.isRepair && (
              <div className="space-y-2">
                <Label>{nl.portal.attachScan}</Label>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".stl,.dcm,image/*"
                  className="hidden"
                  onChange={(e) =>
                    setFileName(e.target.files?.[0]?.name ?? null)
                  }
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={cn(
                    "group flex w-full items-center gap-3 rounded-lg border-2 border-dashed px-4 py-3 text-sm transition-all",
                    fileName
                      ? "border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
                      : "border-muted-foreground/30 hover:border-foreground/50 hover:bg-muted/40",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full transition-transform group-active:scale-90",
                      fileName ? "bg-emerald-500 text-white" : "bg-muted",
                    )}
                  >
                    {fileName ? (
                      <Check className="size-4" />
                    ) : (
                      <Upload className="size-4" />
                    )}
                  </span>
                  <span className="truncate">
                    {fileName ?? nl.portal.chooseFile}
                  </span>
                  {fileName && (
                    <span className="ml-auto text-xs text-emerald-600 underline">
                      {nl.portal.changeFile}
                    </span>
                  )}
                </button>
              </div>
            )}

            {/* Live price */}
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {nl.portal.priceEstimate}
                </span>
                <span className="text-lg font-bold tabular-nums">
                  {lines.length > 0 ? formatEuro(total) : "—"}
                </span>
              </div>
              {lines.length > 0 ? (
                <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                  {lines.map((l, i) => (
                    <li key={i} className="flex justify-between">
                      <span>
                        {l.quantity > 1 ? `${l.quantity}× ` : ""}
                        {l.description}
                      </span>
                      <span className="tabular-nums">
                        {formatEuro(l.amount)}
                      </span>
                    </li>
                  ))}
                  <li className="flex justify-between border-t pt-1">
                    <span>{nl.portal.shippingNote}</span>
                    <span className="tabular-nums">
                      +{formatEuro(SHIPPING_COST)}
                    </span>
                  </li>
                </ul>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  {nl.portal.chooseToSeePrice}
                </p>
              )}
              <p className="mt-2 text-[11px] text-muted-foreground">
                {nl.portal.inclVat} · {nl.portal.shippingNote}
              </p>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {nl.common.cancel}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!canSubmit}>
              {submitting ? nl.portal.submitting : nl.portal.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
