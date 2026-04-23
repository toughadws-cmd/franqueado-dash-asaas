import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useState, useMemo } from 'react';
import { differenceInMonths } from 'date-fns';
import type { Aluno } from '@/hooks/useAlunos';
import type { Presenca } from '@/hooks/usePresencas';

interface TurmaData {
  id: string;
  nome: string;
  escola_id: string;
  curso_id: string | null;
  livro_id: string | null;
  professor_id: string | null;
  aula_atual: number;
  status: string;
  max_alunos: number | null;
  horario?: string | null;
  dias_semana?: string | null;
}

interface TurmaAlunoData {
  id: string;
  turma_id: string;
  aluno_id: string;
}

interface PedLivro {
  id: string;
  nome: string;
  curso_id: string;
  total_aulas: number;
}

interface PedCurso {
  id: string;
  nome: string;
  cor: string;
}

interface ProfileData {
  user_id: string;
  nome: string;
}

interface CardDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cardType: string;
  alunos: Aluno[];
  turmas: TurmaData[];
  turmaAlunos: TurmaAlunoData[];
  presencas: Presenca[];
  livros: PedLivro[];
  cursos: PedCurso[];
  profiles?: ProfileData[];
}

function formatTempo(dataIngresso: string): string {
  const months = differenceInMonths(new Date(), new Date(dataIngresso));
  if (months < 1) return '< 1 mês';
  if (months < 12) return `${months} meses`;
  return `${(months / 12).toFixed(1)} anos`;
}

function getDesempenho(alunoId: string, presencas: Presenca[]): { label: string; color: string } {
  const ap = presencas.filter(p => p.aluno_id === alunoId);
  if (ap.length === 0) return { label: 'Sem dados', color: 'bg-muted text-muted-foreground' };
  const perc = (ap.filter(p => p.presente).length / ap.length) * 100;
  if (perc < 50) return { label: 'UTI', color: 'bg-red-500 text-white' };
  if (perc < 70) return { label: 'Estável', color: 'bg-amber-500 text-white' };
  if (perc < 90) return { label: 'Bom', color: 'bg-blue-500 text-white' };
  return { label: 'Ótimo', color: 'bg-emerald-500 text-white' };
}

function getModulo(alunoId: string, turmaAlunos: TurmaAlunoData[], turmas: TurmaData[], livros: PedLivro[]): string {
  const tas = turmaAlunos.filter(ta => ta.aluno_id === alunoId);
  if (tas.length === 0) return '—';
  const turma = turmas.find(t => t.id === tas[tas.length - 1].turma_id);
  if (!turma?.livro_id) return '—';
  const livro = livros.find(l => l.id === turma.livro_id);
  return livro?.nome || '—';
}

export function CardDetailDialog({
  open, onOpenChange, cardType, alunos, turmas, turmaAlunos, presencas, livros, cursos, profiles = [],
}: CardDetailDialogProps) {
  const [searchName, setSearchName] = useState('');
  const [filterModulo, setFilterModulo] = useState('all');
  const [filterDesempenho, setFilterDesempenho] = useState('all');

  const moduloOptions = useMemo(() => {
    const set = new Set<string>();
    alunos.forEach(a => {
      const m = getModulo(a.id, turmaAlunos, turmas, livros);
      if (m !== '—') set.add(m);
    });
    return Array.from(set).sort();
  }, [alunos, turmaAlunos, turmas, livros]);

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const isTurmaCard = ['Turmas Abertas', 'Média Alunos/Turma', 'Turmas Finalizando', 'Turmas s/ Presença'].includes(cardType);

  // Filter turmas data
  const filteredTurmas = useMemo(() => {
    let data: (TurmaData & { cursoNome?: string; livroNome?: string; professorNome?: string; qtdAlunos: number; totalAulas?: number })[] = [];

    const turmasAbertas = turmas.filter(t => t.status === 'aberta');

    const enrich = (t: TurmaData) => {
      const curso = cursos.find(c => c.id === t.curso_id);
      const livro = livros.find(l => l.id === t.livro_id);
      const prof = profiles.find(p => p.user_id === t.professor_id);
      const qtd = turmaAlunos.filter(ta => ta.turma_id === t.id).length;
      return { ...t, cursoNome: curso?.nome, livroNome: livro?.nome, professorNome: prof?.nome, qtdAlunos: qtd, totalAulas: livro?.total_aulas };
    };

    if (cardType === 'Turmas Abertas' || cardType === 'Média Alunos/Turma') {
      data = turmasAbertas.map(enrich);
    } else if (cardType === 'Turmas Finalizando') {
      data = turmasAbertas.filter(t => {
        const livro = livros.find(l => l.id === t.livro_id);
        return livro && livro.total_aulas > 0 && t.aula_atual >= livro.total_aulas - 5;
      }).map(enrich);
    } else if (cardType === 'Turmas s/ Presença') {
      data = turmasAbertas.filter(t => {
        return !presencas.some(p => p.turma_id === t.id && new Date(p.data_aula) >= weekAgo);
      }).map(enrich);
    }

    if (searchName) {
      data = data.filter(t => t.nome.toLowerCase().includes(searchName.toLowerCase()));
    }
    return data;
  }, [cardType, turmas, turmaAlunos, presencas, livros, cursos, profiles, searchName, weekAgo]);

  // Filter alunos data
  const filteredAlunos = useMemo(() => {
    if (isTurmaCard) return [];

    let data = [...alunos];

    if (cardType === 'Alunos Ativos') data = data.filter(a => a.status === 'ativo');
    else if (cardType === 'Trancados') data = data.filter(a => a.status === 'trancado');
    else if (cardType === 'Cancelados') data = data.filter(a => a.status === 'cancelado');
    else if (cardType === 'Faltas') data = data.filter(a => a.status === 'ativo');
    else if (cardType === 'Renovações') data = data.filter(a => a.data_renovacao);
    else if (cardType === 'Churn Mensal') data = data.filter(a => a.data_cancelamento && new Date(a.data_cancelamento) >= startOfMonth);
    // Lifetime and Desempenho: all alunos

    if (searchName) {
      data = data.filter(a => a.nome.toLowerCase().includes(searchName.toLowerCase()));
    }

    if (filterModulo !== 'all') {
      data = data.filter(a => getModulo(a.id, turmaAlunos, turmas, livros) === filterModulo);
    }

    if (filterDesempenho !== 'all') {
      data = data.filter(a => getDesempenho(a.id, presencas).label === filterDesempenho);
    }

    return data;
  }, [cardType, alunos, searchName, filterModulo, filterDesempenho, turmaAlunos, turmas, livros, presencas, startOfMonth, isTurmaCard]);

  const showDesempenho = ['Alunos Ativos', 'Desempenho'].includes(cardType);
  const showFaltas = cardType === 'Faltas';

  const getTitle = () => {
    const titles: Record<string, string> = {
      'Alunos Ativos': 'Alunos Ativos',
      'Trancados': 'Alunos Trancados',
      'Cancelados': 'Alunos Cancelados',
      'Faltas': 'Faltas do Mês',
      'Renovações': 'Renovações',
      'Turmas Abertas': 'Turmas Abertas',
      'Média Alunos/Turma': 'Turmas Abertas (Média)',
      'Turmas Finalizando': 'Turmas Finalizando',
      'Turmas s/ Presença': 'Turmas sem Presença',
      'Lifetime (meses)': 'Lifetime dos Alunos',
      'Churn Mensal': 'Churn do Mês',
    };
    return titles[cardType] || cardType;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{getTitle()}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap gap-2 mb-4">
          <Input
            placeholder="Buscar por nome..."
            value={searchName}
            onChange={e => setSearchName(e.target.value)}
            className="max-w-xs"
          />
          {!isTurmaCard && moduloOptions.length > 0 && (
            <Select value={filterModulo} onValueChange={setFilterModulo}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Módulo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os módulos</SelectItem>
                {moduloOptions.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {showDesempenho && (
            <Select value={filterDesempenho} onValueChange={setFilterDesempenho}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Desempenho" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="UTI">UTI</SelectItem>
                <SelectItem value="Estável">Estável</SelectItem>
                <SelectItem value="Bom">Bom</SelectItem>
                <SelectItem value="Ótimo">Ótimo</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        {isTurmaCard ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Turma</TableHead>
                <TableHead>Curso</TableHead>
                <TableHead>Dia</TableHead>
                <TableHead>Horário</TableHead>
                <TableHead>Professor</TableHead>
                <TableHead>Alunos</TableHead>
                <TableHead>Progresso</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTurmas.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Nenhum resultado</TableCell></TableRow>
              ) : filteredTurmas.map(t => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.nome}</TableCell>
                  <TableCell>{t.cursoNome || '—'}</TableCell>
                  <TableCell>{t.dias_semana || '—'}</TableCell>
                  <TableCell>{t.horario || '—'}</TableCell>
                  <TableCell>{t.professorNome || '—'}</TableCell>
                  <TableCell>{t.qtdAlunos}</TableCell>
                  <TableCell>{t.totalAulas ? `${t.aula_atual}/${t.totalAulas}` : `${t.aula_atual}`}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Módulo</TableHead>
                <TableHead>Tempo na Escola</TableHead>
                {showDesempenho && <TableHead>Desempenho</TableHead>}
                {showFaltas && <TableHead>Aulas</TableHead>}
                {showFaltas && <TableHead>Faltas</TableHead>}
                {showFaltas && <TableHead>% Presença</TableHead>}
                {cardType === 'Trancados' && <TableHead>Data Trancamento</TableHead>}
                {cardType === 'Cancelados' && <TableHead>Data Cancelamento</TableHead>}
                {(cardType === 'Churn Mensal') && <TableHead>Data Cancelamento</TableHead>}
                {cardType === 'Renovações' && <TableHead>Data Renovação</TableHead>}
                {cardType === 'Lifetime (meses)' && <TableHead>Status</TableHead>}
                {cardType === 'Lifetime (meses)' && <TableHead>Lifetime</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAlunos.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Nenhum resultado</TableCell></TableRow>
              ) : filteredAlunos.map(a => {
                const modulo = getModulo(a.id, turmaAlunos, turmas, livros);
                const tempo = a.data_ingresso ? formatTempo(a.data_ingresso) : '—';
                const desemp = getDesempenho(a.id, presencas);
                const ap = presencas.filter(p => p.aluno_id === a.id);
                const thisMonthAp = ap.filter(p => {
                  const d = new Date(p.data_aula);
                  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
                });
                const faltas = thisMonthAp.filter(p => !p.presente).length;
                const presPerc = thisMonthAp.length > 0 ? ((thisMonthAp.filter(p => p.presente).length / thisMonthAp.length) * 100).toFixed(0) : '—';
                const lifetime = a.data_ingresso
                  ? differenceInMonths(a.data_cancelamento ? new Date(a.data_cancelamento) : now, new Date(a.data_ingresso))
                  : 0;

                return (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.nome}</TableCell>
                    <TableCell>{modulo}</TableCell>
                    <TableCell>{tempo}</TableCell>
                    {showDesempenho && (
                      <TableCell>
                        <Badge className={desemp.color}>{desemp.label}</Badge>
                      </TableCell>
                    )}
                    {showFaltas && <TableCell>{thisMonthAp.length}</TableCell>}
                    {showFaltas && <TableCell>{faltas}</TableCell>}
                    {showFaltas && <TableCell>{presPerc}%</TableCell>}
                    {cardType === 'Trancados' && <TableCell>{a.data_trancamento || '—'}</TableCell>}
                    {cardType === 'Cancelados' && <TableCell>{a.data_cancelamento || '—'}</TableCell>}
                    {cardType === 'Churn Mensal' && <TableCell>{a.data_cancelamento || '—'}</TableCell>}
                    {cardType === 'Renovações' && <TableCell>{a.data_renovacao || '—'}</TableCell>}
                    {cardType === 'Lifetime (meses)' && (
                      <TableCell>
                        <Badge variant={a.status === 'ativo' ? 'default' : a.status === 'trancado' ? 'secondary' : 'destructive'}>
                          {a.status}
                        </Badge>
                      </TableCell>
                    )}
                    {cardType === 'Lifetime (meses)' && <TableCell>{lifetime} meses</TableCell>}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        <p className="text-xs text-muted-foreground mt-2">
          {isTurmaCard ? `${filteredTurmas.length} turma(s)` : `${filteredAlunos.length} aluno(s)`}
        </p>
      </DialogContent>
    </Dialog>
  );
}
