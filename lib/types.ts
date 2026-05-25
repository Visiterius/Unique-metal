/**
 * TypeScript shapes for our database rows.
 *
 * These mirror the SQL in `supabase/migrations/`. They are hand-written (rather
 * than generated) to keep the demo simple and readable. If the schema grows, you
 * can switch to `supabase gen types typescript` to auto-generate these.
 */
import type { OrderStatus } from "@/lib/status";

export type UserRole = "admin" | "staff" | "client";

export type AttachmentType = "stl" | "dcm" | "image" | "other";

export type ApprovalStatus = "pending" | "accepted" | "denied";

export type RepairType = "simple" | "major";

export interface Profile {
  id: string;
  full_name: string | null;
  role: UserRole;
  client_id: string | null;
  created_at: string;
}

export interface Client {
  id: string;
  practice_name: string;
  contact_name: string | null;
  address: string | null;
  postcode: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  client_number: string | null;
  created_at: string;
}

export interface ClientPreference {
  id: string;
  client_id: string;
  note: string;
  category: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  client_id: string;
  status: OrderStatus;
  assigned_to: string | null;
  received_date: string | null;
  due_date: string | null;
  route: string | null;
  location: string | null;
  total_amount: number | null;
  notes: string | null;
  is_repair: boolean;
  approval: ApprovalStatus;
  repair_type: RepairType | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  description: string;
  tariff_code: string | null;
  quantity: number;
  amount: number | null;
}

export interface SpecialRequirement {
  id: string;
  order_id: string;
  text: string;
  created_at: string;
}

export interface Attachment {
  id: string;
  order_id: string;
  file_name: string;
  file_type: AttachmentType;
  storage_path: string;
  size_bytes: number | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  order_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
  edited_at: string | null;
}

/** An order joined with the bits we usually need to render a card/row. */
export interface OrderWithClient extends Order {
  client: Pick<Client, "id" | "practice_name" | "client_number"> | null;
  assignee: Pick<Profile, "id" | "full_name"> | null;
}

/** Everything shown on the order detail page. */
export interface OrderDetail extends Order {
  client: Client | null;
  assignee: Pick<Profile, "id" | "full_name"> | null;
  items: OrderItem[];
  special_requirements: SpecialRequirement[];
  attachments: Attachment[];
  preferences: ClientPreference[];
}
