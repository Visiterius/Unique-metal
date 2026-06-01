# LabFlow — Unique Metal dental lab order platform

> A polished demo web app for a dental laboratory: live order board, client portal, 3D STL preview, Supabase realtime, and a realistic QBridge import boundary.

[![Next.js](https://img.shields.io/badge/Next.js-16-black)](#tech-stack)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](#tech-stack)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres%20%2B%20Realtime-green)](#tech-stack)
[![Demo](https://img.shields.io/badge/Status-demo--ready-success)](#demo-flow)

## What this solves

Unique Metal currently has order information spread across phone calls, WhatsApp messages, QBridge, and physical notes. LabFlow demonstrates how that workflow can become one shared system:

- every order in one place
- six clear production statuses
- live status updates across screens
- client-specific preferences pinned to orders
- dentist/client portal for new requests
- STL files previewed directly in the browser
- QBridge import path isolated for future integration

This is intentionally a **demo-first product prototype**: polished enough to show in an interview or stakeholder demo, structured enough to grow into production later.

## Demo flow

Full walkthrough: [`DEMO.md`](DEMO.md)

Fast version:

1. Log in as staff.
2. Show the live color-coded order board.
3. Move an order to a different status.
4. Open an order detail page and show preferences, files, chat, and work items.
5. Open an STL file in the browser viewer.
6. Log in as a client and submit a new request.
7. Show the new `WEB-...` order appearing on the staff board.
8. Run the QBridge sample import.

## Demo logins

Password for all seeded accounts:

```text
demo1234
```

- Staff: `wouter@uniquemetal.demo`
- Admin: `admin@uniquemetal.demo`
- Client: `balie@dentallux.demo`

## Key features

### Live production board

- Six statuses: `Nieuw`, `Ontwerpen`, `Printen`, `Afwerken`, `Gereed`, `Wacht / Probleem`
- Large color-coded cards readable from across the lab
- Status updates via dropdown/card controls
- Supabase Realtime subscription for instant updates across browsers

### Order detail page

- client and practice information
- pinned client preferences
- order items/workpieces
- special requirements
- attachments
- chat thread
- status history-oriented workflow

### Client portal

- dentist/practice login
- submit a new request
- track only own orders
- send notes/messages connected to the order

### STL preview

- browser-based 3D viewer powered by `three.js`
- demo seed includes a sample `.stl`
- designed for dental CAD/CAM discussion: scans, frameworks, models, attachments

### QBridge integration stub

The realistic integration boundary lives in:

```text
lib/integrations/qbridge/
```

Run the sample import:

```bash
npm run qbridge:import
```

The code documents three production paths:

1. read-only database/export access from QBridge
2. scheduled local export file
3. small local sync agent on the lab PC/server

## Tech stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- shadcn/ui-style components
- Supabase Auth
- Supabase Postgres
- Supabase Realtime
- Supabase Storage
- three.js STL viewer
- Vercel-ready deployment

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create Supabase project

Create a free project at <https://supabase.com/dashboard>.

Recommended region for the Netherlands: **West EU / Amsterdam** if available.

### 3. Configure environment

```bash
cp .env.example .env.local
```

Fill in values from Supabase:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

Do **not** commit `.env.local`.

### 4. Create database schema

In Supabase SQL Editor, run these files in order:

```text
supabase/migrations/0001_init.sql
supabase/migrations/0002_features.sql
```

They create tables, roles, row-level security, storage bucket, demo-friendly policies, and realtime-ready tables.

### 5. Seed demo data

```bash
npm run seed
```

Seed data includes:

- demo users
- clients/practices
- orders across all statuses
- client preferences
- messages
- sample STL attachment

### 6. Run locally

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Useful commands

```bash
npm run dev              # local development
npm run build            # production build
npm run start            # run production server after build
npm run typecheck        # TypeScript check
npm run lint             # ESLint
npm run seed             # reset/load demo data
npm run qbridge:import   # import sample QBridge export
```

## Project structure

```text
app/
  (app)/                 authenticated app routes
    board/               live staff production board
    orders/[id]/         order detail page
    portal/              client portal
  login/ signup/         auth screens
components/
  board/                 board and order cards
  order/                 order detail panels
  portal/                request submission
  stl-viewer.tsx         browser STL viewer
  ui/                    reusable UI components
lib/
  integrations/qbridge/  sample QBridge import boundary
  i18n/nl.ts             Dutch UI copy
  status.ts              status labels/colors
  supabase/              client/server Supabase helpers
scripts/
  seed.ts                demo data seed
  qbridge-import.ts      sample integration runner
supabase/migrations/     SQL schema and feature migrations
```

## Deployment

1. Push this repo to GitHub.
2. Import it in Vercel.
3. Add the same three environment variables from `.env.local`.
4. Deploy.
5. Seed locally against the same Supabase project with `npm run seed`.

## Production hardening checklist

Before real lab use:

- make Storage private and switch to signed URLs
- add admin client/user management screens
- add audit trail for status changes
- add backups and disaster recovery plan
- add QBridge read-only export/sync agreement
- add stricter file validation and antivirus scanning
- review RLS policies with production data model
- add Playwright smoke tests for login, board, order details, and portal

## Interview talking point

This project is strong because it connects Yevhen's real dental CAD/CAM domain knowledge with practical software engineering: auth, data model, realtime workflow, file handling, 3D visualization, and integration planning around existing lab software.
