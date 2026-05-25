"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { nl } from "@/lib/i18n/nl";
import type { ApprovalStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";

/**
 * Accept / deny control for a client-submitted order that is awaiting review.
 * Shown on the order detail page for staff. Accepting/denying just flips the
 * `approval` column; Realtime keeps the board in sync.
 */
export function ApprovalActions({
  orderId,
  approval,
}: {
  orderId: string;
  approval: ApprovalStatus;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function decide(next: ApprovalStatus) {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ approval: next })
      .eq("id", orderId);
    setBusy(false);

    if (error) {
      toast.error(nl.common.error);
      return;
    }
    toast.success(
      next === "accepted"
        ? nl.approval.accepted_toast
        : nl.approval.denied_toast,
    );
    router.refresh();
  }

  if (approval === "accepted") return null;

  if (approval === "denied") {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3">
        <span className="flex items-center gap-2 text-sm font-medium text-red-700">
          <X className="size-4" />
          {nl.approval.denied}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => decide("accepted")}
        >
          {nl.approval.accept}
        </Button>
      </div>
    );
  }

  // pending
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
      <span className="flex items-center gap-2 text-sm font-medium text-amber-800">
        <AlertCircle className="size-4" />
        {nl.approval.newRequest}
      </span>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => decide("denied")}
        >
          <X className="size-4" />
          {nl.approval.deny}
        </Button>
        <Button size="sm" disabled={busy} onClick={() => decide("accepted")}>
          <Check className="size-4" />
          {nl.approval.accept}
        </Button>
      </div>
    </div>
  );
}
