import { redirect } from "next/navigation";
import { requireSession, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Board } from "@/components/board/board";
import type { OrderWithClient } from "@/lib/types";

// Always render fresh on the server (this is live data).
export const dynamic = "force-dynamic";

export default async function BoardPage() {
  const { profile } = await requireSession();
  // The board is the staff view. Clients get sent to their portal.
  if (!isStaff(profile)) redirect("/portal");

  const supabase = await createClient();
  // Pull each order with the client name + assignee name we show on the card.
  const { data: orders } = await supabase
    .from("orders")
    .select(
      `*,
       client:clients!client_id(id, practice_name, client_number),
       assignee:profiles!assigned_to(id, full_name)`,
    )
    .order("updated_at", { ascending: false });

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6">
      <Board initialOrders={(orders ?? []) as unknown as OrderWithClient[]} />
    </main>
  );
}
