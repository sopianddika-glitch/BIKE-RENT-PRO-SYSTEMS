CREATE OR REPLACE FUNCTION public.bike_require_v8_snapshot()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF (NEW.snapshot -> 'schemaVersion') IS DISTINCT FROM '8'::jsonb
     OR NOT (NEW.snapshot ?& ARRAY['bikes','transactions','archived','reservations','closings','history','activity','staff'])
     OR EXISTS (SELECT 1 FROM unnest(ARRAY['bikes','transactions','archived','reservations','closings','history','activity','staff']) AS f
       WHERE jsonb_typeof(NEW.snapshot -> f) IS DISTINCT FROM 'array')
  THEN
    RAISE EXCEPTION 'Incomplete Bike Rent v8 snapshot' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER bike_snapshot_v8_guard BEFORE INSERT OR UPDATE OF snapshot ON public.bike_operations
FOR EACH ROW EXECUTE FUNCTION public.bike_require_v8_snapshot();
