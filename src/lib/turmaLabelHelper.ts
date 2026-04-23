/**
 * Format a turma label with rich context: BookName DiaSemana Horário Professor
 * Example: "Adventure One  Seg  14:00  Julia"
 */
export function formatTurmaLabel(
  turma: { nome: string; dias_semana?: string | null; horario?: string | null; professor_id?: string | null; livro_id?: string | null },
  livros?: { id: string; nome: string }[],
  professores?: { user_id: string; nome: string }[]
): string {
  const livroNome = livros?.find(l => l.id === turma.livro_id)?.nome || turma.nome;
  const dia = turma.dias_semana || '';
  const horario = turma.horario?.split(' ')[0] || '';
  const profNome = professores?.find(p => p.user_id === turma.professor_id)?.nome?.split(' ')[0] || '';
  
  const parts = [livroNome, dia, horario, profNome].filter(Boolean);
  return parts.join('  ');
}
