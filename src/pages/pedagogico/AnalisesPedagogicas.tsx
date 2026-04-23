import { useMemo, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useAlunos } from '@/hooks/useAlunos';
import { useTurmas } from '@/hooks/useTurmas';
import { usePresencas } from '@/hooks/usePresencas';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { AnimatedChartDefs } from '@/components/dashboard/AnimatedChartDefs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Area, AreaChart, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import { Filter } from 'lucide-react';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const STATUS_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e'];

const chartConfigPresenca = {
  presenca: { label: 'Presença %', color: 'hsl(var(--primary))' },
};
const chartConfigChurn = {
  cancelados: { label: 'Cancelamentos', color: '#ef4444' },
};
const chartConfigTurma = {
  presenca: { label: 'Presença %', color: 'hsl(var(--primary))' },
};

export default function AnalisesPedagogicas() {
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { alunos: allAlunos } = useAlunos();
  const alunos = useMemo(() => filterByEscola(allAlunos), [allAlunos, filterByEscola]);
  const { turmas: allTurmas, turmaAlunos } = useTurmas();
  const turmas = useMemo(() => filterByEscola(allTurmas), [allTurmas, filterByEscola]);
  const { presencas, fetchPresencas } = usePresencas();
  const { escolaIds } = useAuth();
  const [professorsList, setProfessorsList] = useState<{ user_id: string; nome: string }[]>([]);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(String(now.getMonth() + 1));
  const [selectedYear, setSelectedYear] = useState<string>(String(now.getFullYear()));
  const [selectedProfessor, setSelectedProfessor] = useState<string>('all');
  const [selectedTurma, setSelectedTurma] = useState<string>('all');
  const [selectedAluno, setSelectedAluno] = useState<string>('all');

  useEffect(() => {
    fetchPresencas();
    const fetchProfs = async () => {
      if (escolaIds.length > 0) {
        const { data } = await supabase.rpc('get_professors_by_escolas', { _escola_ids: escolaIds });
        if (data) setProfessorsList(data);
      } else {
        const { data } = await supabase.from('profiles').select('user_id, nome');
        if (data) setProfessorsList(data);
      }
    };
    fetchProfs();
  }, [escolaIds]);

  const turmaMap = useMemo(() => {
    const m: Record<string, (typeof turmas)[0]> = {};
    turmas.forEach(t => { m[t.id] = t; });
    return m;
  }, [turmas]);

  const filteredPresencas = useMemo(() => {
    return presencas.filter(p => {
      if (selectedMonth !== '0') {
        const ym = `${selectedYear}-${selectedMonth.padStart(2, '0')}`;
        if (!p.data_aula.startsWith(ym)) return false;
      } else {
        if (!p.data_aula.startsWith(selectedYear)) return false;
      }
      if (selectedProfessor !== 'all') {
        const t = turmaMap[p.turma_id];
        if (!t || t.professor_id !== selectedProfessor) return false;
      }
      if (selectedTurma !== 'all' && p.turma_id !== selectedTurma) return false;
      if (selectedAluno !== 'all' && p.aluno_id !== selectedAluno) return false;
      return true;
    });
  }, [presencas, selectedMonth, selectedYear, selectedProfessor, selectedTurma, selectedAluno, turmaMap]);

  const presencaPorMes = useMemo(() => {
    const months: Record<string, { total: number; presentes: number }> = {};
    filteredPresencas.forEach(p => {
      const key = p.data_aula.substring(0, 7);
      if (!months[key]) months[key] = { total: 0, presentes: 0 };
      months[key].total++;
      if (p.presente) months[key].presentes++;
    });
    return Object.entries(months)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([mes, v]) => ({
        mes: MONTHS[parseInt(mes.split('-')[1]) - 1] + '/' + mes.split('-')[0].slice(2),
        presenca: v.total > 0 ? Math.round((v.presentes / v.total) * 100) : 0,
      }));
  }, [filteredPresencas]);

  const churnPorMes = useMemo(() => {
    const months: Record<string, number> = {};
    alunos.filter(a => a.data_cancelamento).forEach(a => {
      const key = a.data_cancelamento!.substring(0, 7);
      months[key] = (months[key] || 0) + 1;
    });
    return Object.entries(months)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([mes, cancelados]) => ({
        mes: MONTHS[parseInt(mes.split('-')[1]) - 1] + '/' + mes.split('-')[0].slice(2),
        cancelados,
      }));
  }, [alunos]);

  const desempenhoPie = useMemo(() => {
    const result = { UTI: 0, Estável: 0, Bom: 0, Ótimo: 0 };
    alunos.filter(a => a.status === 'ativo').forEach(a => {
      const ap = filteredPresencas.filter(p => p.aluno_id === a.id);
      if (ap.length === 0) { result['Estável']++; return; }
      const perc = (ap.filter(p => p.presente).length / ap.length) * 100;
      if (perc < 50) result['UTI']++;
      else if (perc < 70) result['Estável']++;
      else if (perc < 90) result['Bom']++;
      else result['Ótimo']++;
    });
    return Object.entries(result).map(([name, value]) => ({ name, value }));
  }, [alunos, filteredPresencas]);

  const turmaComparativo = useMemo(() => {
    return turmas.filter(t => t.status === 'aberta').map(t => {
      const tp = filteredPresencas.filter(p => p.turma_id === t.id);
      const perc = tp.length > 0 ? Math.round((tp.filter(p => p.presente).length / tp.length) * 100) : 0;
      const alunosCount = turmaAlunos.filter(ta => ta.turma_id === t.id).length;
      return { nome: t.nome.length > 15 ? t.nome.substring(0, 15) + '…' : t.nome, presenca: perc, alunos: alunosCount };
    }).sort((a, b) => b.presenca - a.presenca).slice(0, 10);
  }, [turmas, filteredPresencas, turmaAlunos]);

  const years = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - i));

  const alunosAtivos = useMemo(() => alunos.filter(a => a.status === 'ativo'), [alunos]);

  const gradients = [
    { id: 'presencaGrad', start: 'hsl(var(--primary))', end: 'hsl(var(--primary))', glow: 'hsl(var(--primary) / 0.7)' },
    { id: 'churnGrad', start: '#ef4444', end: '#dc2626', glow: '#f87171' },
  ];

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="text-2xl font-bold text-foreground">Análises Pedagógicas</h1>
          <AdminFilters escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter} regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter} />
        </div>

        {/* Filters */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Ano todo</SelectItem>
                    {MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="w-[90px] h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={selectedProfessor} onValueChange={setSelectedProfessor}>
                  <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Professor" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos professores</SelectItem>
                    {professorsList.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={selectedTurma} onValueChange={setSelectedTurma}>
                  <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Turma" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas turmas</SelectItem>
                    {turmas.filter(t => t.status === 'aberta').map(t => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={selectedAluno} onValueChange={setSelectedAluno}>
                  <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Aluno" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos alunos</SelectItem>
                    {alunosAtivos.slice(0, 100).map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Evolução da Presença */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
            <Card>
              <CardHeader><CardTitle className="text-sm">Evolução da Presença (%)</CardTitle></CardHeader>
              <CardContent>
                <ChartContainer config={chartConfigPresenca} className="h-[260px] w-full">
                  <AreaChart data={presencaPorMes} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <AnimatedChartDefs gradients={gradients} />
                    <defs>
                      <linearGradient id="presencaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="mes" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                    <ChartTooltip content={<ChartTooltipContent formatter={(value) => [`${value}%`, 'Presença']} />} />
                    <Area type="monotone" dataKey="presenca" stroke="url(#presencaGrad)" strokeWidth={2} fillOpacity={1} fill="url(#presencaFill)" />
                  </AreaChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Cancelamentos por Mês */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.2 }}>
            <Card>
              <CardHeader><CardTitle className="text-sm">Cancelamentos por Mês</CardTitle></CardHeader>
              <CardContent>
                <ChartContainer config={chartConfigChurn} className="h-[260px] w-full">
                  <AreaChart data={churnPorMes} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <AnimatedChartDefs gradients={gradients} />
                    <defs>
                      <linearGradient id="churnFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="mes" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Area type="monotone" dataKey="cancelados" stroke="url(#churnGrad)" strokeWidth={2} fillOpacity={1} fill="url(#churnFill)" />
                  </AreaChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Distribuição de Desempenho */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}>
            <Card>
              <CardHeader><CardTitle className="text-sm">Distribuição de Desempenho</CardTitle></CardHeader>
              <CardContent className="flex justify-center">
                <ChartContainer config={{ uti: { label: 'UTI', color: '#ef4444' }, estavel: { label: 'Estável', color: '#f59e0b' }, bom: { label: 'Bom', color: '#3b82f6' }, otimo: { label: 'Ótimo', color: '#22c55e' } }} className="h-[260px] w-full">
                  <PieChart>
                    <Pie data={desempenhoPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} innerRadius={40} strokeWidth={2} label={({ name, value }) => `${name}: ${value}`}>
                      {desempenhoPie.map((_, i) => <Cell key={i} fill={STATUS_COLORS[i]} stroke={STATUS_COLORS[i]} />)}
                    </Pie>
                    <ChartTooltip content={<ChartTooltipContent />} />
                  </PieChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Comparativo entre Turmas */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.4 }}>
            <Card>
              <CardHeader><CardTitle className="text-sm">Comparativo entre Turmas (Presença %)</CardTitle></CardHeader>
              <CardContent>
                <ChartContainer config={chartConfigTurma} className="h-[260px] w-full">
                  <BarChart data={turmaComparativo} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                    <YAxis dataKey="nome" type="category" width={100} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                    <ChartTooltip content={<ChartTooltipContent formatter={(value) => [`${value}%`, 'Presença']} />} />
                    <Bar dataKey="presenca" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </PedagogicoLayout>
  );
}
