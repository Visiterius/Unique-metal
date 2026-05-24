import { nl, formatEuro } from "@/lib/i18n/nl";
import type { OrderItem } from "@/lib/types";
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

/** The order's workpieces (Werkstukken). */
export function ItemsTable({ items }: { items: OrderItem[] }) {
  const total = items.reduce((sum, i) => sum + (i.amount ?? 0), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{nl.order.items}</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{nl.order.noItems}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{nl.order.itemDescription}</TableHead>
                <TableHead className="w-20">{nl.order.tariff}</TableHead>
                <TableHead className="w-16 text-right">
                  {nl.order.quantity}
                </TableHead>
                <TableHead className="w-24 text-right">
                  {nl.order.amount}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    {item.description}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.tariff_code ?? nl.common.none}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {item.quantity}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatEuro(item.amount)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell colSpan={3} className="text-right font-semibold">
                  {nl.order.total}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatEuro(total)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
