import { useState, useRef, useMemo } from 'react';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  FileDown, Users, BookOpen, CalendarCheck, AlertTriangle, Loader2, CalendarIcon,
  Check, X, Clock,
} from 'lucide-react';
import {
  format, parseISO, startOfMonth, endOfMonth, subMonths, isWithinInterval,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

type PeriodPreset = 'mes_anterior' | 'mes_atual' | 'custom';
type TabKey = 'booster' | 'faltas' | 'aulas';

const DAY_LABELS: Record<number, string> = {
  0: 'Domingo', 1: 'Segunda', 2: 'Terça', 3: 'Quarta', 4: 'Quinta', 5: 'Sexta', 6: 'Sábado',
};

const MINUTES_PER_AULA = 50;

export default function Relatorios() {
  const { profile, isAdmin, escolaIds } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('booster');
  const [selectedEscolaId, setSelectedEscolaId] = useState<string>('');
  const [selectedProfessorId, setSelectedProfessorId] = useState<string>('');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('mes_atual');
  const [customFrom, setCustomFrom] = useState<Date | undefined>();
  const [customTo, setCustomTo] = useState<Date | undefined>();
  const [exporting, setExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const activeEscolaIds = isAdmin && selectedEscolaId ? [selectedEscolaId] : (escolaIds || []);

  const dateRange = useMemo(() => {
    const now = new Date();
    switch (periodPreset) {
      case 'mes_anterior': {
        const m = subMonths(now, 1);
        return { from: startOfMonth(m), to: endOfMonth(m) };
      }
      case 'mes_atual':
        return { from: startOfMonth(now), to: endOfMonth(now) };
      case 'custom':
        return { from: customFrom || startOfMonth(now), to: customTo || endOfMonth(now) };
    }
  }, [periodPreset, customFrom, customTo]);

  // Escolas (admin)
  const { data: escolas } = useQuery({
    queryKey: ['escolas-relatorios'],
    queryFn: async () => {
      const { data } = await supabase.from('escolas').select('id, nome').eq('ativa', true).order('nome');
      return data || [];
    },
    enabled: isAdmin,
  });

  // Professores
  const { data: professores } = useQuery({
    queryKey: ['professors-relatorios', activeEscolaIds],
    queryFn: async () => {
      if (!activeEscolaIds.length) return [];
      const { data } = await supabase.rpc('get_professors_by_escolas', { _escola_ids: activeEscolaIds });
      return data || [];
    },
    enabled: activeEscolaIds.length > 0,
  });

  // Turmas do professor
  const { data: turmas } = useQuery({
    queryKey: ['turmas-relatorios', selectedProfessorId, activeEscolaIds],
    queryFn: async () => {
      let q = supabase
        .from('turmas')
        .select('id, nome, dias_semana, horario, livro_id, ped_livros(nome)')
        .eq('professor_id', selectedProfessorId);
      if (activeEscolaIds.length) q = q.in('escola_id', activeEscolaIds);
      const { data } = await q;
      return data || [];
    },
    enabled: !!selectedProfessorId,
  });

  const turmaIds = useMemo(() => turmas?.map((t) => t.id) || [], [turmas]);

  // Turma alunos
  const { data: turmaAlunos } = useQuery({
    queryKey: ['turma-alunos-relatorios', turmaIds],
    queryFn: async () => {
      if (!turmaIds.length) return [];
      const { data } = await supabase
        .from('turma_alunos')
        .select('id, turma_id, aluno_id')
        .in('turma_id', turmaIds)
        .eq('status', 'ativo');
      return data || [];
    },
    enabled: turmaIds.length > 0,
  });

  // Presenças no período
  const { data: presencas } = useQuery({
    queryKey: ['presencas-relatorios', turmaIds, dateRange.from, dateRange.to],
    queryFn: async () => {
      if (!turmaIds.length) return [];
      const { data } = await supabase
        .from('presencas')
        .select('id, turma_id, aluno_id, data_aula, presente, tipo')
        .in('turma_id', turmaIds)
        .gte('data_aula', format(dateRange.from, 'yyyy-MM-dd'))
        .lte('data_aula', format(dateRange.to, 'yyyy-MM-dd'));
      return data || [];
    },
    enabled: turmaIds.length > 0,
  });

  // Turma aulas (steps + horários reais)
  const { data: turmaAulas } = useQuery({
    queryKey: ['turma-aulas-relatorios', turmaIds, dateRange.from, dateRange.to],
    queryFn: async () => {
      if (!turmaIds.length) return [];
      const { data } = await supabase
        .from('turma_aulas')
        .select('id, turma_id, step_numero, data_prevista, data_realizada, step_override')
        .in('turma_id', turmaIds)
        .gte('data_prevista', format(dateRange.from, 'yyyy-MM-dd'))
        .lte('data_prevista', format(dateRange.to, 'yyyy-MM-dd'));
      return data || [];
    },
    enabled: turmaIds.length > 0,
  });

  // Reposições (para checagem na aba Faltas)
  const alunoIdsFaltosos = useMemo(() => {
    const ids = new Set<string>();
    presencas?.forEach((p) => { if (!p.presente) ids.add(p.aluno_id); });
    return Array.from(ids);
  }, [presencas]);

  const { data: reposicoes } = useQuery({
    queryKey: ['reposicoes-relatorios', alunoIdsFaltosos, dateRange.from, dateRange.to],
    queryFn: async () => {
      if (!alunoIdsFaltosos.length) return [];
      const { data } = await supabase
        .from('reposicoes')
        .select('id, aluno_id, data_falta, status, data_reposicao')
        .in('aluno_id', alunoIdsFaltosos);
      return data || [];
    },
    enabled: alunoIdsFaltosos.length > 0,
  });

  const { data: alunosMap } = useQuery({
    queryKey: ['alunos-relatorios', alunoIdsFaltosos],
    queryFn: async () => {
      if (!alunoIdsFaltosos.length) return {};
      const { data } = await supabase.from('alunos').select('id, nome').in('id', alunoIdsFaltosos);
      const map: Record<string, string> = {};
      data?.forEach((a) => { map[a.id] = a.nome; });
      return map;
    },
    enabled: alunoIdsFaltosos.length > 0,
  });

  const professorNome = professores?.find((p) => p.user_id === selectedProfessorId)?.nome || '';

  // ---------- Booster Stats ----------
  const boosterStats = useMemo(() => {
    if (!presencas) return { totalTurmas: 0, totalAlunos: 0, presencaPct: 0 };
    const uniqueAlunos = new Set(turmaAlunos?.map((ta) => ta.aluno_id) || []);
    const total = presencas.length;
    const presentes = presencas.filter((p) => p.presente).length;
    return {
      totalTurmas: turmas?.length || 0,
      totalAlunos: uniqueAlunos.size,
      presencaPct: total > 0 ? Math.round((presentes / total) * 100) : 0,
    };
  }, [presencas, turmas, turmaAlunos]);

  // ---------- Aba Faltas ----------
  const absenceRows = useMemo(() => {
    if (!presencas || !turmas) return [];
    const turmaMap = Object.fromEntries(turmas.map((t) => [t.id, t]));
    const aulaMap = new Map<string, number>();
    turmaAulas?.forEach((a) => {
      const key = `${a.turma_id}_${a.data_realizada || a.data_prevista}`;
      aulaMap.set(key, a.step_override || a.step_numero);
    });
    const repoMap = new Map<string, { status: string; data?: string | null }>();
    reposicoes?.forEach((r) => {
      if (r.data_falta) {
        repoMap.set(`${r.aluno_id}_${r.data_falta}`, { status: r.status, data: r.data_reposicao });
      }
    });

    return presencas
      .filter((p) => !p.presente)
      .map((p) => {
        const turma: any = turmaMap[p.turma_id];
        const dateObj = parseISO(p.data_aula);
        const stepKey = `${p.turma_id}_${p.data_aula}`;
        const step = aulaMap.get(stepKey);
        const repo = repoMap.get(`${p.aluno_id}_${p.data_aula}`);
        return {
          alunoNome: alunosMap?.[p.aluno_id] || 'Aluno',
          data: format(dateObj, 'dd/MM/yyyy'),
          diaSemana: DAY_LABELS[dateObj.getDay()],
          turmaNome: turma?.nome || '-',
          step: step ? `Step ${step}` : '-',
          professor: professorNome,
          reposicao: repo,
          sortDate: p.data_aula,
        };
      })
      .sort((a, b) => b.sortDate.localeCompare(a.sortDate));
  }, [presencas, turmas, turmaAulas, alunosMap, reposicoes, professorNome]);

  const uniqueAbsentStudents = useMemo(() => {
    const ids = new Set(presencas?.filter((p) => !p.presente).map((p) => p.aluno_id) || []);
    return ids.size;
  }, [presencas]);

  // ---------- Aba Aulas ----------
  const aulasRows = useMemo(() => {
    if (!turmaAulas || !turmas) return [];
    const turmaMap = Object.fromEntries(turmas.map((t) => [t.id, t]));
    return turmaAulas
      .filter((a) => !!a.data_realizada)
      .map((a) => {
        const turma: any = turmaMap[a.turma_id];
        const dataStr = a.data_realizada || a.data_prevista;
        return {
          turmaNome: turma?.nome || '-',
          step: a.step_override || a.step_numero,
          data: dataStr ? format(parseISO(dataStr), 'dd/MM/yyyy') : '-',
          horario: turma?.horario || '-',
          sortDate: dataStr || '',
        };
      })
      .sort((a, b) => b.sortDate.localeCompare(a.sortDate));
  }, [turmaAulas, turmas]);

  const aulasStats = useMemo(() => {
    const total = aulasRows.length;
    const totalMinutos = total * MINUTES_PER_AULA;
    const horas = Math.floor(totalMinutos / 60);
    const mins = totalMinutos % 60;
    return { total, horas, mins };
  }, [aulasRows]);

  // ---------- PDF ----------
  const handleExportPdf = async () => {
    if (!reportRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      let heightLeft = pdfHeight;
      let position = 0;
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pdf.internal.pageSize.getHeight();
      while (heightLeft > 0) {
        position -= pdf.internal.pageSize.getHeight();
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pdf.internal.pageSize.getHeight();
      }
      const profSlug = professorNome.replace(/\s+/g, '-').toLowerCase() || 'professor';
      pdf.save(`relatorio-${activeTab}-${profSlug}.pdf`);
    } finally {
      setExporting(false);
    }
  };

  const hasData = !!selectedProfessorId;

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Relatórios</h1>
            <p className="text-sm text-muted-foreground">Booster, faltas e aulas por professor</p>
          </div>
          {hasData && (
            <Button onClick={handleExportPdf} disabled={exporting} className="gap-2">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Exportar PDF
            </Button>
          )}
        </div>

        {/* Filtros globais */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {isAdmin && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Escola</label>
                  <Select value={selectedEscolaId} onValueChange={(v) => { setSelectedEscolaId(v); setSelectedProfessorId(''); }}>
                    <SelectTrigger><SelectValue placeholder="Selecione a escola" /></SelectTrigger>
                    <SelectContent>
                      {escolas?.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Professor</label>
                <Select value={selectedProfessorId} onValueChange={setSelectedProfessorId}>
                  <SelectTrigger><SelectValue placeholder="Selecione o professor" /></SelectTrigger>
                  <SelectContent>
                    {professores?.map((p) => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Período</label>
                <Select value={periodPreset} onValueChange={(v) => setPeriodPreset(v as PeriodPreset)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mes_anterior">Mês Anterior</SelectItem>
                    <SelectItem value="mes_atual">Este Mês</SelectItem>
                    <SelectItem value="custom">Personalizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {periodPreset === 'custom' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Datas</label>
                  <div className="flex gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm" className={cn('flex-1 justify-start text-left font-normal text-xs', !customFrom && 'text-muted-foreground')}>
                          <CalendarIcon className="h-3 w-3 mr-1" />
                          {customFrom ? format(customFrom, 'dd/MM/yy') : 'De'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={customFrom} onSelect={setCustomFrom} className="p-3 pointer-events-auto" />
                      </PopoverContent>
                    </Popover>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm" className={cn('flex-1 justify-start text-left font-normal text-xs', !customTo && 'text-muted-foreground')}>
                          <CalendarIcon className="h-3 w-3 mr-1" />
                          {customTo ? format(customTo, 'dd/MM/yy') : 'Até'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={customTo} onSelect={setCustomTo} className="p-3 pointer-events-auto" />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {!hasData && (
          <div className="text-center py-16 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>Selecione um professor para visualizar os relatórios.</p>
          </div>
        )}

        {hasData && (
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabKey)}>
            <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-flex">
              <TabsTrigger value="booster">Booster Professor</TabsTrigger>
              <TabsTrigger value="faltas">Faltas</TabsTrigger>
              <TabsTrigger value="aulas">Aulas</TabsTrigger>
            </TabsList>

            <div ref={reportRef} className="space-y-4 mt-4 bg-background p-1">
              <div className="text-center py-2">
                <p className="text-sm text-muted-foreground">
                  Período: {format(dateRange.from, 'dd/MM/yyyy')} — {format(dateRange.to, 'dd/MM/yyyy')}
                  {' · '}Professor: <span className="font-medium text-foreground">{professorNome}</span>
                </p>
              </div>

              {/* ───── Booster ───── */}
              <TabsContent value="booster" className="space-y-6 mt-0">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="pt-6 text-center">
                      <BookOpen className="h-8 w-8 mx-auto mb-2 text-primary" />
                      <p className="text-3xl font-bold text-foreground">{boosterStats.totalTurmas}</p>
                      <p className="text-sm text-muted-foreground">Turmas</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6 text-center">
                      <Users className="h-8 w-8 mx-auto mb-2 text-primary" />
                      <p className="text-3xl font-bold text-foreground">{boosterStats.totalAlunos}</p>
                      <p className="text-sm text-muted-foreground">Alunos</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6 text-center">
                      <CalendarCheck className="h-8 w-8 mx-auto mb-2 text-primary" />
                      <p className={cn('text-3xl font-bold', boosterStats.presencaPct >= 80 ? 'text-green-600' : boosterStats.presencaPct >= 60 ? 'text-yellow-600' : 'text-red-600')}>{boosterStats.presencaPct}%</p>
                      <p className="text-sm text-muted-foreground">Presença Geral</p>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <AlertTriangle className="h-5 w-5 text-destructive" />
                      Detalhamento de Faltas
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {uniqueAbsentStudents} aluno(s) com falta · {absenceRows.length} falta(s) no período
                    </p>
                  </CardHeader>
                  <CardContent>
                    {absenceRows.length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Nenhuma falta registrada no período.</p>
                    ) : (
                      <div className="rounded-md border overflow-auto max-h-[500px]">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Aluno</TableHead>
                              <TableHead>Data</TableHead>
                              <TableHead>Dia da Semana</TableHead>
                              <TableHead>Turma</TableHead>
                              <TableHead>Step</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {absenceRows.map((row, i) => (
                              <TableRow key={i}>
                                <TableCell className="font-medium">{row.alunoNome}</TableCell>
                                <TableCell>{row.data}</TableCell>
                                <TableCell>{row.diaSemana}</TableCell>
                                <TableCell>{row.turmaNome}</TableCell>
                                <TableCell>{row.step}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ───── Faltas ───── */}
              <TabsContent value="faltas" className="space-y-4 mt-0">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <AlertTriangle className="h-5 w-5 text-destructive" />
                      Relatório de Faltas
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {absenceRows.length} falta(s) · {uniqueAbsentStudents} aluno(s) afetado(s)
                    </p>
                  </CardHeader>
                  <CardContent>
                    {absenceRows.length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Nenhuma falta no período.</p>
                    ) : (
                      <div className="rounded-md border overflow-auto max-h-[600px]">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Aluno</TableHead>
                              <TableHead>Turma</TableHead>
                              <TableHead>Step</TableHead>
                              <TableHead>Professor</TableHead>
                              <TableHead>Data da Aula</TableHead>
                              <TableHead className="text-center">Reposição feita?</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {absenceRows.map((row, i) => (
                              <TableRow key={i}>
                                <TableCell className="font-medium">{row.alunoNome}</TableCell>
                                <TableCell>{row.turmaNome}</TableCell>
                                <TableCell>{row.step}</TableCell>
                                <TableCell>{row.professor || '-'}</TableCell>
                                <TableCell>{row.data}</TableCell>
                                <TableCell className="text-center">
                                  {row.reposicao?.status === 'realizada' ? (
                                    <Badge variant="outline" className="bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30 gap-1">
                                      <Check className="h-3 w-3" />
                                      Sim
                                    </Badge>
                                  ) : row.reposicao?.status === 'pendente' ? (
                                    <Badge variant="outline" className="bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30 gap-1">
                                      <Clock className="h-3 w-3" />
                                      Pendente
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30 gap-1">
                                      <X className="h-3 w-3" />
                                      Não
                                    </Badge>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* ───── Aulas ───── */}
              <TabsContent value="aulas" className="space-y-4 mt-0">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <BookOpen className="h-5 w-5 text-primary" />
                      Relatório de Aulas
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Aulas efetivamente realizadas pelo professor no período.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {aulasRows.length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Nenhuma aula realizada no período.</p>
                    ) : (
                      <>
                        <div className="rounded-md border overflow-auto max-h-[500px]">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Turma</TableHead>
                                <TableHead>Step</TableHead>
                                <TableHead>Data</TableHead>
                                <TableHead>Horário</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {aulasRows.map((row, i) => (
                                <TableRow key={i}>
                                  <TableCell className="font-medium">{row.turmaNome}</TableCell>
                                  <TableCell>Step {row.step}</TableCell>
                                  <TableCell>{row.data}</TableCell>
                                  <TableCell>{row.horario}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                          <div className="text-center p-4 rounded-lg bg-primary/10">
                            <p className="text-3xl font-bold text-primary">{aulasStats.total}</p>
                            <p className="text-sm text-muted-foreground">Total de aulas</p>
                          </div>
                          <div className="text-center p-4 rounded-lg bg-muted/50">
                            <p className="text-3xl font-bold text-foreground">
                              {aulasStats.horas}h{aulasStats.mins > 0 ? ` ${aulasStats.mins}min` : ''}
                            </p>
                            <p className="text-sm text-muted-foreground">Total de horas-aula ({MINUTES_PER_AULA}min/aula)</p>
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </div>
          </Tabs>
        )}
      </div>
    </PedagogicoLayout>
  );
}
