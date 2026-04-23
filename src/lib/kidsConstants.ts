// ID do curso "Kids" no banco — usa critérios qualitativos (Bad/Fine/Great)
// em vez de notas numéricas.
export const KIDS_CURSO_ID = '69e0cef9-8eb8-49c1-9278-581d43c3b78d';

export type ConceitoKids = 'Bad' | 'Fine' | 'Great';

export const CONCEITOS_KIDS: ConceitoKids[] = ['Bad', 'Fine', 'Great'];

export const conceitoBadgeClasses = (c?: string | null) => {
  switch (c) {
    case 'Great':
      return 'bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30';
    case 'Fine':
      return 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30';
    case 'Bad':
      return 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
};

/**
 * Decide se uma turma/livro pertence ao curso Kids.
 * Aceita: livroId + array de livros (com curso_id) OU cursoId direto.
 */
export const isKidsCurso = (cursoId?: string | null) => cursoId === KIDS_CURSO_ID;

export const isKidsLivro = (
  livroId: string | null | undefined,
  livros: Array<{ id: string; curso_id: string }>,
) => {
  if (!livroId) return false;
  const livro = livros.find((l) => l.id === livroId);
  return !!livro && livro.curso_id === KIDS_CURSO_ID;
};
