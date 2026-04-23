import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Download, Calendar, TrendingUp, Award, Building2, FileText, Users, CalendarIcon, BookOpen } from 'lucide-react';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  subMonths, 
  subDays, 
  isWithinInterval, 
  parseISO,
  eachDayOfInterval,
  eachWeekOfInterval,
  eachMonthOfInterval,
  startOfWeek,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { MatriculasChart } from '@/components/dashboard/MatriculasChart';
import { EscolasChart } from '@/components/dashboard/EscolasChart';
import { ConsultoresChart } from '@/components/dashboard/ConsultoresChart';
import { LivrosReportChart } from '@/components/dashboard/LivrosReportChart';
import { PeriodComparisonChart } from '@/components/dashboard/PeriodComparisonChart';
import { VariationIndicator, calculateVariation } from '@/components/relatorios/VariationIndicator';
import { SchoolVariationsTable } from '@/components/relatorios/SchoolVariationsTable';
import { useAuth } from '@/contexts/AuthContext';
import { EscolaSelectorCTA } from '@/components/EscolaSelectorCTA';
import { useMatriculas } from '@/hooks/useMatriculas';
import { useEscolas } from '@/hooks/useEscolas';
import { exportReportToPDF } from '@/lib/pdfExport';
import { cn } from '@/lib/utils';

interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

const MONTH_NAMES_REL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export default function Relatorios() {
  const navigate = useNavigate();
  const { user, loading, isAdmin, isFranqueado, profile, escolaIds } = useAuth();
  const [period, setPeriod] = useState('6');
  const [selectedEscolaId, setSelectedEscolaId] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  
  // Determine which escola to filter by
  // Franqueados: can select among their linked schools
  // Colaboradores: locked to their escola_id
  const filterEscolaId = isAdmin 
    ? (selectedEscolaId === 'all' ? undefined : selectedEscolaId)
    : isFranqueado
      ? (selectedEscolaId === 'all' ? undefined : selectedEscolaId)
      : profile?.escola_id || undefined;
  
  // For franqueados with "all" selected, pass escolaIds to limit to their schools
  const filterEscolaIds = !isAdmin && isFranqueado && selectedEscolaId === 'all' ? escolaIds : undefined;
  
  const { matriculas, stats } = useMatriculas(filterEscolaId, filterEscolaIds);
  const { escolas } = useEscolas();
  
  const activeEscolas = escolas.filter((e) => e.ativa);
  const availableEscolas = isAdmin ? activeEscolas : activeEscolas.filter(e => escolaIds.includes(e.id));

  // Helper function to parse date string without timezone issues
  const parseDateString = (dateStr: string): Date => {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  // Filter matriculas based on period selection
  const filteredMatriculas = useMemo(() => {
    if (!matriculas.length) return [];

    const now = new Date();
    let startDate: Date | undefined;
    let endDate: Date | undefined;

    switch (period) {
      case 'thisMonth':
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
        break;
      case '3':
        startDate = subMonths(now, 3);
        endDate = now;
        break;
      case '6':
        startDate = subMonths(now, 6);
        endDate = now;
        break;
      case '12':
        startDate = subMonths(now, 12);
        endDate = now;
        break;
      case 'custom':
        startDate = dateRange.from;
        endDate = dateRange.to;
        break;
      default:
        // Check if it's a month filter: "month:YYYY-MM"
        if (period.startsWith('month:')) {
          const [yearStr, monthStr] = period.replace('month:', '').split('-');
          const year = parseInt(yearStr);
          const month = parseInt(monthStr) - 1;
          startDate = startOfMonth(new Date(year, month, 1));
          endDate = endOfMonth(new Date(year, month, 1));
        } else {
          return matriculas;
        }
    }

    if (!startDate || !endDate) return matriculas;

    return matriculas.filter((m) => {
      const matriculaDate = parseDateString(m.data_matricula);
      return isWithinInterval(matriculaDate, { start: startDate!, end: endDate! });
    });
  }, [matriculas, period, dateRange]);

  // Calculate filtered stats
  const filteredStats = useMemo(() => {
    const now = new Date();
    const startOfMonthDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    
    const todayStr = now.toISOString().split('T')[0];
    const startOfMonthStr = startOfMonthDate.toISOString().split('T')[0];
    const startOfWeekStr = startOfWeek.toISOString().split('T')[0];

    const thisMonth = filteredMatriculas.filter(m => m.data_matricula >= startOfMonthStr).length;
    const thisWeek = filteredMatriculas.filter(m => m.data_matricula >= startOfWeekStr).length;
    const today = filteredMatriculas.filter(m => m.data_matricula === todayStr).length;

    // By escola
    const escolaMap = new Map<string, { nome: string; count: number }>();
    filteredMatriculas.forEach(m => {
      const current = escolaMap.get(m.escola_id) || { nome: m.escola_nome || 'Desconhecida', count: 0 };
      escolaMap.set(m.escola_id, { ...current, count: current.count + 1 });
    });
    const byEscola = Array.from(escolaMap.entries()).map(([escola_id, { nome, count }]) => ({
      escola_id,
      escola_nome: nome,
      count,
    }));

    // By month
    const monthMap = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      monthMap.set(key, 0);
    }
    filteredMatriculas.forEach(m => {
      const date = parseDateString(m.data_matricula);
      const key = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (monthMap.has(key)) {
        monthMap.set(key, (monthMap.get(key) || 0) + 1);
      }
    });
    const byMonth = Array.from(monthMap.entries()).map(([month, count]) => ({ month, count }));

    // By consultor
    const consultorMap = new Map<string, { nome: string; count: number }>();
    filteredMatriculas.forEach(m => {
      if (!m.consultor_id) return;
      const current = consultorMap.get(m.consultor_id) || { 
        nome: m.consultor_nome || 'Desconhecido', 
        count: 0 
      };
      consultorMap.set(m.consultor_id, { ...current, count: current.count + 1 });
    });
    const byConsultor = Array.from(consultorMap.entries()).map(([user_id, { nome, count }]) => ({
      user_id,
      consultor_nome: nome,
      count,
    })).sort((a, b) => b.count - a.count);

    // By livro
    const livroMap = new Map<string, { nome: string; count: number }>();
    filteredMatriculas.forEach(m => {
      if (!m.livro_id) return;
      const current = livroMap.get(m.livro_id) || { 
        nome: m.livro_nome || 'Desconhecido', 
        count: 0 
      };
      livroMap.set(m.livro_id, { ...current, count: current.count + 1 });
    });
    const byLivro = Array.from(livroMap.entries()).map(([livro_id, { nome, count }]) => ({
      livro_id,
      livro_nome: nome,
      count,
    })).sort((a, b) => b.count - a.count);

    return { 
      total: filteredMatriculas.length, 
      thisMonth, 
      thisWeek, 
      today, 
      byEscola, 
      byMonth, 
      byConsultor,
      byLivro 
    };
  }, [filteredMatriculas]);

  // Filter matriculas for previous period comparison
  const previousPeriodMatriculas = useMemo(() => {
    if (!matriculas.length) return [];

    const now = new Date();
    let startDate: Date | undefined;
    let endDate: Date | undefined;

    switch (period) {
      case 'thisMonth':
        // Previous period: last month
        const lastMonth = subMonths(now, 1);
        startDate = startOfMonth(lastMonth);
        endDate = endOfMonth(lastMonth);
        break;
      case '3':
        startDate = subMonths(now, 6);
        endDate = subMonths(now, 3);
        break;
      case '6':
        startDate = subMonths(now, 12);
        endDate = subMonths(now, 6);
        break;
      case '12':
        startDate = subMonths(now, 24);
        endDate = subMonths(now, 12);
        break;
      case 'custom':
        if (dateRange.from && dateRange.to) {
          const duration = dateRange.to.getTime() - dateRange.from.getTime();
          endDate = subDays(dateRange.from, 1);
          startDate = new Date(endDate.getTime() - duration);
        }
        break;
      default:
        if (period.startsWith('month:')) {
          const [yearStr, monthStr] = period.replace('month:', '').split('-');
          const year = parseInt(yearStr);
          const month = parseInt(monthStr) - 1;
          const prevMonth = new Date(year, month - 1, 1);
          startDate = startOfMonth(prevMonth);
          endDate = endOfMonth(prevMonth);
        }
        break;
    }

    if (!startDate || !endDate) return [];

    return matriculas.filter((m) => {
      const matriculaDate = parseDateString(m.data_matricula);
      return isWithinInterval(matriculaDate, { start: startDate!, end: endDate! });
    });
  }, [matriculas, period, dateRange]);

  // Calculate previous period stats
  const previousStats = useMemo(() => {
    // By escola
    const escolaMap = new Map<string, { nome: string; count: number }>();
    previousPeriodMatriculas.forEach(m => {
      const current = escolaMap.get(m.escola_id) || { nome: m.escola_nome || 'Desconhecida', count: 0 };
      escolaMap.set(m.escola_id, { ...current, count: current.count + 1 });
    });
    const byEscola = Array.from(escolaMap.entries()).map(([escola_id, { nome, count }]) => ({
      escola_id,
      escola_nome: nome,
      count,
    }));

    // By consultor
    const consultorMap = new Map<string, { nome: string; count: number }>();
    previousPeriodMatriculas.forEach(m => {
      if (!m.consultor_id) return;
      const current = consultorMap.get(m.consultor_id) || { 
        nome: m.consultor_nome || 'Desconhecido', 
        count: 0 
      };
      consultorMap.set(m.consultor_id, { ...current, count: current.count + 1 });
    });
    const byConsultor = Array.from(consultorMap.entries()).map(([user_id, { nome, count }]) => ({
      user_id,
      consultor_nome: nome,
      count,
    })).sort((a, b) => b.count - a.count);

    // By livro
    const livroMap = new Map<string, { nome: string; count: number }>();
    previousPeriodMatriculas.forEach(m => {
      if (!m.livro_id) return;
      const current = livroMap.get(m.livro_id) || { 
        nome: m.livro_nome || 'Desconhecido', 
        count: 0 
      };
      livroMap.set(m.livro_id, { ...current, count: current.count + 1 });
    });
    const byLivro = Array.from(livroMap.entries()).map(([livro_id, { nome, count }]) => ({
      livro_id,
      livro_nome: nome,
      count,
    })).sort((a, b) => b.count - a.count);

    return { 
      total: previousPeriodMatriculas.length, 
      byEscola, 
      byConsultor,
      byLivro 
    };
  }, [previousPeriodMatriculas]);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
    if (!loading && !isAdmin && !isFranqueado) {
      navigate('/dashboard');
    }
  }, [user, loading, isAdmin, isFranqueado, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Calculate top school from filtered stats
  const topSchool = filteredStats.byEscola.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    { escola_id: '', escola_nome: 'N/A', count: 0 }
  );

  // Calculate top school from previous period
  const prevTopSchool = previousStats.byEscola.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    { escola_id: '', escola_nome: 'N/A', count: 0 }
  );

  // Calculate top consultant from filtered stats
  const topConsultor = filteredStats.byConsultor.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    { user_id: '', consultor_nome: 'N/A', count: 0 }
  );

  // Calculate top consultant from previous period
  const prevTopConsultor = previousStats.byConsultor.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    { user_id: '', consultor_nome: 'N/A', count: 0 }
  );

  // Calculate top book from filtered stats
  const topLivro = filteredStats.byLivro.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    { livro_id: '', livro_nome: 'N/A', count: 0 }
  );

  // Calculate top book from previous period
  const prevTopLivro = previousStats.byLivro.reduce(
    (prev, current) => (current.count > prev.count ? current : prev),
    { livro_id: '', livro_nome: 'N/A', count: 0 }
  );

  // Calculate growth using previous period dynamically
  const growthPercent = calculateVariation(filteredStats.total, previousStats.total);

  const handleExportCSV = () => {
    // Create CSV content using filtered data
    const headers = ['Escola', 'Data da Matrícula', 'Registrado por', 'Data de Registro'];
    const rows = filteredMatriculas.map((m) => [
      m.escola_nome || 'N/A',
      format(parseDateString(m.data_matricula), 'dd/MM/yyyy'),
      m.registrador_nome || 'N/A',
      format(new Date(m.created_at), 'dd/MM/yyyy HH:mm'),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    
    // Download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `relatorio_matriculas_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const handleExportPDF = () => {
    // Calculate period comparison data for PDF
    const now = new Date();
    let currentStart: Date;
    let currentEnd: Date;
    let previousStart: Date;
    let previousEnd: Date;

    switch (period) {
      case 'thisMonth':
        currentStart = startOfMonth(now);
        currentEnd = endOfMonth(now);
        const lastMonthPdf = subMonths(now, 1);
        previousStart = startOfMonth(lastMonthPdf);
        previousEnd = endOfMonth(lastMonthPdf);
        break;
      case '3':
        currentStart = subMonths(now, 3);
        currentEnd = now;
        previousStart = subMonths(now, 6);
        previousEnd = subMonths(now, 3);
        break;
      case '6':
        currentStart = subMonths(now, 6);
        currentEnd = now;
        previousStart = subMonths(now, 12);
        previousEnd = subMonths(now, 6);
        break;
      case '12':
        currentStart = subMonths(now, 12);
        currentEnd = now;
        previousStart = subMonths(now, 24);
        previousEnd = subMonths(now, 12);
        break;
      case 'custom':
        if (dateRange.from && dateRange.to) {
          currentStart = dateRange.from;
          currentEnd = dateRange.to;
          const duration = dateRange.to.getTime() - dateRange.from.getTime();
          previousEnd = subDays(dateRange.from, 1);
          previousStart = new Date(previousEnd.getTime() - duration);
        } else {
          currentStart = subMonths(now, 6);
          currentEnd = now;
          previousStart = subMonths(now, 12);
          previousEnd = subMonths(now, 6);
        }
        break;
      default:
        if (period.startsWith('month:')) {
          const [yearStr, monthStr] = period.replace('month:', '').split('-');
          const year = parseInt(yearStr);
          const month = parseInt(monthStr) - 1;
          currentStart = startOfMonth(new Date(year, month, 1));
          currentEnd = endOfMonth(new Date(year, month, 1));
          const prevMonthDate = new Date(year, month - 1, 1);
          previousStart = startOfMonth(prevMonthDate);
          previousEnd = endOfMonth(prevMonthDate);
        } else {
          currentStart = subMonths(now, 6);
          currentEnd = now;
          previousStart = subMonths(now, 12);
          previousEnd = subMonths(now, 6);
        }
    }

    // Generate period comparison data similar to PeriodComparisonChart
    const daysDiff = Math.ceil((currentEnd.getTime() - currentStart.getTime()) / (1000 * 60 * 60 * 24));
    
    let granularity: 'day' | 'week' | 'month' = 'day';
    if (daysDiff > 90) {
      granularity = 'month';
    } else if (daysDiff > 31) {
      granularity = 'week';
    }


    let currentIntervals: Date[];
    let previousIntervals: Date[];

    if (granularity === 'month') {
      currentIntervals = eachMonthOfInterval({ start: currentStart, end: currentEnd });
      previousIntervals = eachMonthOfInterval({ start: previousStart, end: previousEnd });
    } else if (granularity === 'week') {
      currentIntervals = eachWeekOfInterval({ start: currentStart, end: currentEnd }, { weekStartsOn: 0 });
      previousIntervals = eachWeekOfInterval({ start: previousStart, end: previousEnd }, { weekStartsOn: 0 });
    } else {
      currentIntervals = eachDayOfInterval({ start: currentStart, end: currentEnd });
      previousIntervals = eachDayOfInterval({ start: previousStart, end: previousEnd });
    }

    // Count enrollments per interval
    const countByInterval = (data: typeof filteredMatriculas, intervals: Date[]) => {
      const counts = new Map<string, number>();
      
      intervals.forEach(interval => {
        const key = format(interval, granularity === 'month' ? 'yyyy-MM' : granularity === 'week' ? 'yyyy-ww' : 'yyyy-MM-dd');
        counts.set(key, 0);
      });

      data.forEach(m => {
        const date = parseDateString(m.data_matricula);
        let key: string;
        
        if (granularity === 'month') {
          key = format(startOfMonth(date), 'yyyy-MM');
        } else if (granularity === 'week') {
          key = format(startOfWeek(date, { weekStartsOn: 0 }), 'yyyy-ww');
        } else {
          key = format(date, 'yyyy-MM-dd');
        }
        
        if (counts.has(key)) {
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      });

      return Array.from(counts.values());
    };

    const currentCounts = countByInterval(filteredMatriculas, currentIntervals);
    const previousCounts = countByInterval(previousPeriodMatriculas, previousIntervals);

    const maxLength = Math.max(currentCounts.length, previousCounts.length);
    const periodComparisonData = [];

    for (let i = 0; i < maxLength; i++) {
      let label: string;
      
      if (granularity === 'month') {
        label = currentIntervals[i] 
          ? format(currentIntervals[i], 'MMM', { locale: ptBR })
          : `Mês ${i + 1}`;
      } else if (granularity === 'week') {
        label = `Sem ${i + 1}`;
      } else {
        label = currentIntervals[i] 
          ? format(currentIntervals[i], 'dd/MM', { locale: ptBR })
          : `Dia ${i + 1}`;
      }

      periodComparisonData.push({
        name: label,
        atual: currentCounts[i] || 0,
        anterior: previousCounts[i] || 0,
      });
    }

    // Prepare period label
    const periodLabelText = period === 'thisMonth' 
      ? format(startOfMonth(new Date()), "MMMM 'de' yyyy", { locale: ptBR })
      : period === 'custom' && dateRange.from && dateRange.to
      ? `${format(dateRange.from, 'dd/MM/yy')} - ${format(dateRange.to, 'dd/MM/yy')}`
      : period.startsWith('month:')
      ? (() => {
          const [ys, ms] = period.replace('month:', '').split('-');
          return `${MONTH_NAMES_REL[parseInt(ms) - 1]} de ${ys}`;
        })()
      : period === '3' ? 'Últimos 3 meses'
      : period === '6' ? 'Últimos 6 meses'
      : 'Último ano';
    
    exportReportToPDF(
      filteredMatriculas, 
      filteredStats,
      previousStats,
      periodComparisonData,
      periodLabelText,
      selectedEscolaId
    );
  };

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <BarChart3 className="h-8 w-8 text-primary" />
              Relatórios
            </h1>
            <p className="text-muted-foreground">
              Análise detalhada das matrículas
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* Liquid Glass CTA for franqueados */}
            {!isAdmin && isFranqueado && availableEscolas.length > 1 && (
              <EscolaSelectorCTA
                escolas={availableEscolas}
                selectedId={selectedEscolaId}
                onSelect={setSelectedEscolaId}
              />
            )}
            {isAdmin && (
              <Select value={selectedEscolaId} onValueChange={setSelectedEscolaId}>
                <SelectTrigger className="w-[200px]">
                  <Building2 className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Todas as escolas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as escolas</SelectItem>
                  {availableEscolas.map((escola) => (
                    <SelectItem key={escola.id} value={escola.id}>
                      {escola.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={period} onValueChange={(value) => {
              setPeriod(value);
              if (value !== 'custom') {
                setDateRange({ from: undefined, to: undefined });
              }
            }}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="thisMonth">Este mês</SelectItem>
                <SelectItem value="3">Últimos 3 meses</SelectItem>
                <SelectItem value="6">Últimos 6 meses</SelectItem>
                <SelectItem value="12">Último ano</SelectItem>
                <SelectItem value="custom">Personalizado</SelectItem>
                <SelectItem disabled value="__separator" className="py-0 opacity-50">
                  ── Por mês ──
                </SelectItem>
                {MONTH_NAMES_REL.map((name, idx) => (
                  <SelectItem key={`month-${idx}`} value={`month:${selectedYear}-${String(idx + 1).padStart(2, '0')}`}>
                    {name} {selectedYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {period.startsWith('month:') && (
              <Select value={String(selectedYear)} onValueChange={(v) => {
                const newYear = parseInt(v);
                setSelectedYear(newYear);
                const currentMonth = period.split('-')[1];
                setPeriod(`month:${newYear}-${currentMonth}`);
              }}>
                <SelectTrigger className="w-[90px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[new Date().getFullYear(), new Date().getFullYear() - 1, new Date().getFullYear() - 2, new Date().getFullYear() - 3].map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {period === 'custom' && (
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-[240px] justify-start text-left font-normal',
                      !dateRange.from && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateRange.from && dateRange.to
                      ? `${format(dateRange.from, 'dd/MM/yy', { locale: ptBR })} - ${format(dateRange.to, 'dd/MM/yy', { locale: ptBR })}`
                      : dateRange.from
                      ? `${format(dateRange.from, 'dd/MM/yy', { locale: ptBR })} - ...`
                      : 'Selecionar datas'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="range"
                    selected={{ from: dateRange.from, to: dateRange.to }}
                    onSelect={(range) => {
                      setDateRange({
                        from: range?.from,
                        to: range?.to,
                      });
                      if (range?.from && range?.to) {
                        setCalendarOpen(false);
                      }
                    }}
                    numberOfMonths={2}
                    locale={ptBR}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="gap-2">
                  <Download className="h-4 w-4" />
                  Exportar
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportCSV} className="gap-2 cursor-pointer">
                  <FileText className="h-4 w-4" />
                  Exportar CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportPDF} className="gap-2 cursor-pointer">
                  <FileText className="h-4 w-4" />
                  Exportar PDF
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="animate-fade-in">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Período Atual
              </CardDescription>
              <CardTitle className="text-2xl">{filteredStats.total} matrículas</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-1">
                {period === 'thisMonth' 
                  ? format(startOfMonth(new Date()), "MMMM 'de' yyyy", { locale: ptBR })
                  : period === 'custom' && dateRange.from && dateRange.to
                  ? `${format(dateRange.from, 'dd/MM/yy')} - ${format(dateRange.to, 'dd/MM/yy')}`
                  : period === '3' ? 'Últimos 3 meses'
                  : period === '6' ? 'Últimos 6 meses'
                  : 'Último ano'}
              </p>
              <VariationIndicator 
                current={filteredStats.total} 
                previous={previousStats.total}
              />
            </CardContent>
          </Card>

          <Card className="animate-fade-in">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Crescimento
              </CardDescription>
              <CardTitle className="text-2xl flex items-center gap-2">
                <span className={growthPercent >= 0 ? 'text-green-600' : 'text-red-600'}>
                  {growthPercent >= 0 ? '+' : ''}{growthPercent}%
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Comparado ao período anterior equivalente
              </p>
            </CardContent>
          </Card>

          {(isAdmin || isFranqueado) && (
            <Card className="animate-fade-in">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-2">
                  <Award className="h-4 w-4" />
                  Escola Destaque
                </CardDescription>
                <CardTitle className="text-xl">{topSchool.escola_nome}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-1">
                  {topSchool.count} matrículas realizadas
                </p>
                <VariationIndicator 
                  current={topSchool.count} 
                  previous={prevTopSchool.count}
                />
              </CardContent>
            </Card>
          )}

          <Card className="animate-fade-in">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Consultor Destaque
              </CardDescription>
              <CardTitle className="text-xl">{topConsultor.consultor_nome}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-1">
                {topConsultor.count} matrículas registradas
              </p>
              <VariationIndicator 
                current={topConsultor.count} 
                previous={prevTopConsultor.count}
              />
            </CardContent>
          </Card>

          <Card className="animate-fade-in">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Livro Destaque
              </CardDescription>
              <CardTitle className="text-xl">{topLivro.livro_nome}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-1">
                {topLivro.count} matrículas com este livro
              </p>
              <VariationIndicator 
                current={topLivro.count} 
                previous={prevTopLivro.count}
              />
            </CardContent>
          </Card>
        </div>

        {/* Period Comparison Chart */}
        {(() => {
          const now = new Date();
          let currentStart: Date;
          let currentEnd: Date;
          let previousStart: Date;
          let previousEnd: Date;

          switch (period) {
            case 'thisMonth':
              currentStart = startOfMonth(now);
              currentEnd = endOfMonth(now);
              const lastMonth = subMonths(now, 1);
              previousStart = startOfMonth(lastMonth);
              previousEnd = endOfMonth(lastMonth);
              break;
            case '3':
              currentStart = subMonths(now, 3);
              currentEnd = now;
              previousStart = subMonths(now, 6);
              previousEnd = subMonths(now, 3);
              break;
            case '6':
              currentStart = subMonths(now, 6);
              currentEnd = now;
              previousStart = subMonths(now, 12);
              previousEnd = subMonths(now, 6);
              break;
            case '12':
              currentStart = subMonths(now, 12);
              currentEnd = now;
              previousStart = subMonths(now, 24);
              previousEnd = subMonths(now, 12);
              break;
            case 'custom':
              if (dateRange.from && dateRange.to) {
                currentStart = dateRange.from;
                currentEnd = dateRange.to;
                const duration = dateRange.to.getTime() - dateRange.from.getTime();
                previousEnd = subDays(dateRange.from, 1);
                previousStart = new Date(previousEnd.getTime() - duration);
              } else {
                currentStart = subMonths(now, 6);
                currentEnd = now;
                previousStart = subMonths(now, 12);
                previousEnd = subMonths(now, 6);
              }
              break;
            default:
              currentStart = subMonths(now, 6);
              currentEnd = now;
              previousStart = subMonths(now, 12);
              previousEnd = subMonths(now, 6);
          }

          return (
            <PeriodComparisonChart
              currentPeriodData={filteredMatriculas}
              previousPeriodData={previousPeriodMatriculas}
              currentPeriodStart={currentStart}
              currentPeriodEnd={currentEnd}
              previousPeriodStart={previousStart}
              previousPeriodEnd={previousEnd}
            />
          );
        })()}

        {/* Charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <MatriculasChart data={filteredStats.byMonth} />
          {isAdmin && filteredStats.byEscola.length > 0 && (
            <EscolasChart data={filteredStats.byEscola} />
          )}
        </div>

        {/* Consultores Chart */}
        {filteredStats.byConsultor.length > 0 && (
          <ConsultoresChart data={filteredStats.byConsultor} />
        )}

        {/* Livros Chart */}
        {filteredStats.byLivro.length > 0 && (
          <LivrosReportChart data={filteredStats.byLivro} />
        )}

        {/* School Variations Table */}
        {isAdmin && filteredStats.byEscola.length > 0 && (
          <SchoolVariationsTable 
            currentStats={filteredStats.byEscola}
            previousStats={previousStats.byEscola}
          />
        )}

        {/* Ranking Table */}
        {isAdmin && filteredStats.byEscola.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                Ranking de Escolas
              </CardTitle>
              <CardDescription>
                Classificação por número de matrículas
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredStats.byEscola
                  .sort((a, b) => b.count - a.count)
                  .map((escola, index) => (
                    <div
                      key={escola.escola_id}
                      className="flex items-center gap-4"
                    >
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-white font-bold ${
                          index === 0
                            ? 'gradient-primary'
                            : index === 1
                            ? 'gradient-accent'
                            : index === 2
                            ? 'gradient-info'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{escola.escola_nome}</p>
                        <div className="mt-1 h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full gradient-primary transition-all duration-500"
                            style={{
                              width: `${(escola.count / filteredStats.total) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{escola.count}</p>
                        <p className="text-xs text-muted-foreground">
                          {Math.round((escola.count / filteredStats.total) * 100)}%
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Ranking de Consultores */}
        {filteredStats.byConsultor.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Ranking de Consultores
              </CardTitle>
              <CardDescription>
                Classificação por número de matrículas registradas
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredStats.byConsultor
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 10)
                  .map((consultor, index) => (
                    <div
                      key={consultor.user_id}
                      className="flex items-center gap-4"
                    >
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-white font-bold ${
                          index === 0
                            ? 'gradient-primary'
                            : index === 1
                            ? 'gradient-accent'
                            : index === 2
                            ? 'gradient-info'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{consultor.consultor_nome}</p>
                        <div className="mt-1 h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full gradient-accent transition-all duration-500"
                            style={{
                              width: `${(consultor.count / filteredStats.total) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{consultor.count}</p>
                        <p className="text-xs text-muted-foreground">
                          {Math.round((consultor.count / filteredStats.total) * 100)}%
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Ranking de Livros */}
        {filteredStats.byLivro.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                Ranking de Livros
              </CardTitle>
              <CardDescription>
                Classificação por número de matrículas
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredStats.byLivro
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 10)
                  .map((livro, index) => (
                    <div
                      key={livro.livro_id}
                      className="flex items-center gap-4"
                    >
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-white font-bold ${
                          index === 0
                            ? 'gradient-primary'
                            : index === 1
                            ? 'gradient-accent'
                            : index === 2
                            ? 'gradient-info'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{livro.livro_nome}</p>
                        <div className="mt-1 h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full gradient-info transition-all duration-500"
                            style={{
                              width: `${(livro.count / filteredStats.total) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{livro.count}</p>
                        <p className="text-xs text-muted-foreground">
                          {Math.round((livro.count / filteredStats.total) * 100)}%
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </MatricloudLayout>
  );
}
