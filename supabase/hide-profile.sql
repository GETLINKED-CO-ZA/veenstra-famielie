-- Reversible profile hiding for The Veenstra Family
-- Run once in Supabase SQL Editor. This does not delete people or family links.
alter table public.people
  add column if not exists is_hidden boolean not null default false;

-- To hide Carien manually if you prefer, uncomment and replace the exact name if needed:
-- update public.people set is_hidden = true where full_name = 'Carien Purcell (van Huyssteen)';
