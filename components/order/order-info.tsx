import { nl, formatDate, formatEuro } from "@/lib/i18n/nl";
import type { Order, Client, Profile } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type OrderWithRelations = Order & {
  client: Client | null;
  assignee: Pick<Profile, "id" | "full_name"> | null;
};

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm">{value || nl.common.none}</dd>
    </div>
  );
}

/** Order header info: client, dates, employee, route, totals. */
export function OrderInfo({ order }: { order: OrderWithRelations }) {
  const c = order.client;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{c?.practice_name ?? nl.order.client}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
          <Field label={nl.order.client} value={c?.practice_name} />
          <Field label="Klantnr." value={c?.client_number} />
          <Field
            label={nl.order.assignedTo}
            value={order.assignee?.full_name ?? nl.order.unassigned}
          />
          <Field
            label={nl.order.receivedDate}
            value={formatDate(order.received_date)}
          />
          <Field label={nl.order.dueDate} value={formatDate(order.due_date)} />
          <Field label={nl.order.total} value={formatEuro(order.total_amount)} />
          <Field label={nl.order.route} value={order.route} />
          <Field label={nl.order.location} value={order.location} />
          <Field
            label="Contact"
            value={
              c?.contact_name
                ? `${c.contact_name}${c.phone ? ` · ${c.phone}` : ""}`
                : null
            }
          />
        </dl>

        {order.notes && (
          <div className="mt-4 rounded-lg bg-muted/50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {nl.order.notes}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{order.notes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
