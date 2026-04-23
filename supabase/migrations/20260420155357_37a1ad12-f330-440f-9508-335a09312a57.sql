CREATE TABLE public.escola_config_juros (
  escola_id uuid PRIMARY KEY REFERENCES public.escolas(id) ON DELETE CASCADE,
  ativo boolean NOT NULL DEFAULT false,
  multa_percent numeric(5,2) NOT NULL DEFAULT 0,
  juros_mensal_percent numeric(5,2) NOT NULL DEFAULT 0,
  dias_carencia integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.escola_config_juros ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visualizar config juros (admin ou vinculado)"
ON public.escola_config_juros
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.user_has_escola_access(auth.uid(), escola_id)
);

CREATE POLICY "Inserir config juros (admin ou vinculado)"
ON public.escola_config_juros
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR public.user_has_escola_access(auth.uid(), escola_id)
);

CREATE POLICY "Atualizar config juros (admin ou vinculado)"
ON public.escola_config_juros
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.user_has_escola_access(auth.uid(), escola_id)
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  OR public.user_has_escola_access(auth.uid(), escola_id)
);

CREATE POLICY "Excluir config juros (admin ou vinculado)"
ON public.escola_config_juros
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.user_has_escola_access(auth.uid(), escola_id)
);

CREATE TRIGGER update_escola_config_juros_updated_at
BEFORE UPDATE ON public.escola_config_juros
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();