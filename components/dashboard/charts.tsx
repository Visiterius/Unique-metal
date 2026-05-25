/**
 * Tiny presentational charts built with plain divs — no charting library, to
 * keep dependencies minimal. All are server components (no interactivity).
 */
import { STATUS_LIST, STATUS_CONFIG, type OrderStatus } from "@/lib/status";
import { nl, formatEuro } from "@/lib/i18n/nl";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

/** Vertical bars, one per status, colored with the status colors. */
export function StatusBars({
  counts,
}: {
  counts: Record<OrderStatus, number>;
}) {
  const max = Math.max(1, ...STATUS_LIST.map((s) => counts[s.value]));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {nl.dashboard.ordersPerStatus}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex h-44 items-end gap-2">
          {STATUS_LIST.map((s) => {
            const v = counts[s.value];
            return (
              <div key={s.value} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-medium tabular-nums">{v}</span>
                <div
                  className={cn("w-full rounded-t", STATUS_CONFIG[s.value].dot)}
                  style={{ height: `${(v / max) * 100}%`, minHeight: 4 }}
                />
                <span className="text-center text-[10px] leading-tight text-muted-foreground">
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

/** Vertical bars for a time series (orders per month). */
export function MonthlyBars({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {nl.dashboard.ordersPerMonth}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex h-44 items-end gap-2">
          {data.map((d) => (
            <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-xs font-medium tabular-nums">{d.value}</span>
              <div
                className="w-full rounded-t bg-foreground/80"
                style={{ height: `${(d.value / max) * 100}%`, minHeight: 4 }}
              />
              <span className="text-[10px] text-muted-foreground">{d.label}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/** Horizontal bars for revenue per client. */
export function RevenueBars({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {nl.dashboard.revenuePerClient}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{nl.dashboard.noData}</p>
        ) : (
          <div className="space-y-2.5">
            {data.map((d) => (
              <div key={d.label}>
                <div className="mb-0.5 flex justify-between text-xs">
                  <span className="truncate">{d.label}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatEuro(d.value)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${(d.value / max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
