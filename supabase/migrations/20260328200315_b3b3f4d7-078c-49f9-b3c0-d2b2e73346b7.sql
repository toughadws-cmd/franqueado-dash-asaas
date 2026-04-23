
CREATE TABLE blog_materias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  subtitulo text,
  conteudo text NOT NULL DEFAULT '',
  imagem_url text,
  categoria text NOT NULL CHECK (categoria IN ('comercial','pedagogico','administrativo','gestao','marketing','tema_aberto')),
  autor_id uuid NOT NULL,
  autor_nome text,
  publicado boolean NOT NULL DEFAULT false,
  notif_titulo text,
  notif_mensagem text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE blog_materias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read published blog" ON blog_materias
  FOR SELECT TO authenticated USING (publicado = true);

CREATE POLICY "Admins full access blog" ON blog_materias
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));
