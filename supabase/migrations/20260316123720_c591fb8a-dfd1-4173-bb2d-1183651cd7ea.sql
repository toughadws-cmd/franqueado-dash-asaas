-- Times comerciais
CREATE TABLE IF NOT EXISTS public.commercial_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  diretor_user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.commercial_team_escolas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.commercial_teams(id) ON DELETE CASCADE,
  escola_id UUID NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(team_id, escola_id)
);

ALTER TABLE public.commercial_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_team_escolas ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_team_director(_user_id UUID, _team_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.commercial_teams
    WHERE id = _team_id
      AND diretor_user_id = _user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.get_user_team_ids(_user_id UUID)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.commercial_teams
  WHERE diretor_user_id = _user_id
$$;

CREATE POLICY "Admins can manage commercial teams"
ON public.commercial_teams
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Directors can view their own commercial teams"
ON public.commercial_teams
FOR SELECT
TO authenticated
USING (diretor_user_id = auth.uid());

CREATE POLICY "Directors can update their own commercial teams"
ON public.commercial_teams
FOR UPDATE
TO authenticated
USING (diretor_user_id = auth.uid())
WITH CHECK (diretor_user_id = auth.uid());

CREATE POLICY "Admins can manage commercial team escolas"
ON public.commercial_team_escolas
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Directors can view their own commercial team escolas"
ON public.commercial_team_escolas
FOR SELECT
TO authenticated
USING (public.is_team_director(auth.uid(), team_id));

CREATE POLICY "Directors can insert their own commercial team escolas"
ON public.commercial_team_escolas
FOR INSERT
TO authenticated
WITH CHECK (public.is_team_director(auth.uid(), team_id));

CREATE POLICY "Directors can delete their own commercial team escolas"
ON public.commercial_team_escolas
FOR DELETE
TO authenticated
USING (public.is_team_director(auth.uid(), team_id));

CREATE TRIGGER update_commercial_teams_updated_at
BEFORE UPDATE ON public.commercial_teams
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();