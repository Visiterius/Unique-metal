# LabFlow — dental lab order management (demo)

A single web app for **Unique Metal** where every order lives in one place, with
a live, color-coded status board the whole lab can read at a glance, plus a
client portal for dentists to submit and track orders.

> This is a **demo** built to show what's possible. It's clean enough to grow
> into production, but it is not hardened for production yet. See `CLAUDE.md` for
> the full project brief.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui ·
Supabase (Auth + Postgres + Realtime + Storage) · three.js (STL viewer).

---

## What you need first

- **Node.js 20.9 or newer** (check with `node --version`).
- A free **Supabase** account → <https://supabase.com>.

You will NOT paste any secrets into a chat — you put them in a local file
yourself (step 3).

---

## Setup (about 10 minutes)

### 1. Install dependencies

```bash
npm install
```

### 2. Create a Supabase project

1. Go to <https://supabase.com/dashboard>, click **New project**.
2. Pick a name (e.g. `labflow`), set a database password, choose a region close
   to you (e.g. *West EU (Amsterdam)*), and create it. Wait ~1 minute.

### 3. Add your keys to `.env.local`

1. Copy the template:
   ```bash
   cp .env.example .env.local      # Windows PowerShell: copy .env.example .env.local
   ```
2. In the Supabase dashboard open **Project Settings**:
   - **Data API → Project URL** → paste into `NEXT_PUBLIC_SUPABASE_URL`
   - **API Keys → `anon` / public** → paste into `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **API Keys → `service_role` / secret** → paste into `SUPABASE_SERVICE_ROLE_KEY`
3. Save the file. `.env.local` is gitignored — it never gets committed.

> The `service_role` key is full admin access. It's only used by the local seed
> script, never sent to the browser. Keep it private.

### 4. Create the database tables

1. In Supabase open **SQL Editor → New query**.
2. Open the file [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql),
   copy its entire contents, paste into the editor, and click **Run**.
3. This creates all tables, the status enum, Row Level Security, Realtime, and
   the file-storage bucket. It's safe to run again if needed.

### 5. (Recommended) Make demo login instant

Supabase asks new sign-ups to confirm their email. The seeded demo accounts skip
this, but if you also want to test self-signup without checking email:

- **Authentication → Sign In / Providers → Email** → turn **Confirm email** off.

### 6. Load the demo data

```bash
npm run seed
```

This creates the demo accounts, 3 clients, 14 orders across all six statuses,
client preferences, a chat thread, and a sample `.stl` for the 3D viewer.

### 7. Run it

```bash
npm run dev
```

Open <http://localhost:3000>.

---

## Demo logins

Password for all accounts: **`demo1234`**

| Role   | Email                      | Sees                                  |
|--------|----------------------------|---------------------------------------|
| Staff  | `wouter@uniquemetal.demo`  | The full order board (main view)      |
| Admin  | `admin@uniquemetal.demo`   | Same as staff (+ role = admin)        |
| Client | `balie@dentallux.demo`     | The Dentallux client portal           |

---

## Showing it to your boss (suggested flow)

1. **Log in as staff** → you land on the **Orderbord**. Point out the six
   color-coded columns and the green **Live** indicator.
2. **Open the board in a second window** (or on your phone) side-by-side, also
   logged in as staff.
3. **Drag a card** to another column (or use the ⋮ menu on a card). It moves in
   the other window **instantly** — that's Supabase Realtime, no refresh.
4. **Click an order** (try `W-25003`) to open the detail page: client info,
   the pinned **client preferences** ("the box on the bench"), workpieces,
   special requirements, files, and chat.
5. **Click "3D-weergave"** on the `.stl` file to rotate the model in the browser.
6. **Log in as the client** (`balie@dentallux.demo`) in another window → submit a
   **Nieuwe aanvraag**; it appears as a `WEB-…` order on the staff board live.

---

## QBridge integration (stub)

The path to feed this database from QBridge is stubbed and isolated in
`lib/integrations/qbridge/`. To demo it:

```bash
npm run qbridge:import
```

This reads `lib/integrations/qbridge/sample-qbridge-export.json` and upserts it
into the orders/items tables. The file
`lib/integrations/qbridge/importOrdersFromQbridge.ts` documents the three
realistic real-world integration paths (read-only DB, scheduled export file, or
a small local agent) as TODOs to discuss.

---

## Deploy to Vercel (one public URL for laptop + phone)

1. Push this repo to GitHub.
2. At <https://vercel.com/new>, import the repo. Framework is auto-detected
   (Next.js).
3. Under **Environment Variables**, add the same three values from `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Click **Deploy**. You'll get a public `https://…vercel.app` URL that works on
   any device. (Seeding is done locally with `npm run seed`; it writes to the
   same Supabase project, so the deployed site already has the data.)

---

## Project structure

```
app/
  (app)/                 authenticated pages (require login)
    layout.tsx           top nav + auth gate
    board/               the live status board (staff)
    orders/[id]/         order detail (info, prefs, files, chat)
    portal/              client portal (submit + track)
  login/  signup/        auth pages
  page.tsx               redirects to board or portal by role
components/
  board/                 board + draggable order cards
  order/                 detail sections (status, items, prefs, chat, files…)
  portal/                new-request dialog
  stl-viewer.tsx         three.js STL preview
  ui/                    shadcn/ui components
lib/
  status.ts              status enum + colors + Dutch labels (single source)
  i18n/nl.ts             all Dutch UI strings (edit text here)
  supabase/              browser + server clients, proxy session refresh
  integrations/qbridge/  QBridge import stub + sample export
  auth.ts  types.ts
supabase/migrations/     SQL you paste into Supabase (schema + RLS + storage)
scripts/                 seed.ts, qbridge-import.ts, stl.ts
proxy.ts                 Next.js 16 "proxy" (was middleware): refreshes session
```

## Useful commands

| Command                  | What it does                          |
|--------------------------|---------------------------------------|
| `npm run dev`            | Run locally at localhost:3000         |
| `npm run build`          | Production build                      |
| `npm run seed`           | Reset + load demo data                |
| `npm run qbridge:import` | Run the QBridge import stub           |
| `npm run typecheck`      | TypeScript check                      |

## Notes & assumptions

- **UI is in Dutch**; all code/comments/table names are in English. Edit Dutch
  text in `lib/i18n/nl.ts`.
- The Storage bucket is **public** to keep the demo simple (the STL viewer and
  downloads use plain URLs). For production, make it private and use signed URLs.
- Self-signups become role `client` with no linked practice yet; for the demo,
  use the seeded `balie@dentallux.demo` account, which is linked to Dentallux.
- Status colors live in one place (`lib/status.ts`) so they're consistent
  everywhere and easy to change.
