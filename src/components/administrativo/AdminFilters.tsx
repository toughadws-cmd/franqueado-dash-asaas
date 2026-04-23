import { useEffect, useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEscolas } from '@/hooks/useEscolas';
import { useAuth } from '@/contexts/AuthContext';
import { EscolaSelectorCTA } from '@/components/EscolaSelectorCTA';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

interface AdminFiltersProps {
  escolaFilter: string;
  onEscolaChange: (v: string) => void;
  regiaoFilter: string;
  onRegiaoChange: (v: string) => void;
  showMes?: boolean;
  mesFilter?: string;
  onMesChange?: (v: string) => void;
}

export function AdminFilters({
  escolaFilter, onEscolaChange,
  regiaoFilter, onRegiaoChange,
  showMes, mesFilter, onMesChange,
}: AdminFiltersProps) {
  const { isAdmin, isFranqueado, escolaIds } = useAuth();
  const { escolas } = useEscolas();

  const regioes = useMemo(() => {
    const set = new Set(escolas.map(e => e.regiao).filter(Boolean));
    return Array.from(set).sort() as string[];
  }, [escolas]);

  const escolasVisiveis = useMemo(() => {
    if (isFranqueado && !isAdmin) return escolas.filter(e => e.ativa && escolaIds.includes(e.id));
    let list = escolas.filter(e => e.ativa);
    if (regiaoFilter !== 'all') list = list.filter(e => e.regiao === regiaoFilter);
    return list;
  }, [escolas, regiaoFilter, isFranqueado, isAdmin, escolaIds]);

  // Franqueado with multiple schools: force one-unit-at-a-time selection
  const needsForcedSelection = !isAdmin && isFranqueado && escolasVisiveis.length > 1;
  useEffect(() => {
    if (needsForcedSelection && escolaFilter === 'all' && escolasVisiveis[0]) {
      onEscolaChange(escolasVisiveis[0].id);
    }
  }, [needsForcedSelection, escolaFilter, escolasVisiveis, onEscolaChange]);

  if (needsForcedSelection) {
    return (
      <EscolaSelectorCTA
        escolas={escolasVisiveis}
        selectedId={escolaFilter}
        onSelect={onEscolaChange}
        allowAll={false}
      />
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <Select value={escolaFilter} onValueChange={onEscolaChange}>
        <SelectTrigger className="w-[200px]"><SelectValue placeholder="Escola" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as escolas</SelectItem>
          {escolasVisiveis.map(e => (
            <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={regiaoFilter} onValueChange={onRegiaoChange}>
        <SelectTrigger className="w-[160px]"><SelectValue placeholder="Região" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas regiões</SelectItem>
          {regioes.map(r => (
            <SelectItem key={r} value={r}>{r}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showMes && onMesChange && (
        <Select value={mesFilter || 'all'} onValueChange={onMesChange}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Mês" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos meses</SelectItem>
            {MESES.map((m, i) => (
              <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

export function useAdminFilter(escolaFilter: string, regiaoFilter: string) {
  const { escolas } = useEscolas();
  const { isAdmin, escolaIds: userEscolaIds } = useAuth();

  const filterByEscola = useMemo(() => {
    return <T extends { escola_id: string }>(items: T[]): T[] => {
      if (escolaFilter !== 'all') return items.filter(i => i.escola_id === escolaFilter);
      if (regiaoFilter !== 'all') {
        const escolaIds = escolas.filter(e => e.regiao === regiaoFilter).map(e => e.id);
        return items.filter(i => escolaIds.includes(i.escola_id));
      }
      // Defense in depth: non-admins must never see data outside their own escolas
      if (!isAdmin && userEscolaIds.length > 0) {
        return items.filter(i => userEscolaIds.includes(i.escola_id));
      }
      return items;
    };
  }, [escolaFilter, regiaoFilter, escolas, isAdmin, userEscolaIds]);

  return { filterByEscola };
}
