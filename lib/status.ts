/**
 * Central status model for LabFlow orders.
 *
 * This is the single source of truth for:
 *  - the order status values (must match the Postgres enum `order_status`)
 *  - their Dutch labels (shown in the UI)
 *  - their colors (used everywhere a status appears, so it stays consistent)
 *
 * IMPORTANT (Tailwind v4): the color classes below are written as *complete
 * literal strings*. Tailwind scans source files for class names as plain text,
 * so we must never build them dynamically (e.g. `bg-${color}-500`) or they get
 * purged from the production CSS. Add new statuses by copying a whole block.
 */

export const ORDER_STATUSES = [
  "new",
  "designing",
  "printing",
  "finishing",
  "finished",
  "on_hold",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface StatusConfig {
  /** Postgres enum value */
  value: OrderStatus;
  /** Dutch label shown in the UI */
  label: string;
  /** English label (for our reference / tooltips) */
  english: string;
  /** Classes for the solid status pill (background + text) */
  pill: string;
  /** Classes for a small colored dot (legends, compact rows) */
  dot: string;
  /** Background tint for a board column body */
  columnBg: string;
  /** Top accent bar / header color for a board column */
  columnAccent: string;
  /** Text color for the column header label */
  columnText: string;
}

export const STATUS_CONFIG: Record<OrderStatus, StatusConfig> = {
  new: {
    value: "new",
    label: "Nieuw",
    english: "New",
    pill: "bg-slate-500 text-white",
    dot: "bg-slate-500",
    columnBg: "bg-slate-50",
    columnAccent: "bg-slate-400",
    columnText: "text-slate-700",
  },
  designing: {
    value: "designing",
    label: "Ontwerpen",
    english: "Designing",
    pill: "bg-amber-400 text-amber-950",
    dot: "bg-amber-400",
    columnBg: "bg-amber-50",
    columnAccent: "bg-amber-400",
    columnText: "text-amber-700",
  },
  printing: {
    value: "printing",
    label: "Printen",
    english: "Printing",
    pill: "bg-blue-500 text-white",
    dot: "bg-blue-500",
    columnBg: "bg-blue-50",
    columnAccent: "bg-blue-500",
    columnText: "text-blue-700",
  },
  finishing: {
    value: "finishing",
    label: "Afwerken",
    english: "Finishing",
    pill: "bg-purple-500 text-white",
    dot: "bg-purple-500",
    columnBg: "bg-purple-50",
    columnAccent: "bg-purple-500",
    columnText: "text-purple-700",
  },
  finished: {
    value: "finished",
    label: "Gereed",
    english: "Finished",
    pill: "bg-emerald-500 text-white",
    dot: "bg-emerald-500",
    columnBg: "bg-emerald-50",
    columnAccent: "bg-emerald-500",
    columnText: "text-emerald-700",
  },
  on_hold: {
    value: "on_hold",
    label: "Wacht / Probleem",
    english: "On hold",
    pill: "bg-red-500 text-white",
    dot: "bg-red-500",
    columnBg: "bg-red-50",
    columnAccent: "bg-red-500",
    columnText: "text-red-700",
  },
};

/** Ordered list of status configs — use this to render board columns left→right. */
export const STATUS_LIST: StatusConfig[] = ORDER_STATUSES.map(
  (s) => STATUS_CONFIG[s],
);

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}
