
CREATE TABLE public.notificacao_config (
  chave text PRIMARY KEY,
  titulo text NOT NULL,
  mensagem text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.notificacao_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage notificacao_config"
  ON public.notificacao_config FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated read notificacao_config"
  ON public.notificacao_config FOR SELECT TO authenticated
  USING (true);

INSERT INTO public.notificacao_config (chave, titulo, mensagem, ativo)
VALUES ('boas_vindas', 'Bem-vindo(a)! 🎉', 'Olá {nome}! Você ativou as notificações com sucesso. Agora receberá alertas importantes em tempo real.', false);
