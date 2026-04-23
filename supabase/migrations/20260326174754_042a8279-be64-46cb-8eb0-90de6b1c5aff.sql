-- Backfill from usuario_escolas
UPDATE agendamentos a
SET escola_id = (
  SELECT ue.escola_id FROM usuario_escolas ue
  WHERE ue.user_id = a.consultor_id LIMIT 1
)
WHERE a.escola_id IS NULL
  AND EXISTS (SELECT 1 FROM usuario_escolas ue WHERE ue.user_id = a.consultor_id);

-- Backfill from profiles
UPDATE agendamentos a
SET escola_id = (
  SELECT p.escola_id FROM profiles p
  WHERE p.user_id = a.consultor_id AND p.escola_id IS NOT NULL LIMIT 1
)
WHERE a.escola_id IS NULL
  AND EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = a.consultor_id AND p.escola_id IS NOT NULL);

-- Delete orphan records that still have no escola
DELETE FROM agendamentos WHERE escola_id IS NULL;

-- Now enforce NOT NULL
ALTER TABLE agendamentos ALTER COLUMN escola_id SET NOT NULL;