-- Run this in Supabase > SQL Editor if saving a profile reports:
-- Could not find the 'added_by' column of 'people' in the schema cache
-- Safe to run more than once.

alter table public.people add column if not exists added_by text;
alter table public.people add column if not exists updated_by text;

-- Ask Supabase's API layer (PostgREST) to refresh its schema cache.
notify pgrst, 'reload schema';
