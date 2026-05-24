# Claude Code Brief — "LabFlow" Dental Lab Order Management Demo

> This file is the project brief. See `AGENTS.md` for Next.js 16-specific agent rules.

---

## 1. What we are building and why

I work at **Unique Metal**, a dental laboratory in the Netherlands. Today, client
communication is scattered across phone calls, WhatsApp, and a physical box of
handwritten notes on the bench. Important information (especially each client's
long-standing design preferences) gets lost or lives only in one person's head.

**Goal of this project:** a single web app where every order lives in one place,
with a live, color-coded status board that everyone in the lab can read at a
glance, plus a client portal for submitting orders and tracking progress.

**Goal of THIS build:** a working **demo** with simple but real functionality
that I can show my boss on a laptop and on my phone. Prioritize a polished,
convincing happy-path demo over completeness. Clean code that could grow into
production.

The current lab software is **QBridge** (Dutch, on-prem Windows desktop app).
We will eventually feed our database from QBridge, but do not integrate it now.

---

## 2. Users and roles

- **Lab staff** (technicians): see all orders, change status, upload files, chat,
  read client preferences. Main view.
- **Admin** (the boss): same as staff plus manage clients/users. For the demo,
  admin == staff; just include a `role` field.
- **Client** (dentist / practice): submit a new order request, upload scan files,
  see the status of their own orders, chat on their orders.

One auth system with a `role` column (`admin` | `staff` | `client`).

---

## 3. Tech stack

- **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4**
- **shadcn/ui** for components
- **Supabase**: Auth (email/password), Postgres, **Realtime**, Storage
- **three.js** for in-browser STL preview
- Deploy target: **Vercel**

---

## 4. Data model

See `supabase/migrations/` for the full schema. Tables: profiles, clients,
client_preferences, orders, order_items, special_requirements, attachments,
messages. RLS: clients only see rows tied to their `client_id`; staff/admin see
everything.

---

## 5. Status model + colors (the centerpiece)

| enum value   | Dutch label      | English   | color  |
|--------------|------------------|-----------|--------|
| `new`        | Nieuw            | New       | grey   |
| `designing`  | Ontwerpen        | Designing | yellow |
| `printing`   | Printen          | Printing  | blue   |
| `finishing`  | Afwerken         | Finishing | purple |
| `finished`   | Gereed           | Finished  | green  |
| `on_hold`    | Wacht / Probleem | On hold   | red    |

The live board is the hero. Status changes propagate live via Supabase Realtime.
Colors are centralized in `lib/status.ts`.

---

## 7. UX notes

- **UI language: Dutch**. Code/comments/column names in English. Dutch strings
  centralized in `lib/i18n/nl.ts`.
- Clean, modern, calm. Large status pills, legible from across a room.

---

## 8. QBridge integration boundary (stub only)

`lib/integrations/qbridge/importOrdersFromQbridge()` reads
`sample-qbridge-export.json` and upserts into `orders` / `order_items`. Three
real-world paths documented as TODO in that file.

---

## Constraints

- Keep dependencies minimal and well-known.
- Comment the non-obvious parts (realtime wiring, RLS, STL loader).
- Prefer clarity over cleverness; this will be read by a non-web-developer.

---

## Run

See `README.md` for setup, env vars, seed, demo credentials, and Vercel deploy.
