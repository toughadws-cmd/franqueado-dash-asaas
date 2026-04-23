import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { CalendarIcon } from 'lucide-react';
import { format, isToday, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import type { Turma, TurmaAluno } from '@/hooks/useTurmas';
import type { Aluno } from '@/hooks/useAlunos';
import type { Presenca } from '@/hooks/usePresencas';
import type { PedCurso, PedLivro } from '@/hooks/usePedCursos';

type PeriodFilter = 'all' | 'today' | 'week' | 'month' | 'custom';

interface ProfessorDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  professor: { user_id: string; nome: string } | null;
  turmas: Turma[];
  turmaAlunos: TurmaAluno[];
  alunos: Aluno[];
  presencas: Presenca[];
  cursos: PedCurso[];
  livros: PedLivro[];
}

export function ProfessorDetailDialog({
  open, onOpenChange, professor, turmas, turmaAlunos, alunos, presencas, cursos, livros,
}: ProfessorDetailDialogProps) {
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [customFrom, setCustomFrom] = useState<Date | undefined>();
  const [customTo, setCustomTo] = useState<Date | undefined>();

  const profTurmas = useMemo(() =>
    turmas.filter(t => t.professor_id === professor?.user_id),
    [turmas, professor]
  );

  const profTurmaIds = useMemo(() => profTurmas.map(t => t.id), [profTurmas]);

  const profPresencas = useMemo(() =>
    presencas.filter(p => profTurmaIds.includes(p.turma_id)),
    [presencas, profTurmaIds]
  );

  const filteredPresencas = useMemo(() => {
    if (periodFilter === 'all') return profPresencas;
    const now = new Date();
    return profPresencas.filter(p => {
      const d = new Date(p.data_aula);
      switch (periodFilter) {
        case 'today': return isToday(d);
        case 'week': return isWithinInterval(d, { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) });
        case 'month': return isWithinInterval(d, { start: startOfMonth(now), end: endOfMonth(now) });
        case 'custom':
          if (customFrom && customTo) return isWithinInterval(d, { start: customFrom, end: customTo });
          if (customFrom) return d >= customFrom;
          return true;
        default: return true;
      }
    });
  }, [profPresencas, periodFilter, customFrom, customTo]);

  const presencaGeral = useMemo(() => {
    if (filteredPresencas.length === 0) return 0;
    return Math.round((filteredPresencas.filter(p => p.presente).length / filteredPresencas.length) * 100);
  }, [filteredPresencas]);

  const alunoIds = useMemo(() =>
    [...new Set(turmaAlunos.filter(ta => profTurmaIds.includes(ta.turma_id) && ta.status === 'ativo').map(ta => ta.aluno_id))],
    [turmaAlunos, profTurmaIds]
  );

  const cursoMap = useMemo(() => {
    const m: Record<string, string> = {};
    cursos.forEach(c => { m[c.id] = c.nome; });
    return m;
  }, [cursos]);

  const livroMap = useMemo(() => {
    const m: Record<string, string> = {};
    livros.forEach(l => { m[l.id] = l.nome; });
    return m;
  }, [livros]);

  const turmasData = useMemo(() =>
    profTurmas.map(t => {
      const tp = filteredPresencas.filter(p => p.turma_id === t.id);
      const perc = tp.length > 0 ? Math.round((tp.filter(p => p.presente).length / tp.length) * 100) : 0;
      const qtdAlunos = turmaAlunos.filter(ta => ta.turma_id === t.id && ta.status === 'ativo').length;
      return {
        id: t.id, nome: t.nome,
        curso: t.curso_id ? cursoMap[t.curso_id] || '—' : '—',
        livro: t.livro_id ? livroMap[t.livro_id] || '—' : '—',
        alunos: qtdAlunos, presenca: perc,
      };
    }).sort((a, b) => b.presenca - a.presenca),
    [profTurmas, filteredPresencas, turmaAlunos, cursoMap, livroMap]
  );

  const alunosData = useMemo(() =>
    alunoIds.map(aId => {
      const aluno = alunos.find(a => a.id === aId);
      const alunoTurmaIds = turmaAlunos.filter(ta => ta.aluno_id === aId && profTurmaIds.includes(ta.turma_id)).map(ta => ta.turma_id);
      const ap = filteredPresencas.filter(p => p.aluno_id === aId);
      const totalAulas = ap.length;
      const faltas = ap.filter(p => !p.presente).length;
      const perc = totalAulas > 0 ? Math.round(((totalAulas - faltas) / totalAulas) * 100) : 0;
      const turma = alunoTurmaIds.length > 0 ? profTurmas.find(t => t.id === alunoTurmaIds[0]) : null;
      return { id: aId, nome: aluno?.nome || 'Aluno', turma: turma?.nome || '—', totalAulas, faltas, presenca: perc };
    }).sort((a, b) => a.presenca - b.presenca),
    [alunoIds, alunos, turmaAlunos, profTurmaIds, filteredPresencas, profTurmas]
  );

  const presencaPorLivro = useMemo(() => {
    const groups: Record<string, { total: number; presentes: number }> = {};
    filteredPresencas.forEach(p => {
      const turma = profTurmas.find(t => t.id === p.turma_id);
      const livroNome = turma?.livro_id ? livroMap[turma.livro_id] || 'Sem livro' : 'Sem livro';
      if (!groups[livroNome]) groups[livroNome] = { total: 0, presentes: 0 };
      groups[livroNome].total++;
      if (p.presente) groups[livroNome].presentes++;
    });
    return Object.entries(groups).map(([livro, v]) => ({
      livro, presenca: v.total > 0 ? Math.round((v.presentes / v.total) * 100) : 0, totalAulas: v.total,
    })).sort((a, b) => b.presenca - a.presenca);
  }, [filteredPresencas, profTurmas, livroMap]);

  if (!professor) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{professor.nome}</DialogTitle>
        </DialogHeader>

        {/* Filtro de período */}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={periodFilter} onValueChange={(v) => setPeriodFilter(v as PeriodFilter)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os períodos</SelectItem>
              <SelectItem value="today">Hoje</SelectItem>
              <SelectItem value="week">Esta semana</SelectItem>
              <SelectItem value="month">Este mês</SelectItem>
              <SelectItem value="custom">Personalizado</SelectItem>
            </SelectContent>
          </Select>

          {periodFilter === 'custom' && (
            <>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-[140px] justify-start text-left font-normal", !customFrom && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {customFrom ? format(customFrom, 'dd/MM/yyyy') : 'De'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={customFrom} onSelect={setCustomFrom} locale={ptBR} className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-[140px] justify-start text-left font-normal", !customTo && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {customTo ? format(customTo, 'dd/MM/yyyy') : 'Até'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={customTo} onSelect={setCustomTo} locale={ptBR} className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </>
          )}
        </div>

        {/* Resumo */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card><CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-foreground">{profTurmas.length}</p>
            <p className="text-xs text-muted-foreground">Turmas</p>
          </CardContent></Card>
          <Card><CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-foreground">{alunoIds.length}</p>
            <p className="text-xs text-muted-foreground">Alunos</p>
          </CardContent></Card>
          <Card><CardContent className="p-3 text-center">
            <p className="text-2xl font-bold text-foreground">{filteredPresencas.length}</p>
            <p className="text-xs text-muted-foreground">Registros</p>
          </CardContent></Card>
          <Card><CardContent className="p-3 text-center">
            <p className={`text-2xl font-bold ${presencaGeral >= 80 ? 'text-green-600' : presencaGeral >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>{presencaGeral}%</p>
            <p className="text-xs text-muted-foreground">Presença Geral</p>
          </CardContent></Card>
        </div>

        {/* Turmas */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Turmas</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Turma</TableHead><TableHead>Curso</TableHead><TableHead>Livro</TableHead>
                <TableHead className="text-center">Alunos</TableHead><TableHead className="text-center">Presença</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {turmasData.map(t => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.nome}</TableCell>
                    <TableCell>{t.curso}</TableCell><TableCell>{t.livro}</TableCell>
                    <TableCell className="text-center">{t.alunos}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={t.presenca >= 80 ? 'default' : 'destructive'}>{t.presenca}%</Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {turmasData.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Nenhuma turma</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Presença por Livro */}
        {presencaPorLivro.length > 0 && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Presença por Livro</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Livro</TableHead><TableHead className="text-center">Aulas</TableHead><TableHead className="text-center">Presença</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {presencaPorLivro.map(l => (
                    <TableRow key={l.livro}>
                      <TableCell className="font-medium">{l.livro}</TableCell>
                      <TableCell className="text-center">{l.totalAulas}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={l.presenca >= 80 ? 'default' : 'destructive'}>{l.presenca}%</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Alunos */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Alunos ({alunosData.length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[300px] overflow-y-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Aluno</TableHead><TableHead>Turma</TableHead>
                  <TableHead className="text-center">Aulas</TableHead><TableHead className="text-center">Faltas</TableHead><TableHead className="text-center">Presença</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {alunosData.map(a => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.nome}</TableCell>
                      <TableCell>{a.turma}</TableCell>
                      <TableCell className="text-center">{a.totalAulas}</TableCell>
                      <TableCell className="text-center">{a.faltas}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={a.presenca >= 80 ? 'default' : 'destructive'}>{a.presenca}%</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {alunosData.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Nenhum aluno</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </DialogContent>
    </Dialog>
  );
}
