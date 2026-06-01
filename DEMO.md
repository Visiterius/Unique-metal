# LabFlow demo script

Use this for an interview or stakeholder demo. Keep it practical: show the working app first, then explain the architecture.

## 0. Setup checklist before the demo

```bash
npm install
cp .env.example .env.local
# fill Supabase values
```

Run both migrations in Supabase SQL Editor:

```text
supabase/migrations/0001_init.sql
supabase/migrations/0002_features.sql
```

Seed and start:

```bash
npm run seed
npm run dev
```

Open:

```text
http://localhost:3000
```

## 1. Opening pitch

> LabFlow is a demo order-management system for a dental lab. It replaces scattered WhatsApp messages, phone calls, paper notes, and hidden client preferences with one live status board and client portal.

## 2. Staff board demo

Login:

```text
wouter@uniquemetal.demo
demo1234
```

Show:

- six production columns
- color-coded statuses
- order cards
- live indicator
- mobile/tablet-friendly layout

Say:

> The board is the lab's shared source of truth. Everyone can see what is new, in design, printing, finishing, finished, or blocked.

## 3. Realtime moment

Open the app in two browser windows.

In one window:

- move an order to another status

In the second window:

- show it updating without refresh

Say:

> This uses Supabase Realtime. In a lab, this means the front desk, CAD technician, and production area can stay aligned without calling each other for every status change.

## 4. Order detail page

Open an order such as:

```text
W-25003
```

Show:

- client info
- client preferences
- workpieces/items
- special requirements
- files/attachments
- chat

Say:

> The important part is client preferences. In real labs, this knowledge often lives in someone's head or on handwritten notes. Here it is pinned directly to the order.

## 5. STL viewer

Open the sample STL attachment and rotate it.

Say:

> Dental work is visual and CAD-driven. The STL viewer is a small but important feature because it makes the system feel native to dental CAD/CAM workflows, not like a generic CRM.

## 6. Client portal

Log in as client:

```text
balie@dentallux.demo
demo1234
```

Show:

- client sees only own orders
- client submits a new request
- request appears as a `WEB-...` order

Say:

> The client portal reduces WhatsApp and phone traffic. It also captures structured data at the moment the order is submitted.

## 7. QBridge import boundary

Run:

```bash
npm run qbridge:import
```

Say:

> I did not pretend to fully integrate with QBridge. Instead I isolated a realistic boundary: a sample export file and import function. In production we can connect this to a read-only DB/export or local sync agent.

## 8. Architecture explanation

```text
Next.js UI
  |
  |-- Supabase Auth: staff/admin/client login
  |-- Postgres: orders, clients, preferences, messages, attachments
  |-- Realtime: live board updates
  |-- Storage: STL/files
  |-- QBridge import stub: future integration boundary
```

Best points to emphasize:

- role-based access: staff sees all, clients see own orders
- row-level security is in the database, not just UI
- status labels/colors are centralized in `lib/status.ts`
- Dutch UI copy is centralized in `lib/i18n/nl.ts`
- QBridge integration is isolated so the main app stays clean

## 9. Honest limitations

Say this if asked:

- It is demo-ready, not production-hardened.
- Storage is public for demo simplicity; production should use signed URLs.
- Admin management screens are not fully built yet.
- QBridge is a stub, not a live integration.
- Needs Playwright tests before production use.

## 10. Strong closing line

> The point is not only that I can build a Next.js app. The point is that I understand the dental lab workflow deeply enough to build software that matches how technicians, front desk, clients, CAD files, and production statuses actually move through the day.
