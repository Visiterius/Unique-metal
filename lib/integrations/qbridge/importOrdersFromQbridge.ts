/**
 * QBridge integration — STUB for the demo.
 * ===========================================================================
 * QBridge is the lab's existing on-prem Windows desktop application. The plan
 * is to feed LabFlow's database FROM QBridge so staff don't double-enter data.
 *
 * For the demo this is intentionally isolated and fake: it reads a local
 * `sample-qbridge-export.json` (shaped like a plausible QBridge export) and
 * upserts it into our `orders` / `order_items` tables. This proves "the
 * database can be fed from QBridge" without reverse-engineering a closed app.
 *
 * ---------------------------------------------------------------------------
 * THREE REALISTIC REAL-WORLD PATHS (to discuss with the boss). All TODO:
 *
 *   (a) TODO: Read-only DB connection. If QBridge's underlying SQL database
 *       (often Firebird/SQL Server/Access) can be exposed read-only on the LAN,
 *       a scheduled job queries it directly and syncs changed rows. Cleanest if
 *       the schema is accessible and licensing allows it.
 *
 *   (b) TODO: Scheduled export-file drop. QBridge exports CSV/XML/JSON to a
 *       watched folder (or a network share) on a timer; we ingest the file like
 *       this stub does. Lowest-risk, no live DB access, but near-real-time at
 *       best (depends on export frequency).
 *
 *   (c) TODO: Small local agent. A tiny service on the lab PC watches QBridge
 *       (DB triggers / file watcher / screen automation) and PUSHES changes to
 *       a secure LabFlow API endpoint. Most flexible and closest to real-time,
 *       but the most to build and maintain.
 * ---------------------------------------------------------------------------
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OrderStatus } from "@/lib/status";
import exportData from "./sample-qbridge-export.json";

// QBridge's Dutch status labels → our internal enum values.
const STATUS_MAP: Record<string, OrderStatus> = {
  nieuw: "new",
  ontwerpen: "designing",
  printen: "printing",
  afwerken: "finishing",
  gereed: "finished",
  wacht: "on_hold",
  probleem: "on_hold",
};

interface QbridgeWerkstuk {
  omschrijving: string;
  tarief: string | null;
  aantal: number;
  bedrag: number | null;
}

interface QbridgeOrder {
  opdrachtnummer: string;
  status: string;
  binnen: string | null;
  retour: string | null;
  route: string | null;
  locatie: string | null;
  medewerker: string | null;
  totaal: number | null;
  klant: {
    klantnummer: string;
    praktijknaam: string;
    plaats: string | null;
  };
  werkstukken: QbridgeWerkstuk[];
}

export interface ImportResult {
  ordersImported: number;
  itemsImported: number;
  clientsTouched: number;
}

/**
 * Import (upsert) the sample QBridge export into our database.
 *
 * @param supabase A Supabase client with write access. In the demo this is the
 *   service-role client created by `scripts/qbridge-import.ts`.
 */
export async function importOrdersFromQbridge(
  supabase: SupabaseClient,
): Promise<ImportResult> {
  const data = exportData as { orders: QbridgeOrder[] };
  let itemsImported = 0;
  const clientIds = new Set<string>();

  for (const qb of data.orders) {
    // 1. Ensure the client exists (match on client_number; create if missing).
    const clientId = await ensureClient(supabase, qb.klant);
    clientIds.add(clientId);

    // 2. Upsert the order, keyed by its unique order_number.
    const status = STATUS_MAP[qb.status.toLowerCase()] ?? "new";
    const { data: order, error } = await supabase
      .from("orders")
      .upsert(
        {
          order_number: qb.opdrachtnummer,
          client_id: clientId,
          status,
          received_date: qb.binnen,
          due_date: qb.retour,
          route: qb.route,
          location: qb.locatie,
          total_amount: qb.totaal,
          notes: qb.medewerker ? `Medewerker (QBridge): ${qb.medewerker}` : null,
        },
        { onConflict: "order_number" },
      )
      .select()
      .single();

    if (error || !order) {
      throw new Error(
        `Failed to upsert order ${qb.opdrachtnummer}: ${error?.message}`,
      );
    }

    // 3. Replace the order's items (delete + insert keeps the import idempotent).
    await supabase.from("order_items").delete().eq("order_id", order.id);
    if (qb.werkstukken.length > 0) {
      const { error: itemErr } = await supabase.from("order_items").insert(
        qb.werkstukken.map((w) => ({
          order_id: order.id,
          description: w.omschrijving,
          tariff_code: w.tarief,
          quantity: w.aantal,
          amount: w.bedrag,
        })),
      );
      if (itemErr) throw itemErr;
      itemsImported += qb.werkstukken.length;
    }
  }

  return {
    ordersImported: data.orders.length,
    itemsImported,
    clientsTouched: clientIds.size,
  };
}

/** Find a client by client_number, or create a minimal one from the export. */
async function ensureClient(
  supabase: SupabaseClient,
  klant: QbridgeOrder["klant"],
): Promise<string> {
  const { data: existing } = await supabase
    .from("clients")
    .select("id")
    .eq("client_number", klant.klantnummer)
    .maybeSingle();

  if (existing) return existing.id;

  const { data: created, error } = await supabase
    .from("clients")
    .insert({
      client_number: klant.klantnummer,
      practice_name: klant.praktijknaam,
      city: klant.plaats,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(`Failed to create client ${klant.klantnummer}`);
  }
  return created.id;
}
