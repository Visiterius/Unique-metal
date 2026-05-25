-- ===========================================================================
-- LabFlow — migration 0002: repairs, order approval, editable messages
-- ===========================================================================
-- Run this AFTER 0001_init.sql. Paste into the Supabase SQL editor and Run.
-- Safe to run more than once.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Orders: repair flag + approval workflow
-- ---------------------------------------------------------------------------

-- Reparations live in their own board section; same data, no STL files.
alter table public.orders
  add column if not exists is_repair boolean not null default false;

-- Client-submitted orders start as 'pending' until a colleague accepts/denies.
-- Staff-created and imported orders are 'accepted'.
alter table public.orders
  add column if not exists approval text not null default 'accepted'
  check (approval in ('pending', 'accepted', 'denied'));

-- Optional: which repair tier was requested ('simple' | 'major').
alter table public.orders
  add column if not exists repair_type text;

create index if not exists orders_is_repair_idx on public.orders(is_repair);
create index if not exists orders_approval_idx on public.orders(approval);

-- ---------------------------------------------------------------------------
-- Messages: editable, with an "edited" marker
-- ---------------------------------------------------------------------------
alter table public.messages
  add column if not exists edited_at timestamptz;

-- Authors may edit their own messages. (Staff already have full access via the
-- existing msg_staff_all policy, so this mainly enables clients to edit theirs.)
drop policy if exists msg_update_own on public.messages;
create policy msg_update_own on public.messages
  for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());
