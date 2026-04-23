CREATE POLICY "Admins view all push_subscriptions"
  ON public.push_subscriptions FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));