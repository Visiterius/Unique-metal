import { redirect } from "next/navigation";
import { requireSession, homePathForRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nl, formatEuro } from "@/lib/i18n/nl";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/status";
import {
  StatCard,
  StatusBars,
  MonthlyBars,
  RevenueBars,
} from "@/components/dashboard/charts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

type OrderRow = {
  id: string;
  status: OrderStatus;
  total_amount: number | null;
  received_date: string | null;
  created_at: string;
  client_id: string;
  approval: "pending" | "accepted" | "denied";
};
type ClientRow = {
  id: string;
  practice_name: string;
  city: string | null;
  contact_name: string | null;
};

export default async function DashboardPage() {
  const { profile } = await requireSession();
  // Director-only view (Karen Kuil).
  if (profile?.role !== "admin") redirect(homePathForRole(profile));

  const supabase = await createClient();
  const [{ data: ordersData }, { data: clientsData }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, status, total_amount, received_date, created_at, client_id, approval",
      ),
    supabase.from("clients").select("id, practice_name, city, contact_name"),
  ]);

  const orders = (ordersData ?? []) as OrderRow[];
  const clients = (clientsData ?? []) as ClientRow[];

  // Revenue counts everything except denied requests.
  const billable = orders.filter((o) => o.approval !== "denied");

  // ---- KPIs ----
  const totalOrders = orders.length;
  const finishedOrders = orders.filter((o) => o.status === "finished").length;
  const openOrders = billable.filter((o) => o.status !== "finished").length;
  const totalRevenue = billable.reduce((s, o) => s + (o.total_amount ?? 0), 0);

  // ---- Orders per status ----
  const counts = Object.fromEntries(
    ORDER_STATUSES.map((s) => [s, 0]),
  ) as Record<OrderStatus, number>;
  for (const o of orders) counts[o.status] = (counts[o.status] ?? 0) + 1;

  // ---- Orders per month (last 6 months) ----
  const months: { label: string; value: number; key: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: new Intl.DateTimeFormat("nl-NL", { month: "short" }).format(d),
      value: 0,
    });
  }
  for (const o of orders) {
    const d = new Date(o.received_date ?? o.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const bucket = months.find((m) => m.key === key);
    if (bucket) bucket.value += 1;
  }

  // ---- Revenue + order count per client ----
  const byClient = new Map<string, { revenue: number; orders: number }>();
  for (const o of billable) {
    const cur = byClient.get(o.client_id) ?? { revenue: 0, orders: 0 };
    cur.revenue += o.total_amount ?? 0;
    cur.orders += 1;
    byClient.set(o.client_id, cur);
  }
  const clientRows = clients
    .map((c) => ({
      ...c,
      orders: byClient.get(c.id)?.orders ?? 0,
      revenue: byClient.get(c.id)?.revenue ?? 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const activeClients = clientRows.filter((c) => c.orders > 0).length;
  const revenueData = clientRows
    .filter((c) => c.revenue > 0)
    .map((c) => ({ label: c.practice_name, value: c.revenue }));

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">
          {nl.dashboard.title}
        </h1>
        <p className="text-sm text-muted-foreground">{nl.dashboard.subtitle}</p>
      </div>

      {/* KPI cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={nl.dashboard.totalOrders} value={String(totalOrders)} />
        <StatCard
          label={nl.dashboard.finishedOrders}
          value={String(finishedOrders)}
          sub={`${openOrders} ${nl.dashboard.openOrders.toLowerCase()}`}
        />
        <StatCard
          label={nl.dashboard.totalRevenue}
          value={formatEuro(totalRevenue)}
        />
        <StatCard
          label={nl.dashboard.activeClients}
          value={String(activeClients)}
        />
      </div>

      {/* Charts */}
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <StatusBars counts={counts} />
        <MonthlyBars data={months.map(({ label, value }) => ({ label, value }))} />
      </div>
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <RevenueBars data={revenueData} />

        {/* Client list */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {nl.dashboard.clientList}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{nl.order.client}</TableHead>
                  <TableHead>{nl.dashboard.city}</TableHead>
                  <TableHead className="text-right">
                    {nl.dashboard.orders}
                  </TableHead>
                  <TableHead className="text-right">
                    {nl.dashboard.revenue}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientRows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">
                      {c.practice_name}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.city ?? nl.common.none}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {c.orders}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatEuro(c.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
