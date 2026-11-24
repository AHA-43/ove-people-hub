CREATE TABLE public.upload_tokens (
  hash text PRIMARY KEY,
  owner_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.upload_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.upload_tokens TO service_role;

ALTER TABLE public.upload_tokens ENABLE ROW LEVEL SECURITY;