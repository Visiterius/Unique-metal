/**
 * Price list — Prijslijst 2026 (Unique Metal 3D Printing B.V.).
 *
 * Single source of truth for prices used in the client request form. All prices
 * are in euros and **incl. BTW, excl. verzendkosten** (per the price sheet).
 *
 * Used by components/portal/new-request.tsx to show a live total and to build
 * the order's workpiece lines (order_items).
 */

export interface PriceOption {
  id: string;
  label: string; // Dutch label shown to the client
  price: number; // euro, incl. BTW
  lead?: string; // delivery time (Dutch)
  tariff: string; // tariff code stored on the order item
  perElement?: boolean; // price is per element (×quantity)
  perJaw?: boolean; // price is per jaw — both jaws = 2× (e.g. a frame per jaw)
}

/** Main work types for a normal (non-repair) request. Pick one. */
export const WORK_TYPES: PriceOption[] = [
  {
    id: "frame_incl",
    label: "Frame incl. design en afwerken op hoogglans",
    price: 159.0,
    lead: "5 werkdagen",
    tariff: "FRM-1",
    perJaw: true,
  },
  {
    id: "frame_excl",
    label: "Frame excl. design, incl. afwerken op hoogglans",
    price: 134.0,
    lead: "5 werkdagen",
    tariff: "FRM-2",
    perJaw: true,
  },
  {
    id: "raster",
    label: "Raster",
    price: 134.0,
    lead: "5 werkdagen",
    tariff: "RAS",
    perJaw: true,
  },
  {
    id: "crown_bridge",
    label: "Kronen en bruggen CoCr (per element)",
    price: 14.95,
    lead: "2 werkdagen",
    tariff: "CB-CoCr",
    perElement: true,
  },
];

/** Optional add-ons (checkboxes) for a normal request. */
export const EXTRAS: PriceOption[] = [
  {
    id: "backing",
    label: "Backing / kauwvlak",
    price: 25.0,
    tariff: "BACK",
    perJaw: true,
  },
  {
    id: "print_model",
    label: "Model printen",
    price: 17.5,
    lead: "—",
    tariff: "PRINT",
  },
];

/** Repair tiers. Pick one when the request is a reparatie. */
export const REPAIR_TYPES: PriceOption[] = [
  {
    id: "simple",
    label: "Eenvoudige reparatie (alleen lassen)",
    price: 59.0,
    lead: "zelfde dag retour",
    tariff: "REP-S",
  },
  {
    id: "major",
    label: "Grote reparatie",
    price: 69.0,
    lead: "2 werkdagen",
    tariff: "REP-G",
  },
];

/** Shipping cost per shipment (excluded from the order total, shown separately). */
export const SHIPPING_COST = 12.5;

export const COMPANY = {
  name: "Unique Metal 3D Printing B.V.",
  address: "De Fliert 37",
  postcode: "3791 PV",
  city: "Achterveld",
  priceNote: "Prijzen zijn inclusief BTW en exclusief verzendkosten.",
};

export interface PriceLine {
  description: string;
  tariff: string;
  quantity: number;
  unitAmount: number;
  amount: number; // quantity * unitAmount
}

export interface RequestSelection {
  isRepair: boolean;
  workTypeId?: string;
  elements?: number; // for crown_bridge
  backing?: boolean;
  printModel?: boolean;
  repairTypeId?: string;
  upperJaw?: boolean;
  lowerJaw?: boolean;
}

function find(list: PriceOption[], id?: string): PriceOption | undefined {
  return list.find((o) => o.id === id);
}

/**
 * Turn a selection into priced order lines. Each line becomes an `order_items`
 * row; the sum is the order total. Returns [] until enough is selected.
 */
export function buildPriceLines(sel: RequestSelection): PriceLine[] {
  const lines: PriceLine[] = [];

  if (sel.isRepair) {
    const repair = find(REPAIR_TYPES, sel.repairTypeId);
    if (repair) {
      lines.push({
        description: repair.label,
        tariff: repair.tariff,
        quantity: 1,
        unitAmount: repair.price,
        amount: repair.price,
      });
    }
    return lines;
  }

  // Frames/raster (and backing) are priced per jaw: both jaws = two pieces = 2×.
  const jawCount = (sel.upperJaw ? 1 : 0) + (sel.lowerJaw ? 1 : 0) || 1;

  const work = find(WORK_TYPES, sel.workTypeId);
  if (work) {
    let qty = 1;
    if (work.perElement) qty = Math.max(1, sel.elements ?? 1);
    else if (work.perJaw) qty = jawCount;

    const bothJaws = work.perJaw && jawCount === 2;
    lines.push({
      description: bothJaws
        ? `${work.label} (boven- en onderkaak)`
        : work.label,
      tariff: work.tariff,
      quantity: qty,
      unitAmount: work.price,
      amount: +(work.price * qty).toFixed(2),
    });
  }

  if (sel.backing) {
    const ex = find(EXTRAS, "backing")!;
    const qty = ex.perJaw ? jawCount : 1;
    lines.push({
      description: ex.label,
      tariff: ex.tariff,
      quantity: qty,
      unitAmount: ex.price,
      amount: +(ex.price * qty).toFixed(2),
    });
  }
  if (sel.printModel) {
    const ex = find(EXTRAS, "print_model")!;
    lines.push({
      description: ex.label,
      tariff: ex.tariff,
      quantity: 1,
      unitAmount: ex.price,
      amount: ex.price,
    });
  }

  return lines;
}

export function linesTotal(lines: PriceLine[]): number {
  return +lines.reduce((sum, l) => sum + l.amount, 0).toFixed(2);
}

/** A short human label for the jaw selection (for notes / requirements). */
export function jawLabel(sel: RequestSelection): string | null {
  if (sel.upperJaw && sel.lowerJaw) return "Boven- en onderkaak";
  if (sel.upperJaw) return "Bovenkaak";
  if (sel.lowerJaw) return "Onderkaak";
  return null;
}
