-- Adds explicit spouse/former-spouse links. Run once in Supabase SQL Editor.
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

-- Connect the known family relationships without making Carien or Marinda roots.
do $$
declare berto_id uuid; carien_id uuid; marinda_id uuid;
begin
 select id into berto_id from public.people where lower(trim(full_name))=lower('Berto van Loo') order by created_at limit 1;
 select id into carien_id from public.people where lower(trim(full_name))=lower('Carien Purcell (van Huyssteen)') order by created_at limit 1;
 select id into marinda_id from public.people where lower(trim(full_name))=lower('Marinda van Loo') order by created_at limit 1;
 if berto_id is not null and carien_id is not null then
  insert into public.partnerships(person_a_id,person_b_id,status)
  values (least(berto_id,carien_id),greatest(berto_id,carien_id),'divorced')
  on conflict(person_a_id,person_b_id) do update set status='divorced';
 end if;
 if berto_id is not null and marinda_id is not null then
  insert into public.partnerships(person_a_id,person_b_id,status)
  values (least(berto_id,marinda_id),greatest(berto_id,marinda_id),'current')
  on conflict(person_a_id,person_b_id) do update set status='current';
 end if;
end $$;
notify pgrst, 'reload schema';
