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
  const staffId = await ensureUser("wouter@uniquemetal.demo", "Wouter Jansen");
  const adminId = await ensureUser("admin@uniquemetal.demo", "Karin (Beheer)");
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
    { id: staffId, full_name: "Wouter Jansen", role: "staff" },
    { id: adminId, full_name: "Karin (Beheer)", role: "admin" },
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
  // 6. Orders across ALL six statuses (so every board column is populated)
  // -------------------------------------------------------------------------
  type SeedOrder = {
    n: string;
    client_id: string;
    status: string;
    assigned_to: string | null;
    received: number;
    due: number;
    route: string;
    location: string;
    total: number;
    notes: string | null;
  };

  const seedOrders: SeedOrder[] = [
    o("W-25001", dentallux.id, "new", null, -1, 6, "Noord", "Vak A1", 145.0, "Spoed: patiënt komt vrijdag."),
    o("W-25002", digidenture.id, "new", null, 0, 8, "Midden", "Vak A2", 89.5, null),
    o("W-25003", dentallux.id, "designing", staffId, -2, 5, "Noord", "CAD-1", 320.0, "Wax-up goedgekeurd door tandarts."),
    o("W-25004", goedegebuure.id, "designing", staffId, -3, 4, "Noord", "CAD-2", 210.0, null),
    o("W-25005", digidenture.id, "designing", null, -2, 7, "Midden", "CAD-1", 175.0, null),
    o("W-25006", dentallux.id, "printing", staffId, -4, 3, "Noord", "Printer 1", 260.0, "Resin: dental model grijs."),
    o("W-25007", goedegebuure.id, "printing", staffId, -5, 2, "Noord", "Printer 2", 95.0, null),
    o("W-25008", dentallux.id, "finishing", staffId, -6, 1, "Noord", "Afwerkbank", 430.0, "Polijsten + glazuur."),
    o("W-25009", digidenture.id, "finishing", staffId, -7, 1, "Midden", "Afwerkbank", 150.0, null),
    o("W-25010", dentallux.id, "finished", staffId, -10, -1, "Noord", "Uitgifte", 510.0, "Klaar voor verzending."),
    o("W-25011", goedegebuure.id, "finished", staffId, -12, -3, "Noord", "Uitgifte", 88.0, null),
    o("W-25012", digidenture.id, "finished", staffId, -9, -2, "Midden", "Uitgifte", 240.0, null),
    o("W-25013", dentallux.id, "on_hold", staffId, -3, 4, "Noord", "Wacht", 195.0, "Wacht op nieuwe scan — beet onduidelijk."),
    o("W-25014", digidenture.id, "on_hold", null, -1, 9, "Midden", "Wacht", 130.0, "Tarief nog te bevestigen met praktijk."),
  ];

  function o(
    n: string,
    client_id: string,
    status: string,
    assigned_to: string | null,
    received: number,
    due: number,
    route: string,
    location: string,
    total: number,
    notes: string | null,
  ): SeedOrder {
    return { n, client_id, status, assigned_to, received, due, route, location, total, notes };
  }

  const { data: orders, error: orderErr } = await supabase
    .from("orders")
    .insert(
      seedOrders.map((s) => ({
        order_number: s.n,
        client_id: s.client_id,
        status: s.status,
        assigned_to: s.assigned_to,
        received_date: isoDaysFromNow(s.received),
        due_date: isoDaysFromNow(s.due),
        route: s.route,
        location: s.location,
        total_amount: s.total,
        notes: s.notes,
      })),
    )
    .select();
  if (orderErr) throw orderErr;
  const byNumber = (n: string) => orders!.find((x) => x.order_number === n)!;
  console.log(`✓ Inserted ${orders!.length} orders across all statuses`);

  // -------------------------------------------------------------------------
  // 7. Order items (Werkstukken)
  // -------------------------------------------------------------------------
  await supabase.from("order_items").insert([
    { order_id: byNumber("W-25003").id, description: "Kroon volledig zirkonia, element 36", tariff_code: "T-110", quantity: 1, amount: 180.0 },
    { order_id: byNumber("W-25003").id, description: "Diagnostische wax-up", tariff_code: "T-021", quantity: 1, amount: 140.0 },
    { order_id: byNumber("W-25006").id, description: "Studiemodel print", tariff_code: "T-205", quantity: 2, amount: 130.0 },
    { order_id: byNumber("W-25008").id, description: "Brug 3-delig, element 24-26", tariff_code: "T-130", quantity: 1, amount: 430.0 },
    { order_id: byNumber("W-25010").id, description: "Frame onderkaak, CoCr", tariff_code: "T-300", quantity: 1, amount: 510.0 },
    { order_id: byNumber("W-25001").id, description: "Kroon e.max, element 11", tariff_code: "T-115", quantity: 1, amount: 145.0 },
  ]);
  console.log("✓ Order items added");

  // -------------------------------------------------------------------------
  // 8. Special requirements (per order)
  // -------------------------------------------------------------------------
  await supabase.from("special_requirements").insert([
    { order_id: byNumber("W-25008").id, text: "Kleur A2, mat afwerken op verzoek patiënt." },
    { order_id: byNumber("W-25003").id, text: "Contactpunt mesiaal iets ruimer i.v.m. flossen." },
    { order_id: byNumber("W-25013").id, text: "Niet starten voordat nieuwe scan binnen is." },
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
  console.log("  • Admin:  admin@uniquemetal.demo");
  console.log("  • Client: balie@dentallux.demo\n");
}

// A UUID that will never match a real row — used for "delete everything".
const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

main().catch((err) => {
  console.error("\n❌ Seed failed:", err);
  process.exit(1);
});
