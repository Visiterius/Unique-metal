"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { STATUS_LIST, type OrderStatus } from "@/lib/status";
import { nl } from "@/lib/i18n/nl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Staff-only status changer on the order detail page. Updating the order in the
 * database triggers Supabase Realtime, so the board updates live elsewhere too.
 */
export function StatusSelect({
  orderId,
  status,
}: {
  orderId: string;
  status: OrderStatus;
}) {
  const [value, setValue] = useState<OrderStatus>(status);

  async function onChange(next: OrderStatus) {
    const previous = value;
    setValue(next);

    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ status: next })
      .eq("id", orderId);

    if (error) {
      setValue(previous);
      toast.error(nl.status.changeError);
    } else {
      toast.success(nl.status.changed);
    }
  }

  return (
    <Select value={value} onValueChange={(v) => onChange(v as OrderStatus)}>
      <SelectTrigger className="h-9 w-[190px]" aria-label={nl.status.changeTitle}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUS_LIST.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            <span className="flex items-center gap-2">
              <span className={cn("size-2.5 rounded-full", s.dot)} />
              {s.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
