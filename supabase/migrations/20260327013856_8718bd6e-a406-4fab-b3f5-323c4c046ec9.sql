
CREATE OR REPLACE FUNCTION public.process_scheduled_notifications()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _notif RECORD;
  _payload jsonb;
BEGIN
  FOR _notif IN
    SELECT * FROM public.notificacoes_push
    WHERE tipo = 'agendada'
      AND enviada = false
      AND agendado_para <= now()
  LOOP
    _payload := jsonb_build_object(
      'titulo', _notif.titulo,
      'mensagem', _notif.mensagem,
      'notificacao_id', _notif.id
    );

    IF _notif.escola_id IS NOT NULL THEN
      _payload := _payload || jsonb_build_object('escola_id', _notif.escola_id);
    END IF;

    IF _notif.user_id IS NOT NULL THEN
      _payload := _payload || jsonb_build_object('user_id', _notif.user_id);
    END IF;

    IF _notif.roles IS NOT NULL AND array_length(_notif.roles, 1) > 0 THEN
      _payload := _payload || jsonb_build_object('roles', to_jsonb(_notif.roles));
    END IF;

    PERFORM net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-push-notification',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
      ),
      body := _payload
    );

    -- Handle recurrence
    IF _notif.recorrencia IS NOT NULL THEN
      UPDATE public.notificacoes_push
      SET agendado_para = CASE
        WHEN _notif.recorrencia = 'diaria' THEN _notif.agendado_para + interval '1 day'
        WHEN _notif.recorrencia = 'semanal' THEN _notif.agendado_para + interval '1 week'
        WHEN _notif.recorrencia = 'mensal' THEN _notif.agendado_para + interval '1 month'
      END
      WHERE id = _notif.id;
    ELSE
      UPDATE public.notificacoes_push
      SET enviada = true, enviada_em = now()
      WHERE id = _notif.id;
    END IF;
  END LOOP;
END;
$function$;
