/**
 * LabFlow seed script.
 *
 * Run with:  npm run seed
 *
 * It uses the Supabase SERVICE ROLE key (full admin, server-side only) to:
 *   1. create demo auth accounts (staff, admin, client)
 *   2. wipe + insert demo clients, preferences, orders, items, requirements, chat
 *   3. upload a sample .stl to Storage and attach it to an order
 *
 * Safe to re-run: it resets the demo data each time.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { generateMolarStl } from "./stl";

// Load .env.local (where the user puts their keys).
config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "\n❌ Missing env vars. Make sure .env.local has NEXT_PUBLIC_SUPABASE_URL " +
      "and SUPABASE_SERVICE_ROLE_KEY set (see .env.example).\n",
  );
  process.exit(1);
}

// Admin client — bypasses RLS. NEVER use the service key in the browser.
const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_PASSWORD = "demo1234";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create an auth user, or return the existing one. Always sets the password. */
async function ensureUser(
  email: string,
  fullName: string,
): Promise<string> {
  const { data: created, error } = await supabase.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (created?.user) return created.user.id;

  // Already exists → find it and reset the password so login is predictable.
  if (error && !/already/i.test(error.message)) throw error;

  const { data: list } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const existing = list.users.find((u) => u.email === email);
  if (!existing) throw new Error(`Could not create or find user ${email}`);

  await supabase.auth.admin.updateUserById(existing.id, {
    password: DEMO_PASSWORD,
    user_metadata: { full_name: fullName },
  });
  return existing.id;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

async function main() {
  console.log("🌱 Seeding LabFlow demo data…\n");

  // -------------------------------------------------------------------------
  // 1. Demo accounts
  // -------------------------------------------------------------------------
  const staffId = await ensureUser("wouter@uniquemetal.demo", "Wouter");
  const adminId = await ensureUser("karen@uniquemetal.demo", "Karen Kuil");
  const clientUserId = await ensureUser(
    "balie@dentallux.demo",
    "Balie Dentallux",
  );
  console.log("✓ Demo accounts ready");

  // -------------------------------------------------------------------------
  // 2. Wipe existing demo data (cascades remove orders/items/etc.)
  // -------------------------------------------------------------------------
  // Delete order-level rows first is unnecessary thanks to ON DELETE CASCADE
  // from clients → orders → items/messages/etc., but we clear preferences and
  // clients explicitly for clarity.
  await supabase.from("client_preferences").delete().neq("id", ZERO_UUID);
  await supabase.from("clients").delete().neq("id", ZERO_UUID);
  console.log("✓ Cleared previous demo data");

  // -------------------------------------------------------------------------
  // 3. Clients (Klanten)
  // -------------------------------------------------------------------------
  const { data: clients, error: clientErr } = await supabase
    .from("clients")
    .insert([
      {
        practice_name: "Dentallux",
        contact_name: "Dr. M. de Vries",
        address: "Tandartsstraat 12",
        postcode: "1011 AB",
        city: "Amsterdam",
        phone: "020-1234567",
        email: "balie@dentallux.demo",
        client_number: "K-1001",
      },
      {
        practice_name: "Digidenture",
        contact_name: "Dr. S. Bakker",
        address: "Scanlaan 4",
        postcode: "3511 CD",
        city: "Utrecht",
        phone: "030-7654321",
        email: "info@digidenture.demo",
        client_number: "K-1002",
      },
      {
        practice_name: "Goedegebuure Tandtechniek",
        contact_name: "P. Goedegebuure",
        address: "Kroonweg 88",
        postcode: "9712 EF",
        city: "Groningen",
        phone: "050-2223344",
        email: "info@goedegebuure.demo",
        client_number: "K-1003",
      },
    ])
    .select();
  if (clientErr) throw clientErr;

  const dentallux = clients!.find((c) => c.practice_name === "Dentallux")!;
  const digidenture = clients!.find((c) => c.practice_name === "Digidenture")!;
  const goedegebuure = clients!.find(
    (c) => c.practice_name === "Goedegebuure Tandtechniek",
  )!;
  console.log(`✓ Inserted ${clients!.length} clients`);

  // -------------------------------------------------------------------------
  // 4. Profiles — set roles + link the client user to Dentallux
  // -------------------------------------------------------------------------
  await supabase.from("profiles").upsert([
    { id: staffId, full_name: "Wouter", role: "staff" },
    { id: adminId, full_name: "Karen Kuil", role: "admin" },
    {
      id: clientUserId,
      full_name: "Balie Dentallux",
      role: "client",
      client_id: dentallux.id,
    },
  ]);
  console.log("✓ Profiles + roles set");

  // -------------------------------------------------------------------------
  // 5. Client preferences — the "box of notes on the bench" for Dentallux
  // -------------------------------------------------------------------------
  await supabase.from("client_preferences").insert([
    {
      client_id: dentallux.id,
      category: "occlusie",
      note: "Voorkeur voor lichte occlusale contacten.",
      created_by: staffId,
    },
    {
      client_id: dentallux.id,
      category: "frame",
      note: "Altijd extra retentie op RPD-klemmen.",
      created_by: staffId,
    },
    {
      client_id: dentallux.id,
      category: "marge",
      note: "Marges iets supragingivaal afwerken.",
      created_by: staffId,
    },
  ]);
  console.log("✓ Client preferences (Dentallux) added");

  // -------------------------------------------------------------------------
  // 6. Orders — real prices from Prijslijst 2026
  // -------------------------------------------------------------------------
  type Item = {
    description: string;
    tariff_code: string;
    quantity: number;
    amount: number;
  };
  // Item builders priced from the real price list.
  const ITEMS = {
    frameIncl: (): Item => ({ description: "Frame incl. design en afwerken op hoogglans", tariff_code: "FRM-1", quantity: 1, amount: 159.0 }),
    frameExcl: (): Item => ({ description: "Frame excl. design, incl. afwerken op hoogglans", tariff_code: "FRM-2", quantity: 1, amount: 134.0 }),
    raster: (): Item => ({ description: "Raster", tariff_code: "RAS", quantity: 1, amount: 134.0 }),
    crown: (q: number): Item => ({ description: "Kronen en bruggen CoCr", tariff_code: "CB-CoCr", quantity: q, amount: +(14.95 * q).toFixed(2) }),
    printModel: (): Item => ({ description: "Model printen", tariff_code: "PRINT", quantity: 1, amount: 17.5 }),
    backing: (): Item => ({ description: "Backing / kauwvlak", tariff_code: "BACK", quantity: 1, amount: 25.0 }),
    repairSimple: (): Item => ({ description: "Eenvoudige reparatie (alleen lassen)", tariff_code: "REP-S", quantity: 1, amount: 59.0 }),
    repairMajor: (): Item => ({ description: "Grote reparatie", tariff_code: "REP-G", quantity: 1, amount: 69.0 }),
  };

  type OrderInsert = {
    order_number: string;
    client_id: string;
    status: string;
    assigned_to: string | null;
    received_date: string;
    due_date: string | null;
    route: string | null;
    location: string | null;
    total_amount: number;
    notes: string | null;
    is_repair: boolean;
    approval: string;
    repair_type: string | null;
  };

  const ordersToInsert: OrderInsert[] = [];
  const itemsByNumber = new Map<string, Item[]>();
  const sum = (items: Item[]) =>
    +items.reduce((s, i) => s + i.amount, 0).toFixed(2);

  function isoInMonth(monthsAgo: number, day: number): string {
    const d = new Date();
    d.setMonth(d.getMonth() - monthsAgo, day);
    return d.toISOString().slice(0, 10);
  }

  function addOrder(spec: {
    n: string;
    client_id: string;
    status: string;
    assigned_to?: string | null;
    received: string;
    due?: string | null;
    route?: string | null;
    location?: string | null;
    notes?: string | null;
    is_repair?: boolean;
    approval?: string;
    repair_type?: string | null;
    items: Item[];
  }) {
    ordersToInsert.push({
      order_number: spec.n,
      client_id: spec.client_id,
      status: spec.status,
      assigned_to: spec.assigned_to ?? null,
      received_date: spec.received,
      due_date: spec.due ?? null,
      route: spec.route ?? null,
      location: spec.location ?? null,
      total_amount: sum(spec.items),
      notes: spec.notes ?? null,
      is_repair: spec.is_repair ?? false,
      approval: spec.approval ?? "accepted",
      repair_type: spec.repair_type ?? null,
    });
    itemsByNumber.set(spec.n, spec.items);
  }

  // ---- Anchor orders: recent, one per board column, plus repairs + pending ---
  addOrder({ n: "W-25001", client_id: dentallux.id, status: "new", received: isoDaysFromNow(-1), due: isoDaysFromNow(6), route: "Noord", location: "Vak A1", notes: "Spoed: patiënt komt vrijdag.", items: [ITEMS.crown(3)] });
  addOrder({ n: "W-25002", client_id: digidenture.id, status: "new", received: isoDaysFromNow(0), due: isoDaysFromNow(8), route: "Midden", location: "Vak A2", items: [ITEMS.printModel()] });
  // W-25003 is the rich demo order (STL + chat + special requirements).
  addOrder({ n: "W-25003", client_id: dentallux.id, status: "designing", assigned_to: staffId, received: isoDaysFromNow(-2), due: isoDaysFromNow(5), route: "Noord", location: "CAD-1", notes: "Wax-up goedgekeurd door tandarts.", items: [ITEMS.frameIncl(), ITEMS.backing()] });
  addOrder({ n: "W-25004", client_id: goedegebuure.id, status: "designing", assigned_to: staffId, received: isoDaysFromNow(-3), due: isoDaysFromNow(4), route: "Noord", location: "CAD-2", items: [ITEMS.raster()] });
  addOrder({ n: "W-25005", client_id: digidenture.id, status: "printing", assigned_to: staffId, received: isoDaysFromNow(-4), due: isoDaysFromNow(3), route: "Midden", location: "Printer 1", notes: "Resin: dental model grijs.", items: [ITEMS.printModel(), ITEMS.crown(2)] });
  addOrder({ n: "W-25006", client_id: goedegebuure.id, status: "printing", assigned_to: staffId, received: isoDaysFromNow(-5), due: isoDaysFromNow(2), route: "Noord", location: "Printer 2", items: [ITEMS.frameExcl()] });
  addOrder({ n: "W-25007", client_id: dentallux.id, status: "finishing", assigned_to: staffId, received: isoDaysFromNow(-6), due: isoDaysFromNow(1), route: "Noord", location: "Afwerkbank", notes: "Polijsten + glazuur.", items: [ITEMS.crown(3)] });
  addOrder({ n: "W-25008", client_id: digidenture.id, status: "finishing", assigned_to: staffId, received: isoDaysFromNow(-7), due: isoDaysFromNow(1), route: "Midden", location: "Afwerkbank", items: [ITEMS.frameIncl()] });
  addOrder({ n: "W-25009", client_id: dentallux.id, status: "finished", assigned_to: staffId, received: isoDaysFromNow(-10), due: isoDaysFromNow(-1), route: "Noord", location: "Uitgifte", notes: "Klaar voor verzending.", items: [ITEMS.frameExcl(), ITEMS.backing()] });
  addOrder({ n: "W-25010", client_id: goedegebuure.id, status: "finished", assigned_to: staffId, received: isoDaysFromNow(-12), due: isoDaysFromNow(-3), route: "Noord", location: "Uitgifte", items: [ITEMS.crown(2)] });
  addOrder({ n: "W-25011", client_id: dentallux.id, status: "on_hold", assigned_to: staffId, received: isoDaysFromNow(-3), due: isoDaysFromNow(4), route: "Noord", location: "Wacht", notes: "Wacht op nieuwe scan — beet onduidelijk.", items: [ITEMS.frameIncl()] });
  addOrder({ n: "W-25012", client_id: digidenture.id, status: "on_hold", received: isoDaysFromNow(-1), due: isoDaysFromNow(9), route: "Midden", location: "Wacht", notes: "Tarief nog te bevestigen met praktijk.", items: [ITEMS.raster()] });

  // Reparations (separate board section, no STL files).
  addOrder({ n: "REP-25001", client_id: dentallux.id, status: "finishing", assigned_to: staffId, received: isoDaysFromNow(-1), due: isoDaysFromNow(0), route: "Noord", location: "Reparatie", is_repair: true, repair_type: "major", notes: "Frame gebroken t.h.v. klem.", items: [ITEMS.repairMajor()] });
  addOrder({ n: "REP-25002", client_id: goedegebuure.id, status: "finished", assigned_to: staffId, received: isoDaysFromNow(-4), due: isoDaysFromNow(-4), route: "Noord", location: "Uitgifte", is_repair: true, repair_type: "simple", items: [ITEMS.repairSimple()] });
  addOrder({ n: "REP-25003", client_id: digidenture.id, status: "new", received: isoDaysFromNow(0), due: isoDaysFromNow(0), route: "Midden", location: "Reparatie", is_repair: true, repair_type: "simple", notes: "Las loszittend klemmetje.", items: [ITEMS.repairSimple()] });

  // Pending client requests (submitted via portal — awaiting accept/deny).
  addOrder({ n: "WEB-100001", client_id: dentallux.id, status: "new", received: isoDaysFromNow(0), approval: "pending", notes: "Aanvraag via portaal: frame onderkaak.", items: [ITEMS.frameIncl()] });
  addOrder({ n: "WEB-100002", client_id: digidenture.id, status: "new", approval: "pending", received: isoDaysFromNow(0), is_repair: true, repair_type: "major", notes: "Aanvraag via portaal: reparatie.", items: [ITEMS.repairMajor()] });

  // ---- Historical orders spread over the past months (for the charts) -------
  const histClients = [dentallux.id, digidenture.id, goedegebuure.id];
  const histMakers: (() => Item[])[] = [
    () => [ITEMS.frameIncl()],
    () => [ITEMS.frameExcl(), ITEMS.backing()],
    () => [ITEMS.raster()],
    () => [ITEMS.crown(2)],
    () => [ITEMS.crown(1), ITEMS.printModel()],
    () => [ITEMS.frameIncl(), ITEMS.printModel()],
  ];
  let hist = 0;
  const perMonth = [4, 4, 5, 5, 6]; // monthsAgo 5,4,3,2,1 → upward trend
  perMonth.forEach((count, idx) => {
    const monthsAgo = 5 - idx;
    for (let k = 0; k < count; k++) {
      hist++;
      const n = `H-25${String(hist).padStart(3, "0")}`;
      const client = histClients[hist % histClients.length];
      const isRep = hist % 6 === 0;
      const items = isRep ? [ITEMS.repairSimple()] : histMakers[hist % histMakers.length]();
      const day = 3 + ((k * 5) % 24);
      addOrder({
        n,
        client_id: client,
        status: "finished",
        assigned_to: staffId,
        received: isoInMonth(monthsAgo, day),
        due: isoInMonth(monthsAgo, Math.min(28, day + 4)),
        route: "Noord",
        location: "Uitgifte",
        is_repair: isRep,
        repair_type: isRep ? "simple" : null,
        items,
      });
    }
  });

  const { data: orders, error: orderErr } = await supabase
    .from("orders")
    .insert(ordersToInsert)
    .select();
  if (orderErr) throw orderErr;
  const byNumber = (n: string) => orders!.find((x) => x.order_number === n)!;
  console.log(`✓ Inserted ${orders!.length} orders (incl. repairs + history)`);

  // -------------------------------------------------------------------------
  // 7. Order items (Werkstukken) — built from each order's priced lines
  // -------------------------------------------------------------------------
  const itemRows: (Item & { order_id: string })[] = [];
  for (const ord of orders!) {
    for (const it of itemsByNumber.get(ord.order_number) ?? []) {
      itemRows.push({ order_id: ord.id, ...it });
    }
  }
  await supabase.from("order_items").insert(itemRows);
  console.log(`✓ Inserted ${itemRows.length} order items`);

  // -------------------------------------------------------------------------
  // 8. Special requirements (per order)
  // -------------------------------------------------------------------------
  await supabase.from("special_requirements").insert([
    { order_id: byNumber("W-25007").id, text: "Kleur A2, mat afwerken op verzoek patiënt." },
    { order_id: byNumber("W-25003").id, text: "Contactpunt mesiaal iets ruimer i.v.m. flossen." },
    { order_id: byNumber("W-25003").id, text: "Kaak: Onderkaak" },
    { order_id: byNumber("W-25011").id, text: "Niet starten voordat nieuwe scan binnen is." },
  ]);
  console.log("✓ Special requirements added");

  // -------------------------------------------------------------------------
  // 9. Chat thread on one order
  // -------------------------------------------------------------------------
  await supabase.from("messages").insert([
    { order_id: byNumber("W-25003").id, author_id: clientUserId, body: "Hoi! Kunnen jullie de wax-up vandaag nog oppakken?" },
    { order_id: byNumber("W-25003").id, author_id: staffId, body: "Ja, we starten vanmiddag met het ontwerp. Wax-up is goedgekeurd." },
    { order_id: byNumber("W-25003").id, author_id: clientUserId, body: "Top, dank je wel!" },
  ]);
  console.log("✓ Sample chat thread added");

  // -------------------------------------------------------------------------
  // 10. Upload sample STL + attach to an order
  // -------------------------------------------------------------------------
  const stl = generateMolarStl();
  const stlPath = "seed/sample-molar.stl";
  const { error: upErr } = await supabase.storage
    .from("attachments")
    .upload(stlPath, stl, { contentType: "model/stl", upsert: true });
  if (upErr) throw upErr;

  await supabase.from("attachments").insert([
    {
      order_id: byNumber("W-25003").id,
      file_name: "scan_element_36.stl",
      file_type: "stl",
      storage_path: stlPath,
      size_bytes: stl.length,
      uploaded_by: clientUserId,
    },
    {
      order_id: byNumber("W-25003").id,
      file_name: "beetregistratie.dcm",
      file_type: "dcm",
      storage_path: "seed/placeholder.dcm",
      size_bytes: 524288,
      uploaded_by: clientUserId,
    },
  ]);
  console.log("✓ Sample STL uploaded + attached to W-25003");

  console.log("\n✅ Seed complete!\n");
  console.log("Demo logins (password for all: demo1234):");
  console.log("  • Staff:  wouter@uniquemetal.demo");
  console.log("  • Admin:  karen@uniquemetal.demo  (Karen Kuil — directie)");
  console.log("  • Client: balie@dentallux.demo\n");
}

// A UUID that will never match a real row — used for "delete everything".
const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

main().catch((err) => {
  console.error("\n❌ Seed failed:", err);
  process.exit(1);
});
