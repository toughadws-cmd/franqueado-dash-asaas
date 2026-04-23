import { useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Search, X, CalendarIcon } from 'lucide-react';
import { format, subMonths, addMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface FinanceiroFiltersProps {
  search: string;
  onSearchChange: (v: string) => void;
  statusFilter: string;
  onStatusChange: (v: string) => void;
  categoriaFilter: string;
  onCategoriaChange: (v: string) => void;
  categorias: { value: string; label: string }[];
  periodoFilter: string;
  onPeriodoChange: (v: string) => void;
  onClear: () => void;
  customDateRange?: { from?: Date; to?: Date };
  onCustomDateRangeChange?: (range: { from?: Date; to?: Date }) => void;
}

export function FinanceiroFilters({
  search, onSearchChange,
  statusFilter, onStatusChange,
  categoriaFilter, onCategoriaChange,
  categorias,
  periodoFilter, onPeriodoChange,
  onClear,
  customDateRange,
  onCustomDateRangeChange,
}: FinanceiroFiltersProps) {
  const hasFilters = search || statusFilter !== 'all' || categoriaFilter !== 'all' || periodoFilter !== 'all';

  // Generate month options: 6 months back + 6 months forward
  const monthOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = -6; i <= 6; i++) {
      const d = i < 0 ? subMonths(now, Math.abs(i)) : addMonths(now, i);
      const val = `mes:${format(d, 'yyyy-MM')}`;
      const label = format(d, 'MMMM yyyy', { locale: ptBR });
      opts.push({ value: val, label: label.charAt(0).toUpperCase() + label.slice(1) });
    }
    return opts;
  }, []);

  return (
    <div className="flex flex-wrap gap-3 items-center">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar..."
          value={search}
          onChange={e => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>

      <Select value={periodoFilter} onValueChange={onPeriodoChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Período" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          <SelectItem value="hoje">Hoje</SelectItem>
          <SelectItem value="semana">Esta semana</SelectItem>
          <SelectItem value="mes">Este mês</SelectItem>
          <SelectItem value="custom">Personalizado</SelectItem>
          {monthOptions.map(opt => (
            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {periodoFilter === 'custom' && onCustomDateRangeChange && (
        <>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("w-[140px] justify-start text-left font-normal gap-1", !customDateRange?.from && "text-muted-foreground")}>
                <CalendarIcon className="h-3.5 w-3.5" />
                {customDateRange?.from ? format(customDateRange.from, 'dd/MM/yyyy') : 'De'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={customDateRange?.from}
                onSelect={d => onCustomDateRangeChange({ ...customDateRange, from: d || undefined })}
                locale={ptBR}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("w-[140px] justify-start text-left font-normal gap-1", !customDateRange?.to && "text-muted-foreground")}>
                <CalendarIcon className="h-3.5 w-3.5" />
                {customDateRange?.to ? format(customDateRange.to, 'dd/MM/yyyy') : 'Até'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={customDateRange?.to}
                onSelect={d => onCustomDateRangeChange({ ...customDateRange, to: d || undefined })}
                locale={ptBR}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
        </>
      )}

      <Select value={statusFilter} onValueChange={onStatusChange}>
        <SelectTrigger className="w-[150px]">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          <SelectItem value="em_aberto">Em aberto</SelectItem>
          <SelectItem value="atrasado">Atrasado</SelectItem>
          <SelectItem value="pago">Pago / Recebido</SelectItem>
        </SelectContent>
      </Select>

      <Select value={categoriaFilter} onValueChange={onCategoriaChange}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="Categoria" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas</SelectItem>
          {categorias.map(c => (
            <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={onClear} className="gap-1">
          <X className="h-3 w-3" /> Limpar
        </Button>
      )}
    </div>
  );
}
