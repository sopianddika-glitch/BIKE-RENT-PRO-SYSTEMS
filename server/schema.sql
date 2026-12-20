CREATE TABLE IF NOT EXISTS public.bike_operations (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bike_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bike_operations FROM PUBLIC;
