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
  _url text;
  _key text;
BEGIN
  _url := current_setting('app.settings.supabase_url', true);
  _key := current_setting('app.settings.service_role_key', true);

  IF _url IS NULL OR _key IS NULL THEN
    RETURN NEW;
  END IF;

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
      url := _url || '/functions/v1/send-push-notification',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || _key
      ),
      body := _payload
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_matricula failed: %', SQLERRM;
  END;

  RETURN NEW;
END;
$$;