import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search } from 'lucide-react';

interface SfFinanceiroFiltersProps {
  busca: string;
  onBuscaChange: (v: string) => void;
  statusFilter: string;
  onStatusChange: (v: string) => void;
  categoriaFilter: string;
  onCategoriaChange: (v: string) => void;
  categorias: any[];
  de: string;
  onDeChange: (v: string) => void;
  ate: string;
  onAteChange: (v: string) => void;
}

export function SfFinanceiroFilters({
  busca, onBuscaChange,
  statusFilter, onStatusChange,
  categoriaFilter, onCategoriaChange,
  categorias,
  de, onDeChange,
  ate, onAteChange,
}: SfFinanceiroFiltersProps) {
  return (
    <div className="flex flex-wrap gap-2 items-end">
      <div className="relative flex-1 min-w-[180px]">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar descrição..."
          value={busca}
          onChange={e => onBuscaChange(e.target.value)}
          className="pl-8"
        />
      </div>
      <Select value={statusFilter} onValueChange={onStatusChange}>
        <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Todos</SelectItem>
          <SelectItem value="pendente">Pendente</SelectItem>
          <SelectItem value="pago">Pago</SelectItem>
          <SelectItem value="vencido">Vencido</SelectItem>
          <SelectItem value="parcial">Parcial</SelectItem>
        </SelectContent>
      </Select>
      <Select value={categoriaFilter} onValueChange={onCategoriaChange}>
        <SelectTrigger className="w-[150px]"><SelectValue placeholder="Categoria" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Todas</SelectItem>
          {categorias.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
        </SelectContent>
      </Select>
      <Input type="date" value={de} onChange={e => onDeChange(e.target.value)} className="w-[140px]" />
      <Input type="date" value={ate} onChange={e => onAteChange(e.target.value)} className="w-[140px]" />
    </div>
  );
}
