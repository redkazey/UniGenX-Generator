CREATE TABLE public.application_updates (id integer PRIMARY KEY DEFAULT 1, version uuid NOT NULL DEFAULT gen_random_uuid(), title text NOT NULL DEFAULT 'Novo Update', message text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT false, storage_path text, file_name text, file_size bigint NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO public.application_updates(id) VALUES(1);
CREATE TABLE public.application_update_clicks (version uuid NOT NULL, visitor_hash text NOT NULL, clicked_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (version,visitor_hash));
ALTER TABLE public.application_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_update_clicks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.application_updates,public.application_update_clicks FROM anon,authenticated;
GRANT ALL ON public.application_updates,public.application_update_clicks TO service_role;
CREATE POLICY application_updates_server_storage ON storage.objects FOR ALL TO service_role USING (bucket_id='application-updates') WITH CHECK (bucket_id='application-updates');