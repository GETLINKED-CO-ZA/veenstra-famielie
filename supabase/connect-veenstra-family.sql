-- Connect the six known Veenstra profiles into their correct family branches.
-- Run once in Supabase > SQL Editor after deploying this project.
-- The exact full names are used so unrelated profiles are not changed.

DO $$
DECLARE
  hendrikje_id uuid;
  willem_id uuid;
  berto_id uuid;
  marinda_id uuid;
  carien_id uuid;
  henri_id uuid;
BEGIN
  SELECT id INTO hendrikje_id FROM public.people WHERE lower(trim(full_name)) = lower('Hendrikje van Loo (Veenstra)') ORDER BY created_at LIMIT 1;
  SELECT id INTO willem_id FROM public.people WHERE lower(trim(full_name)) = lower('Willem van Loo') ORDER BY created_at LIMIT 1;
  SELECT id INTO berto_id FROM public.people WHERE lower(trim(full_name)) = lower('Berto van Loo') ORDER BY created_at LIMIT 1;
  SELECT id INTO marinda_id FROM public.people WHERE lower(trim(full_name)) = lower('Marinda van Loo') ORDER BY created_at LIMIT 1;
  SELECT id INTO carien_id FROM public.people WHERE lower(trim(full_name)) = lower('Carien Purcell (van Huyssteen)') ORDER BY created_at LIMIT 1;
  SELECT id INTO henri_id FROM public.people WHERE lower(trim(full_name)) = lower('Henri van Loo') ORDER BY created_at LIMIT 1;

  -- Berto is the child of Hendrikje and Willem.
  IF berto_id IS NOT NULL THEN
    UPDATE public.people SET
      mother_id = COALESCE(hendrikje_id, mother_id),
      father_id = COALESCE(willem_id, father_id),
      updated_at = now()
    WHERE id = berto_id;
  END IF;

  -- Henri is the child of Carien and Berto; Marinda is his stepmother,
  -- not a second biological mother.
  IF henri_id IS NOT NULL THEN
    UPDATE public.people SET
      mother_id = COALESCE(carien_id, mother_id),
      father_id = COALESCE(berto_id, father_id),
      stepmother_id = COALESCE(marinda_id, stepmother_id),
      parents_divorced = true,
      updated_at = now()
    WHERE id = henri_id;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
