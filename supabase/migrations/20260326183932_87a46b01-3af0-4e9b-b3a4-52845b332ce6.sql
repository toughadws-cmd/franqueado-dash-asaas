
-- Tabela de push subscriptions
CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(endpoint)
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own push_subscriptions"
  ON public.push_subscriptions FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Function para notificar via edge function quando nova matrícula é inserida
CREATE OR REPLACE FUNCTION public.notify_new_matricula()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _consultor_nome text;
  _escola_nome text;
  _payload jsonb;
BEGIN
  SELECT nome INTO _consultor_nome FROM public.profiles WHERE user_id = NEW.registrado_por;
  SELECT nome INTO _escola_nome FROM public.escolas WHERE id = NEW.escola_id;

  _payload := jsonb_build_object(
    'consultor_nome', COALESCE(_consultor_nome, 'Consultor'),
    'escola_nome', COALESCE(_escola_nome, 'Escola'),
    'nome_aluno', COALESCE(NEW.nome_aluno, 'Novo aluno'),
    'escola_id', NEW.escola_id
  );

  PERFORM net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-push-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := _payload
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_new_matricula
  AFTER INSERT ON public.matriculas
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_new_matricula();
