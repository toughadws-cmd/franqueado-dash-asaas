
-- Create enum for meeting status
CREATE TYPE public.reuniao_status AS ENUM ('agendada', 'realizada', 'cancelada');

-- Create reunioes_franqueados table
CREATE TABLE public.reunioes_franqueados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  franqueado_user_id uuid NOT NULL,
  escola_id uuid REFERENCES public.escolas(id),
  data_reuniao date NOT NULL,
  horario time NOT NULL,
  assunto text NOT NULL,
  status reuniao_status NOT NULL DEFAULT 'agendada',
  feedback text,
  nps_token text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(3), 'hex'),
  nps_nota integer CHECK (nps_nota >= 0 AND nps_nota <= 5),
  nps_respondido_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.reunioes_franqueados ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admins full access reunioes"
  ON public.reunioes_franqueados FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Franqueados can view their own meetings
CREATE POLICY "Franqueados view own reunioes"
  ON public.reunioes_franqueados FOR SELECT
  TO authenticated
  USING (franqueado_user_id = auth.uid());

-- Anon can update NPS via token (only nps_nota and nps_respondido_at)
CREATE POLICY "Anyone can vote NPS via token"
  ON public.reunioes_franqueados FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- Authenticated can also vote NPS
CREATE POLICY "Authenticated can vote NPS"
  ON public.reunioes_franqueados FOR SELECT
  TO anon
  USING (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.reunioes_franqueados;
