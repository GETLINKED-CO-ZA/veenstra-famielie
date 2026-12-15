-- Veenstra Family: relationships, Veenstra classification, preliminary profiles,
-- duplicate protection and admin support.
-- Run this ONCE in Supabase > SQL Editor. It is safe to run again; it never deletes data.

-- 1. New profile fields -------------------------------------------------------
alter table public.people add column if not exists veenstra_connection text;
alter table public.people add column if not exists original_surname text;
alter table public.people add column if not exists veenstra_ancestor_id uuid references public.people(id) on delete set null;
alter table public.people add column if not exists veenstra_ancestor_name text;
alter table public.people add column if not exists is_preliminary boolean not null default false;
alter table public.people add column if not exists duplicate_ok boolean not null default false;

alter table public.people drop constraint if exists people_veenstra_connection_check;
alter table public.people add constraint people_veenstra_connection_check
  check (veenstra_connection is null or veenstra_connection in ('original','branch','adopted','married_in'));

-- Profiles that were already created as "Pre-profile" become preliminary profiles.
update public.people set is_preliminary = true
where relationship_note = 'Pre-profile — awaiting completion' and is_preliminary = false;

-- 2. Other family connections (siblings, half-siblings, guardians, godparents ...)
create table if not exists public.family_links (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people(id) on delete cascade,
  related_id uuid not null references public.people(id) on delete cascade,
  relation text not null check (relation in ('sibling','half_sibling','step_sibling','guardian','godparent','other')),
  note text,
  updated_by text,
  created_at timestamptz not null default now(),
  constraint family_links_distinct check (person_id <> related_id),
  constraint family_links_unique unique (person_id, related_id, relation)
);
alter table public.family_links enable row level security;
drop policy if exists "Anyone can view family links" on public.family_links;
create policy "Anyone can view family links" on public.family_links for select using (true);
drop policy if exists "Anyone can add family links" on public.family_links;
create policy "Anyone can add family links" on public.family_links for insert with check (true);
drop policy if exists "Anyone can update family links" on public.family_links;
create policy "Anyone can update family links" on public.family_links for update using (true) with check (true);
grant select, insert, update on public.family_links to anon, authenticated;
-- No public delete policy: only the administrator (server side) can remove links.

-- 3. Duplicate protection -----------------------------------------------------
-- Two profiles with the same name are refused unless the person adding the profile
-- confirmed "this is a different person" (duplicate_ok = true) and the birthdays differ.
create or replace function public.people_name_key(n text) returns text
language sql immutable as $$
  select regexp_replace(lower(trim(regexp_replace(coalesce(n,''), '\(.*?\)', '', 'g'))), '\s+', ' ', 'g')
$$;

create or replace function public.prevent_duplicate_people() returns trigger
language plpgsql as $$
begin
  if exists (
    select 1 from public.people p
    where p.id <> new.id
      and public.people_name_key(p.full_name) = public.people_name_key(new.full_name)
      and (
        (p.birth_date is not null and new.birth_date is not null and p.birth_date = new.birth_date)
        or ((p.birth_date is null or new.birth_date is null) and coalesce(new.duplicate_ok,false) = false)
      )
  ) then
    raise exception 'duplicate_profile: a profile with this name already exists';
  end if;
  return new;
end $$;

drop trigger if exists people_prevent_duplicates on public.people;
create trigger people_prevent_duplicates before insert on public.people
  for each row execute function public.prevent_duplicate_people();

-- 4. Admin audit log (only the server-side admin key can read or write this) ---
create table if not exists public.profile_deletions (
  id uuid primary key default gen_random_uuid(),
  deleted_at timestamptz not null default now(),
  reason text,
  person jsonb not null,
  partnerships jsonb,
  family_links jsonb
);
alter table public.profile_deletions enable row level security;
-- (no policies on purpose: the public website cannot see or change this table)

-- 5. Merge a duplicate profile into the one to keep (admin only) ----------------
create or replace function public.admin_merge_people(keep_id uuid, remove_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k public.people; r public.people;
begin
  if keep_id = remove_id then raise exception 'Choose two different profiles'; end if;
  select * into k from public.people where id = keep_id;
  select * into r from public.people where id = remove_id;
  if k.id is null or r.id is null then raise exception 'Profile not found'; end if;

  -- Copy anything the kept profile is missing.
  update public.people set
    birth_date = coalesce(k.birth_date, r.birth_date),
    country = coalesce(nullif(k.country,''), r.country),
    city = coalesce(nullif(k.city,''), r.city),
    bio = coalesce(nullif(k.bio,''), r.bio),
    photo_url = coalesce(k.photo_url, r.photo_url),
    mother_id = coalesce(k.mother_id, case when r.mother_id <> keep_id then r.mother_id end),
    father_id = coalesce(k.father_id, case when r.father_id <> keep_id then r.father_id end),
    stepmother_id = coalesce(k.stepmother_id, case when r.stepmother_id <> keep_id then r.stepmother_id end),
    stepfather_id = coalesce(k.stepfather_id, case when r.stepfather_id <> keep_id then r.stepfather_id end),
    veenstra_connection = coalesce(k.veenstra_connection, r.veenstra_connection),
    original_surname = coalesce(nullif(k.original_surname,''), r.original_surname),
    veenstra_ancestor_id = coalesce(k.veenstra_ancestor_id, case when r.veenstra_ancestor_id <> keep_id then r.veenstra_ancestor_id end),
    veenstra_ancestor_name = coalesce(nullif(k.veenstra_ancestor_name,''), r.veenstra_ancestor_name),
    achievements = coalesce(nullif(k.achievements,''), r.achievements),
    goals = coalesce(nullif(k.goals,''), r.goals),
    is_preliminary = k.is_preliminary and r.is_preliminary,
    updated_at = now()
  where id = keep_id;

  -- Re-point every relationship from the duplicate to the kept profile.
  update public.people set mother_id = keep_id where mother_id = remove_id;
  update public.people set father_id = keep_id where father_id = remove_id;
  update public.people set stepmother_id = keep_id where stepmother_id = remove_id;
  update public.people set stepfather_id = keep_id where stepfather_id = remove_id;
  update public.people set veenstra_ancestor_id = keep_id where veenstra_ancestor_id = remove_id;
  -- A profile can never be its own parent or ancestor.
  update public.people set
    mother_id = case when mother_id = id then null else mother_id end,
    father_id = case when father_id = id then null else father_id end,
    stepmother_id = case when stepmother_id = id then null else stepmother_id end,
    stepfather_id = case when stepfather_id = id then null else stepfather_id end,
    veenstra_ancestor_id = case when veenstra_ancestor_id = id then null else veenstra_ancestor_id end
  where id = keep_id;

  -- Spouse links (skip any that would duplicate an existing pair or link someone to themselves).
  update public.partnerships p set
    person_a_id = least(case when p.person_a_id = remove_id then keep_id else p.person_a_id end,
                        case when p.person_b_id = remove_id then keep_id else p.person_b_id end),
    person_b_id = greatest(case when p.person_a_id = remove_id then keep_id else p.person_a_id end,
                           case when p.person_b_id = remove_id then keep_id else p.person_b_id end)
  where (p.person_a_id = remove_id or p.person_b_id = remove_id)
    and not (p.person_a_id = keep_id or p.person_b_id = keep_id)
    and not exists (
      select 1 from public.partnerships q
      where q.id <> p.id
        and q.person_a_id = least(case when p.person_a_id = remove_id then keep_id else p.person_a_id end,
                                  case when p.person_b_id = remove_id then keep_id else p.person_b_id end)
        and q.person_b_id = greatest(case when p.person_a_id = remove_id then keep_id else p.person_a_id end,
                                     case when p.person_b_id = remove_id then keep_id else p.person_b_id end));

  -- Other family links.
  update public.family_links l set person_id = keep_id
  where l.person_id = remove_id and l.related_id <> keep_id
    and not exists (select 1 from public.family_links q where q.person_id = keep_id and q.related_id = l.related_id and q.relation = l.relation);
  update public.family_links l set related_id = keep_id
  where l.related_id = remove_id and l.person_id <> keep_id
    and not exists (select 1 from public.family_links q where q.related_id = keep_id and q.person_id = l.person_id and q.relation = l.relation);

  -- Remove the duplicate (its leftover links go with it).
  delete from public.people where id = remove_id;
end $$;

revoke all on function public.admin_merge_people(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_merge_people(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
