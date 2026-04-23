import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Filter, CalendarIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { MultiSelect } from '@/components/ui/multi-select';
import { Escola } from '@/hooks/useEscolas';
import { Livro } from '@/hooks/useLivros';

export interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

type ComparisonMode = 'escola' | 'estado' | 'regiao';

interface DashboardFiltersProps {
  period: string;
  onPeriodChange: (value: string) => void;
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  escolaIds: string[];
  onEscolasChange: (values: string[]) => void;
  escolas: Escola[];
  showEscolaFilter: boolean;
  livroIds: string[];
  onLivrosChange: (values: string[]) => void;
  livros?: Livro[];
  hideTestSchools?: boolean;
  onHideTestSchoolsChange?: (value: boolean) => void;
  showTestSchoolToggle?: boolean;
  regionIds?: string[];
  onRegionsChange?: (values: string[]) => void;
  stateIds?: string[];
  onStatesChange?: (values: string[]) => void;
  showGeographicFilters?: boolean;
  comparisonMode?: ComparisonMode;
  onComparisonModeChange?: (value: ComparisonMode) => void;
}

const PERIOD_OPTIONS = [
  { value: 'all', label: 'Todo o período' },
  { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: '90', label: 'Últimos 3 meses' },
  { value: '180', label: 'Últimos 6 meses' },
  { value: '365', label: 'Último ano' },
  { value: 'custom', label: 'Personalizado' },
];

const COMPARISON_OPTIONS: Array<{ value: ComparisonMode; label: string }> = [
  { value: 'regiao', label: 'Comparar por região' },
  { value: 'estado', label: 'Comparar por estado' },
  { value: 'escola', label: 'Comparar por escola' },
];

export function DashboardFilters({
  period,
  onPeriodChange,
  dateRange,
  onDateRangeChange,
  escolaIds,
  onEscolasChange,
  escolas,
  showEscolaFilter,
  livroIds,
  onLivrosChange,
  livros,
  hideTestSchools = false,
  onHideTestSchoolsChange,
  showTestSchoolToggle = false,
  regionIds = [],
  onRegionsChange,
  stateIds = [],
  onStatesChange,
  showGeographicFilters = false,
  comparisonMode = 'escola',
  onComparisonModeChange,
}: DashboardFiltersProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);

  const activeEscolas = useMemo(() => {
    let filtered = escolas.filter((e) => e.ativa);

    if (showGeographicFilters && regionIds.length > 0) {
      filtered = filtered.filter((e) => e.regiao && regionIds.includes(e.regiao));
    }

    if (showGeographicFilters && stateIds.length > 0) {
      filtered = filtered.filter((e) => e.estado && stateIds.includes(e.estado));
    }

    return filtered;
  }, [escolas, regionIds, showGeographicFilters, stateIds]);

  const activeLivros = livros?.filter((l) => l.ativo) || [];

  const regionOptions = useMemo(
    () => Array.from(new Set(escolas.map((e) => e.regiao).filter(Boolean) as string[]))
      .sort((a, b) => a.localeCompare(b))
      .map((regiao) => ({ value: regiao, label: regiao })),
    [escolas]
  );

  const stateOptions = useMemo(() => {
    const source = regionIds.length > 0
      ? escolas.filter((e) => e.regiao && regionIds.includes(e.regiao))
      : escolas;

    return Array.from(new Set(source.map((e) => e.estado).filter(Boolean) as string[]))
      .sort((a, b) => a.localeCompare(b))
      .map((estado) => ({ value: estado, label: estado }));
  }, [escolas, regionIds]);

  const escolaOptions = activeEscolas.map((e) => ({
    value: e.id,
    label: e.nome,
  }));

  const livroOptions = activeLivros.map((l) => ({
    value: l.id,
    label: l.nome,
  }));

  const handlePeriodChange = (value: string) => {
    onPeriodChange(value);
    if (value !== 'custom') {
      onDateRangeChange({ from: undefined, to: undefined });
    }
  };

  const formatDateRange = () => {
    if (dateRange.from && dateRange.to) {
      return `${format(dateRange.from, 'dd/MM/yy', { locale: ptBR })} - ${format(dateRange.to, 'dd/MM/yy', { locale: ptBR })}`;
    }
    if (dateRange.from) {
      return `${format(dateRange.from, 'dd/MM/yy', { locale: ptBR })} - ...`;
    }
    return 'Selecionar datas';
  };

  return (
    <motion.div
      className="flex flex-wrap items-center gap-3"
      initial={{ opacity: 0, y: -20 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      viewport={{ once: false, amount: 0.5 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <motion.div className="flex items-center gap-2 text-muted-foreground" whileHover={{ scale: 1.02 }}>
        <Filter className="h-4 w-4" />
        <span className="text-sm font-medium">Filtros:</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: false }}
        transition={{ duration: 0.3, delay: 0.15 }}
      >
        <Select value={period} onValueChange={handlePeriodChange}>
          <SelectTrigger className="h-9 w-full sm:w-[180px] transition-all duration-200 hover:border-foreground/30">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            {PERIOD_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </motion.div>

      <AnimatePresence>
        {period === 'custom' && (
          <motion.div
            initial={{ opacity: 0, width: 0, scale: 0.8 }}
            animate={{ opacity: 1, width: 'auto', scale: 1 }}
            exit={{ opacity: 0, width: 0, scale: 0.8 }}
            transition={{ duration: 0.3 }}
          >
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'h-9 w-full sm:w-[240px] justify-start text-left font-normal transition-all duration-200 hover:border-foreground/30',
                    !dateRange.from && 'text-muted-foreground'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {formatDateRange()}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="range"
                  selected={{ from: dateRange.from, to: dateRange.to }}
                  onSelect={(range) => {
                    onDateRangeChange({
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
                  className="pointer-events-auto p-3"
                />
              </PopoverContent>
            </Popover>
          </motion.div>
        )}
      </AnimatePresence>

      {showGeographicFilters && onRegionsChange && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false }}
          transition={{ duration: 0.3, delay: 0.18 }}
        >
          <MultiSelect
            options={regionOptions}
            selected={regionIds}
            onChange={onRegionsChange}
            placeholder="Todas as regiões"
            emptyMessage="Nenhuma região encontrada."
            className="w-full sm:w-[220px]"
          />
        </motion.div>
      )}

      {showGeographicFilters && onStatesChange && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false }}
          transition={{ duration: 0.3, delay: 0.2 }}
        >
          <MultiSelect
            options={stateOptions}
            selected={stateIds}
            onChange={onStatesChange}
            placeholder="Todos os estados"
            emptyMessage="Nenhum estado encontrado."
            className="w-full sm:w-[210px]"
          />
        </motion.div>
      )}

      {showEscolaFilter && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false }}
          transition={{ duration: 0.3, delay: 0.22 }}
        >
          <MultiSelect
            options={escolaOptions}
            selected={escolaIds}
            onChange={onEscolasChange}
            placeholder="Todas as escolas"
            emptyMessage="Nenhuma escola encontrada."
            className="w-full sm:w-[220px]"
          />
        </motion.div>
      )}

      {livros && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false }}
          transition={{ duration: 0.3, delay: 0.25 }}
        >
          <MultiSelect
            options={livroOptions}
            selected={livroIds}
            onChange={onLivrosChange}
            placeholder="Todos os livros"
            emptyMessage="Nenhum livro encontrado."
            className="w-full sm:w-[200px]"
          />
        </motion.div>
      )}

      {showGeographicFilters && onComparisonModeChange && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false }}
          transition={{ duration: 0.3, delay: 0.28 }}
        >
          <Select value={comparisonMode} onValueChange={(value) => onComparisonModeChange(value as ComparisonMode)}>
            <SelectTrigger className="h-9 w-full sm:w-[220px] transition-all duration-200 hover:border-foreground/30">
              <SelectValue placeholder="Comparar por" />
            </SelectTrigger>
            <SelectContent>
              {COMPARISON_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </motion.div>
      )}

      {showTestSchoolToggle && onHideTestSchoolsChange && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: false }}
          transition={{ duration: 0.3, delay: 0.3 }}
          className="flex items-center gap-2"
        >
          <Switch id="hide-test-schools" checked={hideTestSchools} onCheckedChange={onHideTestSchoolsChange} />
          <Label htmlFor="hide-test-schools" className="cursor-pointer text-sm text-muted-foreground">
            Esconder Escola Teste
          </Label>
        </motion.div>
      )}
    </motion.div>
  );
}
