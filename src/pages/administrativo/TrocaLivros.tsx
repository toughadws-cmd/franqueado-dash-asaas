import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { AdminFilters } from '@/components/administrativo/AdminFilters';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CalendarIcon, Search, Package, Loader2, BookOpen, Truck, Check } from 'lucide-react';
import { format, addWeeks } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const CROSS_COURSE_TRANSITIONS: Record<string, string> = {
  'Kids Four': 'Adventure One',
  'Adventure Three': 'Connect Two',
  'Connect Four': 'Explore One',
  'Discover Three': 'Explore One',
  'Explore Three': 'Infinity One',
};

const STATUS_CONFIG: Record<string, { label: string; variant: 'secondary' | 'default' | 'outline'; className: string }> = {
  pendente: { label: 'Pendente', variant: 'secondary', className: 'bg-amber-500/20 text-amber-700 dark:text-amber-400 border-0' },
  pedido_feito: { label: 'Pedido Feito', variant: 'outline', className: 'bg-blue-500/20 text-blue-700 dark:text-blue-400 border-0' },
  entregue: { label: 'Entregue', variant: 'default', className: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0' },
};

const formatCurrency = (v: number | null) => {
  if (v == null) return '—';
  return `R$ ${Number(v).toFixed(2).replace('.', ',')}`;
};

interface EntregaRow {
  id: string;
  aluno_id: string;
  aluno_nome: string;
  livro_nome: string;
  status: string;
  data_entrega: string | null;
  valor_pago: number | null;
  created_at: string;
  escola_id: string;
  isFuture?: boolean;
  estimatedDate?: Date;
  estimatedValue?: number;
}

export default function TrocaLivros() {
  const { isAdmin, isFranqueado, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const queryClient = useQueryClient();

  const [escolaFilter, setEscolaFilter] = useState(() => escolaIds?.length ? escolaIds[0] : 'all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [mesFilter, setMesFilter] = useState('all');
  const [busca, setBusca] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Dialog state
  const [entregaDialog, setEntregaDialog] = useState<{ open: boolean; entregaId: string; alunoNome: string }>({ open: false, entregaId: '', alunoNome: '' });
  const [entregaDate, setEntregaDate] = useState<Date | undefined>(new Date());
  const [entregaValor, setEntregaValor] = useState('');

  const activeEscolaIds = useMemo(() => {
    if (!isAdmin) return escolaIds;
    if (escolaFilter !== 'all') return [escolaFilter];
    if (regiaoFilter !== 'all') return escolas.filter(e => e.regiao === regiaoFilter && e.ativa).map(e => e.id);
    return escolas.filter(e => e.ativa).map(e => e.id);
  }, [isAdmin, escolaIds, escolaFilter, regiaoFilter, escolas]);

  // Fetch registered deliveries
  const { data: entregas = [], isLoading: loadingEntregas } = useQuery({
    queryKey: ['troca-livros-entregas', activeEscolaIds],
    queryFn: async () => {
      if (!activeEscolaIds.length) return [];
      const { data, error } = await supabase
        .from('entregas_livro')
        .select('*, alunos(nome)')
        .in('escola_id', activeEscolaIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map((e: any) => ({
        id: e.id,
        aluno_id: e.aluno_id,
        aluno_nome: e.alunos?.nome || 'Aluno',
        livro_nome: e.livro_nome,
        status: e.status || (e.entregue ? 'entregue' : 'pendente'),
        data_entrega: e.data_entrega,
        valor_pago: e.valor_pago,
        created_at: e.created_at,
        escola_id: e.escola_id,
      })) as EntregaRow[];
    },
    enabled: activeEscolaIds.length > 0,
  });

  // Fetch future projections for all active students
  const { data: projections = [], isLoading: loadingProjections } = useQuery({
    queryKey: ['troca-livros-projecoes', activeEscolaIds],
    queryFn: async () => {
      if (!activeEscolaIds.length) return [];

      // Get all active students with material plans
      const { data: contratos } = await supabase
        .from('contratos')
        .select('aluno_id, escola_id, valor_material, plano_id')
        .in('escola_id', activeEscolaIds)
        .eq('status', 'ativo');

      if (!contratos?.length) return [];

      const results: EntregaRow[] = [];

      for (const contrato of contratos) {
        let valorMaterial = contrato.valor_material || 0;

        if (contrato.plano_id) {
          const { data: plano } = await supabase
            .from('planos_precos')
            .select('tipo, valor_material')
            .eq('id', contrato.plano_id)
            .single();
          if (!plano || plano.tipo !== 'mensalidade_material') continue;
          if (plano.valor_material) valorMaterial = plano.valor_material;
        } else if (valorMaterial <= 0) {
          continue;
        }

        // Get active turma
        const { data: turmaAlunos } = await supabase
          .from('turma_alunos')
          .select('turma_id')
          .eq('aluno_id', contrato.aluno_id)
          .eq('status', 'ativo');

        if (!turmaAlunos?.length) continue;

        const { data: turma } = await supabase
          .from('turmas')
          .select('*')
          .eq('id', turmaAlunos[0].turma_id)
          .single();

        if (!turma?.livro_id) continue;

        const { data: aluno } = await supabase
          .from('alunos')
          .select('nome')
          .eq('id', contrato.aluno_id)
          .single();

        // Get last scheduled class
        const { data: turmaAulas } = await supabase
          .from('turma_aulas')
          .select('data_prevista')
          .eq('turma_id', turma.id)
          .order('step_numero', { ascending: false })
          .limit(1);

        const { data: currentBook } = await supabase
          .from('ped_livros')
          .select('id, nome, ordem, curso_id, total_aulas')
          .eq('id', turma.livro_id)
          .single();

        if (!currentBook) continue;

        const diasSemana = turma.dias_semana ? turma.dias_semana.split(',').length : 1;
        let currentEndDate: Date;
        if (turmaAulas?.length) {
          currentEndDate = new Date(turmaAulas[0].data_prevista + 'T00:00:00');
        } else {
          currentEndDate = addWeeks(new Date(), Math.ceil(currentBook.total_aulas / diasSemana));
        }

        // Check existing deliveries for this student
        const existingLivros = entregas
          .filter(e => e.aluno_id === contrato.aluno_id)
          .map(e => e.livro_nome);

        let bookName = currentBook.nome;
        let bookCursoId = currentBook.curso_id;
        let bookOrdem = currentBook.ordem;
        let prevEndDate = currentEndDate;

        for (let i = 0; i < 3; i++) {
          let nextBook: any = null;
          const crossTarget = CROSS_COURSE_TRANSITIONS[bookName];
          if (crossTarget) {
            const { data } = await supabase
              .from('ped_livros')
              .select('id, nome, ordem, curso_id, total_aulas')
              .eq('nome', crossTarget)
              .eq('ativo', true)
              .maybeSingle();
            nextBook = data;
          } else {
            const { data } = await supabase
              .from('ped_livros')
              .select('id, nome, ordem, curso_id, total_aulas')
              .eq('curso_id', bookCursoId)
              .eq('ordem', bookOrdem + 1)
              .eq('ativo', true)
              .maybeSingle();
            nextBook = data;
          }

          if (!nextBook) break;

          // Skip if already has a delivery record for this book
          if (existingLivros.includes(nextBook.nome)) {
            bookName = nextBook.nome;
            bookCursoId = nextBook.curso_id;
            bookOrdem = nextBook.ordem;
            const weeksForBook = Math.ceil(nextBook.total_aulas / diasSemana);
            prevEndDate = addWeeks(addWeeks(prevEndDate, 1), weeksForBook);
            continue;
          }

          const startDate = addWeeks(prevEndDate, 1);
          const weeksForBook = Math.ceil(nextBook.total_aulas / diasSemana);
          const endDate = addWeeks(startDate, weeksForBook);

          results.push({
            id: `future-${contrato.aluno_id}-${nextBook.nome}`,
            aluno_id: contrato.aluno_id,
            aluno_nome: aluno?.nome || 'Aluno',
            livro_nome: nextBook.nome,
            status: 'futuro',
            data_entrega: null,
            valor_pago: null,
            created_at: '',
            escola_id: contrato.escola_id,
            isFuture: true,
            estimatedDate: startDate,
            estimatedValue: valorMaterial,
          });

          bookName = nextBook.nome;
          bookCursoId = nextBook.curso_id;
          bookOrdem = nextBook.ordem;
          prevEndDate = endDate;
        }
      }

      return results;
    },
    enabled: activeEscolaIds.length > 0 && !loadingEntregas,
  });

  // Update status mutation
  const updateStatus = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const { error } = await supabase
        .from('entregas_livro')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['troca-livros-entregas'] });
      toast.success('Status atualizado');
    },
  });

  // Batch update mutation
  const batchUpdate = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .from('entregas_livro')
        .update({ status: 'pedido_feito' })
        .in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['troca-livros-entregas'] });
      setSelectedIds(new Set());
      toast.success('Status atualizado em lote');
    },
  });

  const handleStatusChange = (id: string, newStatus: string, alunoNome: string) => {
    if (newStatus === 'entregue') {
      setEntregaDialog({ open: true, entregaId: id, alunoNome });
      setEntregaDate(new Date());
      setEntregaValor('');
    } else {
      updateStatus.mutate({ id, updates: { status: newStatus } });
    }
  };

  const handleConfirmEntrega = () => {
    updateStatus.mutate({
      id: entregaDialog.entregaId,
      updates: {
        status: 'entregue',
        entregue: true,
        data_entrega: entregaDate ? format(entregaDate, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
        valor_pago: entregaValor ? parseFloat(entregaValor) : null,
      },
    });
    setEntregaDialog({ open: false, entregaId: '', alunoNome: '' });
  };

  const handleBatchPedidoFeito = () => {
    const realIds = Array.from(selectedIds).filter(id => !id.startsWith('future-'));
    if (!realIds.length) {
      toast.error('Selecione entregas registradas para atualizar');
      return;
    }
    batchUpdate.mutate(realIds);
  };

  // Combine and filter
  const allRows = useMemo(() => {
    const combined = [...entregas, ...projections];
    let filtered = combined;

    if (statusFilter !== 'all') {
      filtered = filtered.filter(r => r.isFuture ? statusFilter === 'futuro' : r.status === statusFilter);
    }

    if (busca) {
      const term = busca.toLowerCase();
      filtered = filtered.filter(r =>
        r.aluno_nome.toLowerCase().includes(term) || r.livro_nome.toLowerCase().includes(term)
      );
    }

    if (mesFilter !== 'all') {
      const mesNum = parseInt(mesFilter);
      filtered = filtered.filter(r => {
        if (r.isFuture && r.estimatedDate) {
          return r.estimatedDate.getMonth() + 1 === mesNum;
        }
        if (r.created_at) {
          return new Date(r.created_at).getMonth() + 1 === mesNum;
        }
        return false;
      });
    }

    return filtered;
  }, [entregas, projections, statusFilter, busca, mesFilter]);

  const isLoading = loadingEntregas || loadingProjections;

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === allRows.filter(r => !r.isFuture && r.status === 'pendente').length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allRows.filter(r => !r.isFuture && r.status === 'pendente').map(r => r.id)));
    }
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Troca de Livros</h1>
            <p className="text-sm text-muted-foreground">Gerencie entregas de material didático e projeções futuras</p>
          </div>
          {selectedIds.size > 0 && (
            <Button onClick={handleBatchPedidoFeito} disabled={batchUpdate.isPending} className="gap-2">
              <Package className="h-4 w-4" />
              Marcar {selectedIds.size} como Pedido Feito
            </Button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <AdminFilters
            escolaFilter={escolaFilter}
            onEscolaChange={setEscolaFilter}
            regiaoFilter={regiaoFilter}
            onRegiaoChange={setRegiaoFilter}
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos status</SelectItem>
              <SelectItem value="pendente">Pendente</SelectItem>
              <SelectItem value="pedido_feito">Pedido Feito</SelectItem>
              <SelectItem value="entregue">Entregue</SelectItem>
              <SelectItem value="futuro">Futuro (estimado)</SelectItem>
            </SelectContent>
          </Select>
          <Select value={mesFilter} onValueChange={setMesFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos meses</SelectItem>
              {MESES.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar aluno ou livro..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Summary badges */}
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="bg-amber-500/20 text-amber-700 dark:text-amber-400 border-0">
            {entregas.filter(e => e.status === 'pendente').length} Pendentes
          </Badge>
          <Badge variant="secondary" className="bg-blue-500/20 text-blue-700 dark:text-blue-400 border-0">
            {entregas.filter(e => e.status === 'pedido_feito').length} Pedidos Feitos
          </Badge>
          <Badge variant="secondary" className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0">
            {entregas.filter(e => e.status === 'entregue').length} Entregues
          </Badge>
          <Badge variant="secondary" className="bg-purple-500/20 text-purple-700 dark:text-purple-400 border-0">
            {projections.length} Projeções Futuras
          </Badge>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : allRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <BookOpen className="h-10 w-10 mb-2 opacity-50" />
            <p>Nenhuma troca de livro encontrada</p>
          </div>
        ) : (
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={selectedIds.size > 0 && selectedIds.size === allRows.filter(r => !r.isFuture && r.status === 'pendente').length}
                      onCheckedChange={toggleAll}
                    />
                  </TableHead>
                  <TableHead>Aluno</TableHead>
                  <TableHead>Livro</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allRows.map(row => (
                  <TableRow key={row.id} className={row.isFuture ? 'opacity-70 border-dashed' : ''}>
                    <TableCell>
                      {!row.isFuture && row.status === 'pendente' && (
                        <Checkbox
                          checked={selectedIds.has(row.id)}
                          onCheckedChange={() => toggleSelect(row.id)}
                        />
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{row.aluno_nome}</TableCell>
                    <TableCell>{row.livro_nome}</TableCell>
                    <TableCell>
                      {row.isFuture && row.estimatedDate
                        ? `~${format(row.estimatedDate, 'MMM/yyyy', { locale: ptBR })}`
                        : row.data_entrega
                          ? format(new Date(row.data_entrega + 'T00:00:00'), 'dd/MM/yyyy')
                          : row.created_at
                            ? format(new Date(row.created_at), 'dd/MM/yyyy')
                            : '—'}
                    </TableCell>
                    <TableCell>
                      {row.isFuture
                        ? formatCurrency(row.estimatedValue ?? null)
                        : formatCurrency(row.valor_pago)}
                    </TableCell>
                    <TableCell>
                      {row.isFuture ? (
                        <Badge variant="outline" className="border-dashed text-purple-600 dark:text-purple-400">
                          Futuro (estimado)
                        </Badge>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="cursor-pointer focus:outline-none">
                              <Badge
                                variant={STATUS_CONFIG[row.status]?.variant || 'secondary'}
                                className={cn(STATUS_CONFIG[row.status]?.className, 'hover:opacity-80 transition-opacity')}
                              >
                                {STATUS_CONFIG[row.status]?.label || row.status}
                              </Badge>
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-[180px]">
                            {row.status !== 'pendente' && (
                              <DropdownMenuItem onClick={() => handleStatusChange(row.id, 'pendente', row.aluno_nome)}>
                                <Package className="h-4 w-4 mr-2" /> Pendente
                              </DropdownMenuItem>
                            )}
                            {row.status !== 'pedido_feito' && (
                              <DropdownMenuItem onClick={() => handleStatusChange(row.id, 'pedido_feito', row.aluno_nome)}>
                                <Truck className="h-4 w-4 mr-2" /> Pedido Feito
                              </DropdownMenuItem>
                            )}
                            {row.status !== 'entregue' && (
                              <DropdownMenuItem onClick={() => handleStatusChange(row.id, 'entregue', row.aluno_nome)}>
                                <Check className="h-4 w-4 mr-2" /> Marcar como Entregue
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Entrega Dialog */}
      <Dialog open={entregaDialog.open} onOpenChange={open => !open && setEntregaDialog({ open: false, entregaId: '', alunoNome: '' })}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmar Entrega</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Registrar entrega para <span className="font-medium text-foreground">{entregaDialog.alunoNome}</span>
            </p>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Data de Entrega</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn('w-full justify-start text-left font-normal', !entregaDate && 'text-muted-foreground')}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {entregaDate ? format(entregaDate, 'dd/MM/yyyy') : 'Selecionar data'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={entregaDate}
                    onSelect={setEntregaDate}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Valor Pago (R$)</label>
              <Input
                type="number"
                step="0.01"
                placeholder="0,00"
                value={entregaValor}
                onChange={e => setEntregaValor(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEntregaDialog({ open: false, entregaId: '', alunoNome: '' })}>
              Cancelar
            </Button>
            <Button onClick={handleConfirmEntrega} disabled={updateStatus.isPending}>
              Confirmar Entrega
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdministrativoLayout>
  );
}
