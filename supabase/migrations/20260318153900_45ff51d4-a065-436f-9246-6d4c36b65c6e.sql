ALTER TABLE public.propostas
  ADD COLUMN valor_mensalidade_original numeric DEFAULT 0,
  ADD COLUMN valor_material_original numeric DEFAULT 0,
  ADD COLUMN taxa_matricula_original numeric DEFAULT 0;