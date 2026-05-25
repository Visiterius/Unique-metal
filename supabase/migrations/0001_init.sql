-- ===========================================================================
-- LabFlow — initial database schema
-- ===========================================================================
-- Paste this whole file into the Supabase SQL editor and run it once.
-- (Supabase dashboard → SQL Editor → New query → paste → Run)
--
-- It is safe to run more than once: types/tables/policies use "if not exists"
-- or are dropped-and-recreated.
--
-- Sections:
--   1. Enums
--   2. Helper functions (used by Row Level Security)
--   3. Tables
--   4. updated_at trigger + new-user trigger
--   5. Realtime (live board + chat)
--   6. Row Level Security (RLS) policies
--   7. Storage bucket for file uploads
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------

-- Order status — must stay in sync with lib/status.ts on the frontend.
do $$ begin
  create type order_status as enum
    ('new', 'designing', 'printing', 'finishing', 'finished', 'on_hold');
exception when duplicate_object then null;
end $$;

-- User role.
do $$ begin
  create type user_role as enum ('admin', 'staff', 'client');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- 2. (Helper functions for RLS are defined further down, in section 5b —
--    AFTER the tables exist. A `language sql` function body is validated at
--    creation time, so the tables it reads must already be created first.)
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 3. Tables
-- ---------------------------------------------------------------------------

-- clients (Klant) — the dental practices we work for.
create table if not exists public.clients (
  id            uuid primary key default gen_random_uuid(),
  practice_name text not null,
  contact_name  text,
  address       text,
  postcode      text,
  city          text,
  phone         text,
  email         text,
  client_number text,
  created_at    timestamptz not null default now()
);

-- profiles — one row per auth user, with their role.
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  role       user_role not null default 'client',
  client_id  uuid references public.clients(id) on delete set null,
  created_at timestamptz not null default now()
);

-- client_preferences — the "box of notes on the bench": persistent tribal
-- knowledge pinned to a client and shown on every order for that client.
create table if not exists public.client_preferences (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.clients(id) on delete cascade,
  note       text not null,
  category   text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- orders (Opdracht)
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  order_number  text not null unique,
  client_id     uuid not null references public.clients(id) on delete cascade,
  status        order_status not null default 'new',
  assigned_to   uuid references public.profiles(id) on delete set null,
  received_date date,
  due_date      date,
  route         text,
  location      text,
  total_amount  numeric(10, 2),
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists orders_client_id_idx on public.orders(client_id);
create index if not exists orders_status_idx on public.orders(status);

-- order_items (Werkstuk)
create table if not exists public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  description text not null,
  tariff_code text,
  quantity    integer not null default 1,
  amount      numeric(10, 2)
);
create index if not exists order_items_order_id_idx on public.order_items(order_id);

-- special_requirements — per-order instructions (distinct from client prefs)
create table if not exists public.special_requirements (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  text       text not null,
  created_at timestamptz not null default now()
);
create index if not exists special_requirements_order_id_idx
  on public.special_requirements(order_id);

-- attachments — files uploaded to Supabase Storage, linked to an order.
create table if not exists public.attachments (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  file_name    text not null,
  file_type    text not null default 'other'
               check (file_type in ('stl', 'dcm', 'image', 'other')),
  storage_path text not null,
  size_bytes   bigint,
  uploaded_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists attachments_order_id_idx on public.attachments(order_id);

-- messages — per-order chat / comments.
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  author_id  uuid references public.profiles(id) on delete set null,
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists messages_order_id_idx on public.messages(order_id);

-- ---------------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------------

-- Keep orders.updated_at fresh on every update.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- When a new auth user signs up, create a matching profile (default role:
-- 'client'). Staff/admin profiles are created by the seed script. The seed also
-- upserts profiles afterward, so ON CONFLICT keeps both paths safe.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 5. Realtime — push live changes to open browsers
-- ---------------------------------------------------------------------------
-- Adding a table to the supabase_realtime publication makes INSERT/UPDATE/DELETE
-- events stream to subscribed clients. This is what makes the board update live
-- when a status changes, and the chat update live when a message is sent.
-- RLS still applies, so clients only receive events for rows they may see.

alter table public.orders   replica identity full;
alter table public.messages replica identity full;

do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- 5b. Helper functions for RLS (defined here, now that the tables exist)
-- ---------------------------------------------------------------------------
-- These are SECURITY DEFINER so they can read `profiles` without triggering the
-- profiles RLS policy again (which would cause infinite recursion).

create or replace function public.is_staff()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('staff', 'admin')
  );
$$;

create or replace function public.my_client_id()
returns uuid
language sql
security definer
set search_path = public
as $$
  select client_id from public.profiles where id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------------
-- Rule of thumb:
--   * staff/admin  -> full access to everything (is_staff())
--   * client       -> only rows tied to their own client_id (my_client_id())

alter table public.clients              enable row level security;
alter table public.profiles             enable row level security;
alter table public.client_preferences   enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.special_requirements enable row level security;
alter table public.attachments          enable row level security;
alter table public.messages             enable row level security;

-- profiles: anyone logged in can read profiles (needed to show assignee names);
-- you may only update your own profile.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid());

-- clients
drop policy if exists clients_staff_all on public.clients;
create policy clients_staff_all on public.clients
  for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists clients_select_own on public.clients;
create policy clients_select_own on public.clients
  for select to authenticated using (id = my_client_id());

-- client_preferences
drop policy if exists prefs_staff_all on public.client_preferences;
create policy prefs_staff_all on public.client_preferences
  for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists prefs_select_own on public.client_preferences;
create policy prefs_select_own on public.client_preferences
  for select to authenticated using (client_id = my_client_id());

-- orders
drop policy if exists orders_staff_all on public.orders;
create policy orders_staff_all on public.orders
  for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders
  for select to authenticated using (client_id = my_client_id());

-- Clients may create their own order requests (portal).
drop policy if exists orders_insert_own on public.orders;
create policy orders_insert_own on public.orders
  for insert to authenticated with check (client_id = my_client_id());

-- order_items
drop policy if exists items_staff_all on public.order_items;
create policy items_staff_all on public.order_items
  for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists items_select_own on public.order_items;
create policy items_select_own on public.order_items
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.client_id = my_client_id()
    )
  );

drop policy if exists items_insert_own on public.order_items;
create policy items_insert_own on public.order_items
  for insert to authenticated with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.client_id = my_client_id()
    )
  );

-- special_requirements
drop policy if exists reqs_staff_all on public.special_requirements;
create policy reqs_staff_all on public.special_requirements
  for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists reqs_select_own on public.special_requirements;
create policy reqs_select_own on public.special_requirements
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = special_requirements.order_id and o.client_id = my_client_id()
    )
  );

-- attachments
drop policy if exists att_staff_all on public.attachments;
create policy att_staff_all on public.attachments
  for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists att_select_own on public.attachments;
create policy att_select_own on public.attachments
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = attachments.order_id and o.client_id = my_client_id()
    )
  );

drop policy if exists att_insert_own on public.attachments;
create policy att_insert_own on public.attachments
  for insert to authenticated with check (
    exists (
      select 1 from public.orders o
      where o.id = attachments.order_id and o.client_id = my_client_id()
    )
  );

-- messages
drop policy if exists msg_staff_all on public.messages;
create policy msg_staff_all on public.messages
  for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists msg_select_own on public.messages;
create policy msg_select_own on public.messages
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = messages.order_id and o.client_id = my_client_id()
    )
  );

drop policy if exists msg_insert_own on public.messages;
create policy msg_insert_own on public.messages
  for insert to authenticated with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.orders o
      where o.id = messages.order_id and o.client_id = my_client_id()
    )
  );

-- ---------------------------------------------------------------------------
-- 7. Storage bucket for file uploads (STL / DICOM / images)
-- ---------------------------------------------------------------------------
-- Public bucket keeps the demo simple: the three.js STL viewer and downloads
-- can use plain public URLs (no signed-URL plumbing). File paths are
-- unguessable UUIDs. For production you'd make this private and use signed URLs.

insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', true)
on conflict (id) do nothing;

-- Any logged-in user can read and upload to the attachments bucket.
drop policy if exists attachments_read on storage.objects;
create policy attachments_read on storage.objects
  for select to authenticated using (bucket_id = 'attachments');

drop policy if exists attachments_insert on storage.objects;
create policy attachments_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'attachments');

-- Public (anon) read so STL/image URLs load without auth headers in the viewer.
drop policy if exists attachments_public_read on storage.objects;
create policy attachments_public_read on storage.objects
  for select to anon using (bucket_id = 'attachments');
