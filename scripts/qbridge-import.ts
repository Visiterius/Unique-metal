/**
 * Demo runner for the QBridge stub importer.
 *
 * Run with:  npm run qbridge:import
 *
 * Reads lib/integrations/qbridge/sample-qbridge-export.json and upserts it into
 * the database using the service-role key. See importOrdersFromQbridge.ts for
 * the three real-world integration paths we'd choose between in production.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { importOrdersFromQbridge } from "../lib/integrations/qbridge/importOrdersFromQbridge";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "\n❌ Missing env vars. Set NEXT_PUBLIC_SUPABASE_URL and " +
      "SUPABASE_SERVICE_ROLE_KEY in .env.local (see .env.example).\n",
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

importOrdersFromQbridge(supabase)
  .then((result) => {
    console.log("\n✅ QBridge import complete:");
    console.log(`   • ${result.ordersImported} orders`);
    console.log(`   • ${result.itemsImported} workpieces`);
    console.log(`   • ${result.clientsTouched} clients touched\n`);
  })
  .catch((err) => {
    console.error("\n❌ QBridge import failed:", err);
    process.exit(1);
  });
