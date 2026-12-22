-- Multi-Admin (Co-Owners) Full Access Migration for OVE Café HR
-- Enables Alhassan (primary owner), Ibrahim Al-Zaraa (GM), and Abdulrahman Al-Sarawi (Branch Manager)
-- to log in with their own emails/passwords and share 100% full read/write access to the same OVE workspace,
-- while keeping the Accountant (Reda) in hr_viewers (read-only).

-- 1. Canonical OVE Café workspace owner ID + helper check
CREATE OR REPLACE FUNCTION public.primary_hr_owner()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT '622fb70e-8e53-4501-b048-e0703aaaa808'::uuid;
$$;

CREATE OR REPLACE FUNCTION public.is_hr_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.hr_owners h WHERE h.user_id = auth.uid()
  );
$$;

-- 2. Apply shared default owner_id + full-access RLS policy to every public table with owner_id
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT DISTINCT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema AND t.table_name = c.table_name
    WHERE c.table_schema = 'public'
      AND c.column_name = 'owner_id'
      AND t.table_type = 'BASE TABLE'
  LOOP
    -- Default owner_id on inserts/upserts to the shared OVE workspace owner
    EXECUTE format(
      'ALTER TABLE public.%I ALTER COLUMN owner_id SET DEFAULT public.primary_hr_owner()',
      r.table_name
    );

    -- Ensure RLS is enabled and add idempotent co-owner full-access policy
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.table_name);
    EXECUTE format('DROP POLICY IF EXISTS "co_owners_full_access" ON public.%I', r.table_name);
    EXECUTE format(
      'CREATE POLICY "co_owners_full_access" ON public.%I
         FOR ALL TO authenticated
         USING (owner_id = public.primary_hr_owner() AND public.is_hr_admin())
         WITH CHECK (owner_id = public.primary_hr_owner() AND public.is_hr_admin())',
      r.table_name
    );
  END LOOP;
END $$;

-- 3. Allow co-owners to read/write employee documents in Storage (bucket: emp-docs)
DROP POLICY IF EXISTS "co_owners_emp_docs_all" ON storage.objects;
CREATE POLICY "co_owners_emp_docs_all" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'emp-docs'
    AND name LIKE (public.primary_hr_owner()::text || '/%')
    AND public.is_hr_admin()
  )
  WITH CHECK (
    bucket_id = 'emp-docs'
    AND name LIKE (public.primary_hr_owner()::text || '/%')
    AND public.is_hr_admin()
  );

-- 4. Grant Full Access (hr_owners) to Ibrahim Al-Zaraa (GM) and Abdulrahman Al-Sarawi (Branch Manager)
--    and remove them from hr_viewers so readOnly mode turns off for them.
INSERT INTO public.hr_owners (user_id)
SELECT id FROM auth.users
WHERE lower(email) IN (
  'alhssn1422@gmail.com',
  'alzarahaibrahim@gmail.com',
  'alsarawiam@gmail.com'
)
ON CONFLICT (user_id) DO NOTHING;

DELETE FROM public.hr_viewers
WHERE user_id IN (
  SELECT id FROM auth.users
  WHERE lower(email) IN (
    'alzarahaibrahim@gmail.com',
    'alsarawiam@gmail.com'
  )
);
