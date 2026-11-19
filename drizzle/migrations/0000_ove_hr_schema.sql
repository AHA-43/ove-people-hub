
CREATE TABLE public.employees (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL,
  code text DEFAULT '', code_device text DEFAULT '',
  name text NOT NULL, position text DEFAULT '',
  cat text DEFAULT 'موظف فرع', branch text DEFAULT '', mgr text DEFAULT '',
  nationality text DEFAULT '', nat_inferred boolean DEFAULT false,
  status text DEFAULT 'active',
  shift_in text DEFAULT '', shift_out text DEFAULT '',
  rest_day text DEFAULT '',
  dow jsonb, grace_minutes text DEFAULT '',
  hist jsonb DEFAULT '[]'::jsonb, bhist jsonb DEFAULT '[]'::jsonb,
  ctype text DEFAULT '', start_date text DEFAULT '', end_date text DEFAULT '',
  annual_leave text DEFAULT '', phone text DEFAULT '', notes text DEFAULT '',
  verify boolean DEFAULT false,
  hc_no text DEFAULT '', hc_end text DEFAULT '', iq_no text DEFAULT '', iq_end text DEFAULT '',
  extra jsonb DEFAULT '{}'::jsonb,
  updated_at timestamptz DEFAULT now(),
  PRIMARY KEY (owner_id, id)
);
CREATE TABLE public.attendance (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  emp_id text NOT NULL, d text NOT NULL,
  punches text[] NOT NULL DEFAULT '{}', man jsonb, appr jsonb,
  PRIMARY KEY (owner_id, emp_id, d)
);
CREATE TABLE public.roster (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  emp_id text NOT NULL, d text NOT NULL, cell jsonb NOT NULL,
  PRIMARY KEY (owner_id, emp_id, d)
);
CREATE TABLE public.overrides (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  emp_id text NOT NULL, d text NOT NULL, data jsonb NOT NULL,
  PRIMARY KEY (owner_id, emp_id, d)
);
CREATE TABLE public.leaves (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL, emp_id text NOT NULL, from_d text NOT NULL, to_d text NOT NULL,
  type text DEFAULT '', days numeric DEFAULT 0, data jsonb DEFAULT '{}'::jsonb,
  PRIMARY KEY (owner_id, id)
);
CREATE TABLE public.aliases (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  key text NOT NULL, emp_id text NOT NULL,
  PRIMARY KEY (owner_id, key)
);
CREATE TABLE public.orphan_punches (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  emp_id text NOT NULL, p text NOT NULL,
  PRIMARY KEY (owner_id, emp_id, p)
);
CREATE TABLE public.att_months (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  month text NOT NULL, data jsonb NOT NULL,
  PRIMARY KEY (owner_id, month)
);
CREATE TABLE public.raw_imports (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL, file text, month text, dev text, at text, rows jsonb,
  PRIMARY KEY (owner_id, id)
);
CREATE TABLE public.closed_months (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  month text NOT NULL, closed_at text, by text, summary jsonb,
  PRIMARY KEY (owner_id, month)
);
CREATE TABLE public.schedule_pubs (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL, week text NOT NULL, ver int NOT NULL, at text, by text, snap jsonb,
  PRIMARY KEY (owner_id, id)
);
CREATE TABLE public.audit_log (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  id bigserial, t timestamptz NOT NULL DEFAULT now(),
  action text NOT NULL, detail text DEFAULT '', user_email text DEFAULT '',
  PRIMARY KEY (owner_id, id)
);
CREATE TABLE public.settings (
  owner_id uuid NOT NULL DEFAULT auth.uid() PRIMARY KEY,
  cfg jsonb NOT NULL DEFAULT '{}'::jsonb,
  clog jsonb NOT NULL DEFAULT '[]'::jsonb
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['employees','attendance','roster','overrides','leaves','aliases','orphan_punches','att_months','raw_imports','closed_months','schedule_pubs','audit_log','settings'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "owner_all" ON public.%I FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid())', t);
  END LOOP;
END $$;
GRANT USAGE, SELECT ON SEQUENCE public.audit_log_id_seq TO authenticated;
