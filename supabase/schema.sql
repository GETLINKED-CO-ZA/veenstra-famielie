-- Run this entire file in Supabase > SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  birth_date date,
  country text,
  city text,
  bio text,
  photo_url text,
  mother_id uuid references public.people(id) on delete set null,
  father_id uuid references public.people(id) on delete set null,
  stepmother_id uuid references public.people(id) on delete set null,
  stepfather_id uuid references public.people(id) on delete set null,
  spouse_name text,
  relationship_note text,
  history_answers text[] default array['','','','','']::text[],
  achievements text,
  goals text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deceased boolean not null default false,
  is_divorced boolean not null default false,
  is_display_only boolean not null default false,
  is_hidden boolean not null default false,
  parents_divorced boolean not null default false,
  is_family_member boolean not null default false,
  pronouns text default 'they',
  added_by text,
  updated_by text
);
-- Safe upgrades for an existing family database.
alter table public.people add column if not exists stepmother_id uuid references public.people(id) on delete set null;
alter table public.people add column if not exists stepfather_id uuid references public.people(id) on delete set null;
alter table public.people add column if not exists is_deceased boolean not null default false;
alter table public.people add column if not exists is_divorced boolean not null default false;
alter table public.people add column if not exists is_display_only boolean not null default false;
alter table public.people add column if not exists is_hidden boolean not null default false;
alter table public.people add column if not exists parents_divorced boolean not null default false;
alter table public.people add column if not exists is_family_member boolean not null default false;
alter table public.people add column if not exists pronouns text default 'they';
alter table public.people add column if not exists added_by text;
alter table public.people add column if not exists updated_by text;
alter table public.people enable row level security;
drop policy if exists "Anyone can view family profiles" on public.people;
create policy "Anyone can view family profiles" on public.people for select using (true);
drop policy if exists "Anyone can add family profiles" on public.people;
create policy "Anyone can add family profiles" on public.people for insert with check (true);
drop policy if exists "Anyone can update family profiles" on public.people;
create policy "Anyone can update family profiles" on public.people for update using (true) with check (true);
-- No public delete policy is created: profiles cannot be deleted from the public interface.
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.people to anon, authenticated;

-- Refresh Supabase's API schema cache after applying the table changes.
notify pgrst, 'reload schema';

-- Spouse and former-spouse relationships (supports multiple relationships per person).
create table if not exists public.partnerships (
  id uuid primary key default gen_random_uuid(),
  person_a_id uuid not null references public.people(id) on delete cascade,
  person_b_id uuid not null references public.people(id) on delete cascade,
  status text not null default 'current' check (status in ('current','divorced')),
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint partnerships_distinct_people check (person_a_id <> person_b_id),
  constraint partnerships_unique_pair unique (person_a_id, person_b_id)
);
alter table public.partnerships enable row level security;
drop policy if exists "Anyone can view family partnerships" on public.partnerships;
create policy "Anyone can view family partnerships" on public.partnerships for select using (true);
drop policy if exists "Anyone can add family partnerships" on public.partnerships;
create policy "Anyone can add family partnerships" on public.partnerships for insert with check (true);
drop policy if exists "Anyone can update family partnerships" on public.partnerships;
create policy "Anyone can update family partnerships" on public.partnerships for update using (true) with check (true);
grant select, insert, update on public.partnerships to anon, authenticated;
