CREATE TABLE public.pwa_installs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  platform text NOT NULL DEFAULT 'unknown',
  UNIQUE (user_id, platform)
);

ALTER TABLE public.pwa_installs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own pwa_installs"
  ON public.pwa_installs FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins view all pwa_installs"
  ON public.pwa_installs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));