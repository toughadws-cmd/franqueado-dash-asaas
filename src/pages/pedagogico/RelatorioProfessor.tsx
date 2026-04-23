import { useState, useRef, useMemo } from 'react';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FileDown, Users, BookOpen, CalendarCheck, AlertTriangle, Loader2, CalendarIcon } from 'lucide-react';
import { format, parseISO, startOfMonth, endOfMonth, startOfWeek, endOfWeek, subDays, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

type PeriodPreset = 'mes_atual' | 'semana_atual' | 'ultimos_30' | 'custom';

const DAY_LABELS: Record<number, string> = {
  0: 'Domingo', 1: 'Segunda', 2: 'Terça', 3: 'Quarta', 4: 'Quinta', 5: 'Sexta', 6: 'Sábado',
};

export default function RelatorioProfessor() {
  const { profile, isAdmin, isFranqueado, isCoordenadorPedagogico, escolaIds } = useAuth();
  const [selectedEscolaId, setSelectedEscolaId] = useState<string>('');
  const [selectedProfessorId, setSelectedProfessorId] = useState<string>('');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('mes_atual');
  const [customFrom, setCustomFrom] = useState<Date | undefined>();
  const [customTo, setCustomTo] = useState<Date | undefined>();
  const [exporting, setExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const escolaId = isAdmin ? selectedEscolaId : (profile?.escola_id || (escolaIds?.length ? escolaIds[0] : ''));
  const activeEscolaIds = isAdmin && selectedEscolaId ? [selectedEscolaId] : (escolaIds || []);

  // Date range
  const dateRange = useMemo(() => {
    const now = new Date();
    switch (periodPreset) {
      case 'mes_atual': return { from: startOfMonth(now), to: endOfMonth(now) };
      case 'semana_atual': return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
      case 'ultimos_30': return { from: subDays(now, 30), to: now };
      case 'custom': return { from: customFrom || startOfMonth(now), to: customTo || endOfMonth(now) };
    }
  }, [periodPreset, customFrom, customTo]);

  // Escolas (admin)
  const { data: escolas } = useQuery({
    queryKey: ['escolas-rp'],
    queryFn: async () => {
      const { data } = await supabase.from('escolas').select('id, nome').eq('ativa', true).order('nome');
      return data || [];
    },
    enabled: isAdmin,
  });

  // Professors
  const { data: professores } = useQuery({
    queryKey: ['professors-rp', activeEscolaIds],
    queryFn: async () => {
      if (!activeEscolaIds.length) return [];
      const { data } = await supabase.rpc('get_professors_by_escolas', { _escola_ids: activeEscolaIds });
      return data || [];
    },
    enabled: activeEscolaIds.length > 0,
  });

  // Turmas do professor
  const { data: turmas } = useQuery({
    queryKey: ['turmas-rp', selectedProfessorId, activeEscolaIds],
    queryFn: async () => {
      let q = supabase.from('turmas').select('id, nome, dias_semana, livro_id, ped_livros(nome)').eq('professor_id', selectedProfessorId);
      if (activeEscolaIds.length) q = q.in('escola_id', activeEscolaIds);
      const { data } = await q;
      return data || [];
    },
    enabled: !!selectedProfessorId,
  });

  const turmaIds = useMemo(() => turmas?.map(t => t.id) || [], [turmas]);

  // Turma alunos
  const { data: turmaAlunos } = useQuery({
    queryKey: ['turma-alunos-rp', turmaIds],
    queryFn: async () => {
      if (!turmaIds.length) return [];
      const { data } = await supabase.from('turma_alunos').select('id, turma_id, aluno_id').in('turma_id', turmaIds).eq('status', 'ativo');
      return data || [];
    },
    enabled: turmaIds.length > 0,
  });

  // Presencas no periodo
  const { data: presencas, isLoading: loadingPresencas } = useQuery({
    queryKey: ['presencas-rp', turmaIds, dateRange.from, dateRange.to],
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

  // Turma aulas (for step mapping)
  const { data: turmaAulas } = useQuery({
    queryKey: ['turma-aulas-rp', turmaIds, dateRange.from, dateRange.to],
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

  // Alunos names
  const alunoIds = useMemo(() => {
    const ids = new Set<string>();
    presencas?.forEach(p => { if (!p.presente) ids.add(p.aluno_id); });
    return Array.from(ids);
  }, [presencas]);

  const { data: alunosMap } = useQuery({
    queryKey: ['alunos-rp', alunoIds],
    queryFn: async () => {
      if (!alunoIds.length) return {};
      const { data } = await supabase.from('alunos').select('id, nome').in('id', alunoIds);
      const map: Record<string, string> = {};
      data?.forEach(a => { map[a.id] = a.nome; });
      return map;
    },
    enabled: alunoIds.length > 0,
  });

  // Computed stats
  const stats = useMemo(() => {
    if (!presencas) return { totalTurmas: 0, totalAlunos: 0, presencaPct: 0 };
    const uniqueAlunos = new Set(turmaAlunos?.map(ta => ta.aluno_id) || []);
    const total = presencas.length;
    const presentes = presencas.filter(p => p.presente).length;
    return {
      totalTurmas: turmas?.length || 0,
      totalAlunos: uniqueAlunos.size,
      presencaPct: total > 0 ? Math.round((presentes / total) * 100) : 0,
    };
  }, [presencas, turmas, turmaAlunos]);

  // Absence rows
  const absenceRows = useMemo(() => {
    if (!presencas || !turmas) return [];
    const turmaMap = Object.fromEntries(turmas.map(t => [t.id, t]));
    const aulaMap = new Map<string, number>();
    turmaAulas?.forEach(a => {
      const key = `${a.turma_id}_${a.data_realizada || a.data_prevista}`;
      aulaMap.set(key, a.step_override || a.step_numero);
    });

    return presencas
      .filter(p => !p.presente)
      .map(p => {
        const turma = turmaMap[p.turma_id];
        const dateObj = parseISO(p.data_aula);
        const stepKey = `${p.turma_id}_${p.data_aula}`;
        const step = aulaMap.get(stepKey);
        return {
          alunoNome: alunosMap?.[p.aluno_id] || 'Aluno',
          data: format(dateObj, 'dd/MM/yyyy'),
          diaSemana: DAY_LABELS[dateObj.getDay()],
          turmaNome: turma?.nome || '-',
          step: step ? `Step ${step}` : '-',
          livro: (turma as any)?.ped_livros?.nome || '-',
          sortDate: p.data_aula,
        };
      })
      .sort((a, b) => b.sortDate.localeCompare(a.sortDate));
  }, [presencas, turmas, turmaAulas, alunosMap]);

  const uniqueAbsentStudents = useMemo(() => {
    const ids = new Set(presencas?.filter(p => !p.presente).map(p => p.aluno_id) || []);
    return ids.size;
  }, [presencas]);

  // PDF export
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
      const profName = professores?.find(p => p.user_id === selectedProfessorId)?.nome || 'professor';
      pdf.save(`relatorio-professor-${profName.replace(/\s+/g, '-').toLowerCase()}.pdf`);
    } finally {
      setExporting(false);
    }
  };

  const hasData = !!selectedProfessorId && !!presencas;

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Relatório Booster — Professor</h1>
            <p className="text-sm text-muted-foreground">Relatório completo de desempenho e faltas por professor</p>
          </div>
          {hasData && (
            <Button onClick={handleExportPdf} disabled={exporting} className="gap-2">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Exportar PDF
            </Button>
          )}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {isAdmin && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Escola</label>
                  <Select value={selectedEscolaId} onValueChange={v => { setSelectedEscolaId(v); setSelectedProfessorId(''); }}>
                    <SelectTrigger><SelectValue placeholder="Selecione a escola" /></SelectTrigger>
                    <SelectContent>
                      {escolas?.map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Professor</label>
                <Select value={selectedProfessorId} onValueChange={setSelectedProfessorId}>
                  <SelectTrigger><SelectValue placeholder="Selecione o professor" /></SelectTrigger>
                  <SelectContent>
                    {professores?.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Período</label>
                <Select value={periodPreset} onValueChange={v => setPeriodPreset(v as PeriodPreset)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mes_atual">Mês Atual</SelectItem>
                    <SelectItem value="semana_atual">Semana Atual</SelectItem>
                    <SelectItem value="ultimos_30">Últimos 30 dias</SelectItem>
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
                        <Button variant="outline" size="sm" className={cn("flex-1 justify-start text-left font-normal text-xs", !customFrom && "text-muted-foreground")}>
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
                        <Button variant="outline" size="sm" className={cn("flex-1 justify-start text-left font-normal text-xs", !customTo && "text-muted-foreground")}>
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

        {/* Report content */}
        {hasData && (
          <div ref={reportRef} className="space-y-6">
            {/* Header info */}
            <div className="text-center py-2">
              <p className="text-sm text-muted-foreground">
                Período: {format(dateRange.from, 'dd/MM/yyyy')} — {format(dateRange.to, 'dd/MM/yyyy')}
                {' · '}Professor: <span className="font-medium text-foreground">{professores?.find(p => p.user_id === selectedProfessorId)?.nome}</span>
              </p>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card>
                <CardContent className="pt-6 text-center">
                  <BookOpen className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="text-3xl font-bold text-foreground">{stats.totalTurmas}</p>
                  <p className="text-sm text-muted-foreground">Turmas</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6 text-center">
                  <Users className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="text-3xl font-bold text-foreground">{stats.totalAlunos}</p>
                  <p className="text-sm text-muted-foreground">Alunos</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6 text-center">
                  <CalendarCheck className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className={cn("text-3xl font-bold", stats.presencaPct >= 80 ? "text-green-600" : stats.presencaPct >= 60 ? "text-yellow-600" : "text-red-600")}>{stats.presencaPct}%</p>
                  <p className="text-sm text-muted-foreground">Presença Geral</p>
                </CardContent>
              </Card>
            </div>

            {/* Absence section */}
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
          </div>
        )}

        {!selectedProfessorId && (
          <div className="text-center py-16 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>Selecione um professor para gerar o relatório.</p>
          </div>
        )}

        {selectedProfessorId && loadingPresencas && (
          <div className="text-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          </div>
        )}
      </div>
    </PedagogicoLayout>
  );
}
