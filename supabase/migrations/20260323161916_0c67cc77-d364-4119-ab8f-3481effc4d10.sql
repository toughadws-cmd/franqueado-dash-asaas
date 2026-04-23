ALTER TABLE public.contrato_templates 
  ADD COLUMN IF NOT EXISTS razao_social text,
  ADD COLUMN IF NOT EXISTS cnpj text,
  ADD COLUMN IF NOT EXISTS endereco_escola text,
  ADD COLUMN IF NOT EXISTS telefone_escola text,
  ADD COLUMN IF NOT EXISTS socio_nome text,
  ADD COLUMN IF NOT EXISTS socio_nacionalidade text,
  ADD COLUMN IF NOT EXISTS socio_estado_civil text,
  ADD COLUMN IF NOT EXISTS socio_profissao text,
  ADD COLUMN IF NOT EXISTS socio_cpf text,
  ADD COLUMN IF NOT EXISTS socio_rg text,
  ADD COLUMN IF NOT EXISTS socio_endereco text,
  ADD COLUMN IF NOT EXISTS cidade_franquia text;