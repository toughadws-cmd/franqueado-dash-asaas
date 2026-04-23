import { useState, useRef, useMemo } from 'react';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { FileDown, Search, User, BookOpen, CalendarCheck, Award, MessageSquare, TrendingUp, RefreshCw, DollarSign, Loader2, ClipboardList } from 'lucide-react';
import { format, differenceInYears, differenceInMonths, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line } from 'recharts';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { usePedCursos } from '@/hooks/usePedCursos';
import { isKidsCurso, conceitoBadgeClasses } from '@/lib/kidsConstants';
import { cn } from '@/lib/utils';

export default function RelatorioUltraBoost() {
  const { profile, isAdmin, escolaIds } = useAuth();
  const [selectedEscolaId, setSelectedEscolaId] = useState<string>('');
  const [selectedAlunoId, setSelectedAlunoId] = useState<string>('');
  const [alunoSearch, setAlunoSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const escolaId = isAdmin ? selectedEscolaId : (profile?.escola_id || (escolaIds?.length ? escolaIds[0] : null));

  // Fetch escolas for admin filter
  const { data: escolas } = useQuery({
    queryKey: ['escolas-report'],
    queryFn: async () => {
      const { data } = await supabase.from('escolas').select('id, nome').eq('ativa', true).order('nome');
      return data || [];
    },
    enabled: isAdmin,
  });

  // Fetch alunos
  const { data: alunos } = useQuery({
    queryKey: ['alunos-report', escolaId, escolaIds],
    queryFn: async () => {
      let q = supabase.from('alunos').select('id, nome, escola_id').eq('status', 'ativo').order('nome');
      if (isAdmin && escolaId) {
        q = q.eq('escola_id', escolaId);
      } else if (!isAdmin && escolaIds?.length) {
        q = q.in('escola_id', escolaIds);
      }
      const { data } = await q;
      return data || [];
    },
    enabled: !!escolaId || isAdmin || !!escolaIds?.length,
  });

  const filteredAlunos = useMemo(() => {
    if (!alunos) return [];
    if (!alunoSearch) return alunos;
    return alunos.filter(a => a.nome.toLowerCase().includes(alunoSearch.toLowerCase()));
  }, [alunos, alunoSearch]);

  // Fetch full aluno data
  const { data: aluno } = useQuery({
    queryKey: ['aluno-detail', selectedAlunoId],
    queryFn: async () => {
      const { data } = await supabase.from('alunos').select('*, ped_cursos(nome)').eq('id', selectedAlunoId).single();
      return data;
    },
    enabled: !!selectedAlunoId,
  });

  // Fetch escola name
  const { data: escolaData } = useQuery({
    queryKey: ['escola-name', aluno?.escola_id],
    queryFn: async () => {
      const { data } = await supabase.from('escolas').select('nome').eq('id', aluno!.escola_id).single();
      return data;
    },
    enabled: !!aluno?.escola_id,
  });

  // Fetch turma_alunos + turma info
  const { data: turmaInfo } = useQuery({
    queryKey: ['turma-aluno', selectedAlunoId],
    queryFn: async () => {
      const { data: ta } = await supabase
        .from('turma_alunos')
        .select('turma_id, turmas(id, nome, horario, dias_semana, aula_atual, livro_id, professor_id, ped_livros(nome, total_aulas, curso_id))')
        .eq('aluno_id', selectedAlunoId);
      if (!ta || ta.length === 0) return null;
      const t = ta[0] as any;
      // Get professor name
      let professorNome = 'N/A';
      if (t.turmas?.professor_id) {
        const { data: prof } = await supabase.from('profiles').select('nome').eq('user_id', t.turmas.professor_id).single();
        if (prof) professorNome = prof.nome;
      }
      // Count alunos in turma
      const { count } = await supabase.from('turma_alunos').select('id', { count: 'exact', head: true }).eq('turma_id', t.turma_id);
      return { ...t.turmas, professorNome, totalAlunos: count || 0 };
    },
    enabled: !!selectedAlunoId,
  });

  // Fetch presencas
  const { data: presencas } = useQuery({
    queryKey: ['presencas-report', selectedAlunoId],
    queryFn: async () => {
      const { data } = await supabase.from('presencas').select('*').eq('aluno_id', selectedAlunoId).order('data_aula');
      return data || [];
    },
    enabled: !!selectedAlunoId,
  });

  // Fetch provas
  const { data: provas } = useQuery({
    queryKey: ['provas-report', selectedAlunoId],
    queryFn: async () => {
      const { data } = await supabase
        .from('provas_pendentes')
        .select('*')
        .eq('aluno_id', selectedAlunoId)
        .eq('corrigido', true)
        .order('step_numero');
      return data || [];
    },
    enabled: !!selectedAlunoId,
  });

  // Fetch feedbacks
  const { data: feedbacks } = useQuery({
    queryKey: ['feedbacks-report', selectedAlunoId],
    queryFn: async () => {
      const { data } = await supabase
        .from('turma_aula_feedback')
        .select('*')
        .eq('aluno_id', selectedAlunoId)
        .order('aula_numero');
      return data || [];
    },
    enabled: !!selectedAlunoId,
  });

  // Fetch turma_aulas (para derivar a data real da aula nos feedbacks)
  const turmaIdsFeedback = Array.from(new Set((feedbacks || []).map((f: any) => f.turma_id).filter(Boolean)));
  const { data: turmaAulasFb = [] } = useQuery({
    queryKey: ['ultraboost-turma-aulas', selectedAlunoId, turmaIdsFeedback.join(',')],
    queryFn: async () => {
      if (turmaIdsFeedback.length === 0) return [];
      const { data } = await supabase
        .from('turma_aulas')
        .select('turma_id, step_numero, data_prevista, data_realizada')
        .in('turma_id', turmaIdsFeedback);
      return data || [];
    },
    enabled: !!selectedAlunoId && turmaIdsFeedback.length > 0,
  });

  // Fetch observações pedagógicas (feedback_pedagogico)
  const { data: observacoesPedagogicas } = useQuery({
    queryKey: ['feedback-pedagogico-report', selectedAlunoId],
    queryFn: async () => {
      const { data } = await supabase
        .from('feedback_pedagogico')
        .select('*')
        .eq('aluno_id', selectedAlunoId)
        .order('data_ocorrencia', { ascending: false });
      return data || [];
    },
    enabled: !!selectedAlunoId,
  });

  // Fetch reposicoes
  const { data: reposicoes } = useQuery({
    queryKey: ['reposicoes-report', selectedAlunoId],
    queryFn: async () => {
      const { data } = await supabase.from('reposicoes').select('*').eq('aluno_id', selectedAlunoId);
      return data || [];
    },
    enabled: !!selectedAlunoId,
  });

  // Fetch contrato
  const { data: contrato } = useQuery({
    queryKey: ['contrato-report', selectedAlunoId],
    queryFn: async () => {
      const { data } = await supabase
        .from('contratos')
        .select('*')
        .eq('aluno_id', selectedAlunoId)
        .eq('status', 'ativo')
        .maybeSingle();
      return data;
    },
    enabled: !!selectedAlunoId,
  });

  // Computed data
  const totalPresencas = presencas?.filter(p => p.presente).length || 0;
  const totalFaltas = presencas?.filter(p => !p.presente).length || 0;
  const totalAulas = presencas?.length || 0;
  const freqPercent = totalAulas > 0 ? Math.round((totalPresencas / totalAulas) * 100) : 0;

  const freqStatus = freqPercent >= 90 ? { label: 'Ótimo', color: 'bg-green-500' }
    : freqPercent >= 75 ? { label: 'Bom', color: 'bg-blue-500' }
    : freqPercent >= 50 ? { label: 'Atenção', color: 'bg-yellow-500' }
    : { label: 'Crítico', color: 'bg-red-500' };

  // Monthly attendance chart data
  const monthlyAttendance = useMemo(() => {
    if (!presencas || presencas.length === 0) return [];
    const months: Record<string, { presentes: number; faltas: number }> = {};
    presencas.forEach(p => {
      const key = format(parseISO(p.data_aula), 'MMM/yy', { locale: ptBR });
      if (!months[key]) months[key] = { presentes: 0, faltas: 0 };
      if (p.presente) months[key].presentes++; else months[key].faltas++;
    });
    return Object.entries(months).map(([mes, v]) => ({ mes, ...v }));
  }, [presencas]);

  // Radar chart data for provas
  const radarData = useMemo(() => {
    if (!provas || provas.length === 0) return [];
    const avg = (key: string) => {
      const vals = provas.map(p => (p as any)[key]).filter((v: any) => v != null);
      return vals.length > 0 ? Math.round((vals.reduce((a: number, b: number) => a + b, 0) / vals.length) * 10) / 10 : 0;
    };
    return [
      { subject: 'Listening', A: avg('nota_listening'), fullMark: 10 },
      { subject: 'Speaking', A: avg('nota_speaking'), fullMark: 10 },
      { subject: 'Reading', A: avg('nota_reading'), fullMark: 10 },
      { subject: 'Overview', A: avg('nota_overview'), fullMark: 10 },
    ];
  }, [provas]);

  // Line chart for grade evolution
  const gradeEvolution = useMemo(() => {
    if (!provas || provas.length === 0) return [];
    return provas.map(p => ({
      step: `Step ${p.step_numero}`,
      nota: p.nota ? Number(p.nota) : 0,
      listening: p.nota_listening ? Number(p.nota_listening) : 0,
      speaking: p.nota_speaking ? Number(p.nota_speaking) : 0,
      reading: p.nota_reading ? Number(p.nota_reading) : 0,
      overview: p.nota_overview ? Number(p.nota_overview) : 0,
    }));
  }, [provas]);

  const mediaGeralProvas = useMemo(() => {
    if (!provas || provas.length === 0) return 0;
    const notas = provas.map(p => Number(p.nota)).filter(n => !isNaN(n));
    return notas.length > 0 ? Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10 : 0;
  }, [provas]);

  const mediaFeedbacks = useMemo(() => {
    if (!feedbacks || feedbacks.length === 0) return 0;
    const notas = feedbacks.map(f => Number(f.nota)).filter(n => !isNaN(n) && n > 0);
    return notas.length > 0 ? Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10 : 0;
  }, [feedbacks]);

  const { unidades } = usePedCursos();
  const extrasCount = useMemo(() => {
    if (!turmaInfo?.livro_id) return 0;
    return unidades.filter(u => u.livro_id === turmaInfo.livro_id && u.tipo === 'extra').length;
  }, [unidades, turmaInfo?.livro_id]);
  const totalSteps = turmaInfo?.ped_livros?.total_aulas || 0;
  const regularSteps = totalSteps - extrasCount;
  const rawCurrentStep = turmaInfo?.aula_atual || 0;
  const extrasBeforeCurrent = useMemo(() => {
    if (!turmaInfo?.livro_id) return 0;
    return unidades.filter(u => u.livro_id === turmaInfo.livro_id && u.tipo === 'extra' && u.ordem < rawCurrentStep).length;
  }, [unidades, turmaInfo?.livro_id, rawCurrentStep]);
  const currentStep = Math.max(0, rawCurrentStep - extrasBeforeCurrent);
  const progressPercent = regularSteps > 0 ? Math.round((currentStep / regularSteps) * 100) : 0;

  const stepsPerMonth = useMemo(() => {
    if (!aluno?.data_ingresso || !currentStep) return 0;
    const months = differenceInMonths(new Date(), parseISO(aluno.data_ingresso)) || 1;
    return Math.round((currentStep / months) * 10) / 10;
  }, [aluno, currentStep]);

  const reposPendentes = reposicoes?.filter(r => r.status === 'pendente').length || 0;
  const reposRealizadas = reposicoes?.filter(r => r.status === 'realizada').length || 0;

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = pdfWidth / imgWidth;
      const scaledHeight = imgHeight * ratio;
      let heightLeft = scaledHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, scaledHeight);
      heightLeft -= pdfHeight;

      while (heightLeft > 0) {
        position = position - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, scaledHeight);
        heightLeft -= pdfHeight;
      }

      pdf.save(`relatorio-ultraboost-${aluno?.nome?.replace(/\s+/g, '-').toLowerCase() || 'aluno'}.pdf`);
    } finally {
      setExporting(false);
    }
  };

  const idade = aluno?.data_nascimento ? differenceInYears(new Date(), parseISO(aluno.data_nascimento)) : null;
  const tempoEscola = aluno?.data_ingresso ? differenceInMonths(new Date(), parseISO(aluno.data_ingresso)) : null;

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Relatório UltraBoost</h1>
            <p className="text-muted-foreground text-sm">Relatório completo por aluno</p>
          </div>
          {selectedAlunoId && aluno && (
            <Button onClick={handleExportPDF} disabled={exporting} className="gap-2">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Exportar PDF
            </Button>
          )}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              {isAdmin && (
                <Select value={selectedEscolaId} onValueChange={v => { setSelectedEscolaId(v); setSelectedAlunoId(''); }}>
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue placeholder="Selecione a escola" />
                  </SelectTrigger>
                  <SelectContent>
                    {escolas?.map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar aluno..."
                  value={alunoSearch}
                  onChange={e => setAlunoSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={selectedAlunoId} onValueChange={setSelectedAlunoId}>
                <SelectTrigger className="w-full sm:w-72">
                  <SelectValue placeholder="Selecione o aluno" />
                </SelectTrigger>
                <SelectContent>
                  {filteredAlunos?.map(a => (
                    <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Report */}
        {selectedAlunoId && aluno && (
          <div ref={reportRef} className="space-y-6 bg-background p-1">
            {/* 1. Dados do Aluno */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><User className="h-5 w-5 text-primary" /> Dados do Aluno</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-sm">
                  <div><span className="text-muted-foreground">Nome</span><p className="font-medium">{aluno.nome}</p></div>
                  <div><span className="text-muted-foreground">Gênero</span><p className="font-medium">{aluno.genero || 'N/A'}</p></div>
                  <div><span className="text-muted-foreground">Nascimento</span><p className="font-medium">{aluno.data_nascimento ? format(parseISO(aluno.data_nascimento), 'dd/MM/yyyy') : 'N/A'}</p></div>
                  <div><span className="text-muted-foreground">Idade</span><p className="font-medium">{idade != null ? `${idade} anos` : 'N/A'}</p></div>
                  <div><span className="text-muted-foreground">Escola</span><p className="font-medium">{escolaData?.nome || 'N/A'}</p></div>
                  <div><span className="text-muted-foreground">Curso</span><p className="font-medium">{(aluno as any).ped_cursos?.nome || 'N/A'}</p></div>
                  <div><span className="text-muted-foreground">Status</span><p className="font-medium"><Badge variant={aluno.status === 'ativo' ? 'default' : 'secondary'}>{aluno.status}</Badge></p></div>
                  <div><span className="text-muted-foreground">Ingresso</span><p className="font-medium">{format(parseISO(aluno.data_ingresso), 'dd/MM/yyyy')}</p></div>
                  <div><span className="text-muted-foreground">Tempo na escola</span><p className="font-medium">{tempoEscola != null ? `${tempoEscola} meses` : 'N/A'}</p></div>
                </div>
              </CardContent>
            </Card>

            {/* 2. Turma Atual */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><BookOpen className="h-5 w-5 text-primary" /> Turma Atual</CardTitle>
              </CardHeader>
              <CardContent>
                {turmaInfo ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-sm">
                    <div><span className="text-muted-foreground">Turma</span><p className="font-medium">{turmaInfo.nome}</p></div>
                    <div><span className="text-muted-foreground">Professor</span><p className="font-medium">{turmaInfo.professorNome}</p></div>
                    <div><span className="text-muted-foreground">Livro</span><p className="font-medium">{turmaInfo.ped_livros?.nome || 'N/A'}</p></div>
                    <div><span className="text-muted-foreground">Step Atual</span><p className="font-medium">{turmaInfo.aula_atual}/{regularSteps || '?'}</p></div>
                    <div><span className="text-muted-foreground">Horário</span><p className="font-medium">{turmaInfo.horario || 'N/A'}</p></div>
                    <div><span className="text-muted-foreground">Dias</span><p className="font-medium">{turmaInfo.dias_semana || 'N/A'}</p></div>
                    <div><span className="text-muted-foreground">Alunos na turma</span><p className="font-medium">{turmaInfo.totalAlunos}</p></div>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">Aluno não está em nenhuma turma.</p>
                )}
              </CardContent>
            </Card>

            {/* 3. Frequência */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><CalendarCheck className="h-5 w-5 text-primary" /> Frequência</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold text-foreground">{totalAulas}</p>
                    <p className="text-xs text-muted-foreground">Aulas</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-green-500/10">
                    <p className="text-2xl font-bold text-green-600">{totalPresencas}</p>
                    <p className="text-xs text-muted-foreground">Presenças</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-red-500/10">
                    <p className="text-2xl font-bold text-red-600">{totalFaltas}</p>
                    <p className="text-xs text-muted-foreground">Faltas</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-primary/10">
                    <p className="text-2xl font-bold text-primary">{freqPercent}%</p>
                    <div className="flex items-center justify-center gap-1 mt-1">
                      <div className={`h-2 w-2 rounded-full ${freqStatus.color}`} />
                      <p className="text-xs text-muted-foreground">{freqStatus.label}</p>
                    </div>
                  </div>
                </div>
                {monthlyAttendance.length > 0 && (
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyAttendance}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="mes" className="text-xs" />
                        <YAxis className="text-xs" />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="presentes" name="Presenças" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="faltas" name="Faltas" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 4. Desempenho em Provas */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><Award className="h-5 w-5 text-primary" /> Desempenho em Provas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {provas && provas.length > 0 ? (
                  isKidsCurso(aluno?.curso_id) ? (
                    <>
                      <div className="flex items-center gap-4 mb-2">
                        <div className="text-center p-3 rounded-lg bg-primary/10">
                          <p className="text-2xl font-bold text-primary">{provas.length}</p>
                          <p className="text-xs text-muted-foreground">Avaliações Kids</p>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border">
                              <th className="text-left py-2 px-2 text-muted-foreground font-medium">Step</th>
                              <th className="text-center py-2 px-2 text-muted-foreground font-medium">Listening</th>
                              <th className="text-center py-2 px-2 text-muted-foreground font-medium">Speaking</th>
                            </tr>
                          </thead>
                          <tbody>
                            {provas.map(p => (
                              <tr key={p.id} className="border-b border-border/50">
                                <td className="py-2 px-2 font-medium">Step {p.step_numero}</td>
                                <td className="py-2 px-2 text-center">
                                  {p.conceito_listening ? (
                                    <Badge variant="outline" className={cn("font-semibold", conceitoBadgeClasses(p.conceito_listening))}>{p.conceito_listening}</Badge>
                                  ) : '-'}
                                </td>
                                <td className="py-2 px-2 text-center">
                                  {p.conceito_speaking ? (
                                    <Badge variant="outline" className={cn("font-semibold", conceitoBadgeClasses(p.conceito_speaking))}>{p.conceito_speaking}</Badge>
                                  ) : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-4 mb-2">
                        <div className="text-center p-3 rounded-lg bg-primary/10">
                          <p className="text-2xl font-bold text-primary">{mediaGeralProvas}</p>
                          <p className="text-xs text-muted-foreground">Média Geral</p>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          <p className="text-2xl font-bold text-foreground">{provas.length}</p>
                          <p className="text-xs text-muted-foreground">Provas</p>
                        </div>
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        {/* Radar */}
                        <div className="h-64">
                          <p className="text-sm font-medium text-muted-foreground mb-2 text-center">Média por Critério</p>
                          <ResponsiveContainer width="100%" height="100%">
                            <RadarChart data={radarData}>
                              <PolarGrid />
                              <PolarAngleAxis dataKey="subject" className="text-xs" />
                              <PolarRadiusAxis angle={90} domain={[0, 10]} />
                              <Radar name="Média" dataKey="A" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} />
                            </RadarChart>
                          </ResponsiveContainer>
                        </div>

                        {/* Evolution */}
                        <div className="h-64">
                          <p className="text-sm font-medium text-muted-foreground mb-2 text-center">Evolução das Notas</p>
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={gradeEvolution}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                              <XAxis dataKey="step" className="text-xs" />
                              <YAxis domain={[0, 10]} className="text-xs" />
                              <Tooltip />
                              <Legend />
                              <Line type="monotone" dataKey="nota" name="Geral" stroke="hsl(var(--primary))" strokeWidth={2} />
                              <Line type="monotone" dataKey="listening" name="Listening" stroke="#f59e0b" strokeWidth={1} strokeDasharray="4 4" />
                              <Line type="monotone" dataKey="speaking" name="Speaking" stroke="#10b981" strokeWidth={1} strokeDasharray="4 4" />
                              <Line type="monotone" dataKey="reading" name="Reading" stroke="#6366f1" strokeWidth={1} strokeDasharray="4 4" />
                              <Line type="monotone" dataKey="overview" name="Overview" stroke="#ec4899" strokeWidth={1} strokeDasharray="4 4" />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border">
                              <th className="text-left py-2 px-2 text-muted-foreground font-medium">Step</th>
                              <th className="text-center py-2 px-2 text-muted-foreground font-medium">Listening</th>
                              <th className="text-center py-2 px-2 text-muted-foreground font-medium">Speaking</th>
                              <th className="text-center py-2 px-2 text-muted-foreground font-medium">Reading</th>
                              <th className="text-center py-2 px-2 text-muted-foreground font-medium">Overview</th>
                              <th className="text-center py-2 px-2 text-muted-foreground font-medium">Média</th>
                            </tr>
                          </thead>
                          <tbody>
                            {provas.map(p => (
                              <tr key={p.id} className="border-b border-border/50">
                                <td className="py-2 px-2 font-medium">Step {p.step_numero}</td>
                                <td className="py-2 px-2 text-center">{p.nota_listening ?? '-'}</td>
                                <td className="py-2 px-2 text-center">{p.nota_speaking ?? '-'}</td>
                                <td className="py-2 px-2 text-center">{p.nota_reading ?? '-'}</td>
                                <td className="py-2 px-2 text-center">{p.nota_overview ?? '-'}</td>
                                <td className="py-2 px-2 text-center font-bold">{p.nota ?? '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )
                ) : (
                  <p className="text-muted-foreground text-sm">Nenhuma prova corrigida encontrada.</p>
                )}
              </CardContent>
            </Card>

            {/* 5. Feedbacks */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><MessageSquare className="h-5 w-5 text-primary" /> Feedbacks do Professor</CardTitle>
              </CardHeader>
              <CardContent>
                {feedbacks && feedbacks.length > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-4 mb-2">
                      <div className="text-center p-3 rounded-lg bg-primary/10">
                        <p className="text-2xl font-bold text-primary">{mediaFeedbacks}</p>
                        <p className="text-xs text-muted-foreground">Média Feedbacks</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-muted/50">
                        <p className="text-2xl font-bold text-foreground">{feedbacks.length}</p>
                        <p className="text-xs text-muted-foreground">Registros</p>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {feedbacks.map(f => {
                        const aulaMatch = (turmaAulasFb as any[]).find(
                          (a: any) => a.turma_id === f.turma_id && a.step_numero === f.aula_numero
                        );
                        const dataReal = aulaMatch?.data_realizada || aulaMatch?.data_prevista;
                        const dataLabel = dataReal
                          ? format(new Date(dataReal + 'T12:00:00'), 'dd/MM/yyyy')
                          : format(new Date(f.created_at), 'dd/MM/yyyy');
                        const tooltipReg = format(new Date(f.created_at), "dd/MM/yyyy 'às' HH:mm");
                        return (
                          <div key={f.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                            <Badge variant="outline" className="shrink-0">Aula {f.aula_numero}</Badge>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm">{f.feedback || 'Sem comentário'}</p>
                              <p className="text-xs text-muted-foreground mt-1" title={`Registrado em ${tooltipReg}`}>{dataLabel}</p>
                            </div>
                            {f.nota && <Badge className="shrink-0">{Number(f.nota).toFixed(1)}</Badge>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">Nenhum feedback registrado.</p>
                )}
              </CardContent>
            </Card>

            {/* 5b. Observações Pedagógicas (feedback_pedagogico) */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><ClipboardList className="h-5 w-5 text-primary" /> Observações Pedagógicas</CardTitle>
              </CardHeader>
              <CardContent>
                {observacoesPedagogicas && observacoesPedagogicas.length > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-4 mb-2">
                      <div className="text-center p-3 rounded-lg bg-primary/10">
                        <p className="text-2xl font-bold text-primary">{observacoesPedagogicas.length}</p>
                        <p className="text-xs text-muted-foreground">Total</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-muted/50">
                        <p className="text-2xl font-bold text-foreground">
                          {observacoesPedagogicas.filter((o: any) => o.status !== 'resolvido').length}
                        </p>
                        <p className="text-xs text-muted-foreground">Pendentes</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-green-500/10">
                        <p className="text-2xl font-bold text-green-600">
                          {observacoesPedagogicas.filter((o: any) => o.status === 'resolvido').length}
                        </p>
                        <p className="text-xs text-muted-foreground">Resolvidas</p>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {observacoesPedagogicas.map((obs: any) => (
                        <div key={obs.id} className="p-3 rounded-lg bg-muted/30 border border-border/50 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">
                                {format(new Date((obs.data_ocorrencia || '').slice(0, 10) + 'T00:00:00'), 'dd/MM/yyyy')}
                              </span>
                              {obs.step_aula != null && (
                                <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 text-xs">
                                  Step {obs.step_aula}
                                </Badge>
                              )}
                            </div>
                            <Badge variant={obs.status === 'resolvido' ? 'default' : 'secondary'} className="text-xs">
                              {obs.status === 'resolvido' ? 'Resolvido' : obs.status === 'em_andamento' ? 'Em andamento' : obs.status === 'lido' ? 'Lido' : 'Pendente'}
                            </Badge>
                          </div>
                          <p className="text-sm">{obs.descricao}</p>
                          {obs.detalhes_resolucao && (
                            <div className="p-2 rounded bg-green-50/50 dark:bg-green-900/10 border border-green-200/30">
                              <p className="text-xs font-medium text-green-800 dark:text-green-400">Resolução:</p>
                              <p className="text-xs text-muted-foreground">{obs.detalhes_resolucao}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">Nenhuma observação pedagógica registrada.</p>
                )}
              </CardContent>
            </Card>

            {/* 6. Progressão Curricular */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><TrendingUp className="h-5 w-5 text-primary" /> Progressão Curricular</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Progresso no livro</span>
                    <span className="font-medium">{currentStep}/{regularSteps} steps ({progressPercent}%)</span>
                  </div>
                  <Progress value={progressPercent} className="h-3" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-xl font-bold text-foreground">{stepsPerMonth}</p>
                    <p className="text-xs text-muted-foreground">Steps/mês</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-xl font-bold text-foreground">{regularSteps - currentStep}</p>
                    <p className="text-xs text-muted-foreground">Steps restantes</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-xl font-bold text-foreground">
                      {stepsPerMonth > 0 ? `~${Math.ceil((regularSteps - currentStep) / stepsPerMonth)} meses` : 'N/A'}
                    </p>
                    <p className="text-xs text-muted-foreground">Previsão conclusão</p>
                  </div>
                </div>
                {/* Step timeline */}
                <div className="flex flex-wrap gap-1">
                  {Array.from({ length: totalSteps }, (_, i) => i + 1).map(step => (
                    <div
                      key={step}
                      className={`h-6 w-6 rounded text-xs flex items-center justify-center font-medium ${
                        step <= currentStep
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {step}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* 7. Reposições */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><RefreshCw className="h-5 w-5 text-primary" /> Reposições</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-xl font-bold text-foreground">{reposicoes?.length || 0}</p>
                    <p className="text-xs text-muted-foreground">Total</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-green-500/10">
                    <p className="text-xl font-bold text-green-600">{reposRealizadas}</p>
                    <p className="text-xs text-muted-foreground">Realizadas</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-yellow-500/10">
                    <p className="text-xl font-bold text-yellow-600">{reposPendentes}</p>
                    <p className="text-xs text-muted-foreground">Pendentes</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 8. Dados Financeiros */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><DollarSign className="h-5 w-5 text-primary" /> Dados Financeiros</CardTitle>
              </CardHeader>
              <CardContent>
                {contrato ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div><span className="text-muted-foreground">Status</span><p className="font-medium"><Badge>{contrato.status}</Badge></p></div>
                    <div><span className="text-muted-foreground">Mensalidade</span><p className="font-medium">R$ {Number(contrato.valor_mensalidade).toFixed(2)}</p></div>
                    <div><span className="text-muted-foreground">Material</span><p className="font-medium">R$ {Number(contrato.valor_material).toFixed(2)}</p></div>
                    <div><span className="text-muted-foreground">Taxa Matrícula</span><p className="font-medium">R$ {Number(contrato.taxa_matricula).toFixed(2)}</p></div>
                    <div><span className="text-muted-foreground">Parcelas</span><p className="font-medium">{contrato.quantidade_parcelas}</p></div>
                    <div><span className="text-muted-foreground">Início</span><p className="font-medium">{format(parseISO(contrato.data_inicio), 'dd/MM/yyyy')}</p></div>
                    {contrato.data_fim && <div><span className="text-muted-foreground">Fim</span><p className="font-medium">{format(parseISO(contrato.data_fim), 'dd/MM/yyyy')}</p></div>}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">Nenhum contrato ativo encontrado.</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {!selectedAlunoId && (
          <div className="text-center py-16 text-muted-foreground">
            <User className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>Selecione um aluno para gerar o relatório completo.</p>
          </div>
        )}
      </div>
    </PedagogicoLayout>
  );
}
