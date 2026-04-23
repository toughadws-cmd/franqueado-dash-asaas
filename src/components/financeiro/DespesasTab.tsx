import { useState, useMemo } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FinanceiroFilters } from './FinanceiroFilters';
import { InformarPagamentoDialog } from './InformarPagamentoDialog';
import { VisualizarLancamentoDialog } from './VisualizarLancamentoDialog';
import { EditarLancamentoDialog } from './EditarLancamentoDialog';
import { StatusBadgeDropdown } from './StatusBadgeDropdown';
import { BulkPaymentDialog } from './BulkPaymentDialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { MoreHorizontal, Download, CreditCard, Eye, Edit, CheckCheck, Wallet, Trash2, AlertTriangle, CalendarCheck, Clock, DollarSign, TrendingUp } from 'lucide-react';
import { format, startOfWeek, endOfWeek, endOfMonth } from 'date-fns';

interface DespesasTabProps {
  despesas: any[];
  initialFilter?: string;
  onRegistrarPagamento: (data: { id: string; valor: number; forma_pagamento: string; observacoes?: string }) => void;
  onUpdate: (data: any) => void;
  onDelete?: (id: string) => void;
  isPending?: boolean;
}

function getStatus(item: any) {
  const valorPago = Number(item.valor_pago || 0);
  const valor = Number(item.valor);
  if (valorPago >= valor && valor > 0) return 'pago';
  if (item.data_vencimento < format(new Date(), 'yyyy-MM-dd')) return 'atrasado';
  return 'em_aberto';
}

const categorias = [
  { value: 'fixa', label: 'Fixa' },
  { value: 'variavel', label: 'Variável' },
  { value: 'folha_pagamento', label: 'Folha de Pagamento' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'imposto', label: 'Imposto' },
];

export function DespesasTab({ despesas, initialFilter, onRegistrarPagamento, onUpdate, onDelete, isPending }: DespesasTabProps) {
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const endMonth = format(endOfMonth(today), 'yyyy-MM-dd');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialFilter === 'vencidas' ? 'atrasado' : 'all');
  const [categoriaFilter, setCategoriaFilter] = useState('all');
  const [periodoFilter, setPeriodoFilter] = useState(initialFilter === 'a_vencer' ? 'mes' : 'all');
  const [customDateRange, setCustomDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [pagamentoItem, setPagamentoItem] = useState<any>(null);
  const [visualizarItem, setVisualizarItem] = useState<any>(null);
  const [editarItem, setEditarItem] = useState<any>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [editScopeTarget, setEditScopeTarget] = useState<any>(null);
  const [pendingEditData, setPendingEditData] = useState<any>(null);

  const filtered = useMemo(() => {
    let items = despesas;

    if (search) {
      const s = search.toLowerCase();
      items = items.filter(d =>
        (d.nome || '').toLowerCase().includes(s) ||
        (d.favorecido || '').toLowerCase().includes(s) ||
        (d.observacoes || '').toLowerCase().includes(s)
      );
    }

    if (statusFilter !== 'all') {
      items = items.filter(d => getStatus(d) === statusFilter);
    }

    if (categoriaFilter !== 'all') {
      items = items.filter(d => d.tipo === categoriaFilter);
    }

    if (periodoFilter === 'custom') {
      if (customDateRange.from) {
        const fromStr = format(customDateRange.from, 'yyyy-MM-dd');
        items = items.filter(d => d.data_vencimento >= fromStr);
      }
      if (customDateRange.to) {
        const toStr = format(customDateRange.to, 'yyyy-MM-dd');
        items = items.filter(d => d.data_vencimento <= toStr);
      }
    } else if (periodoFilter.startsWith('mes:')) {
      const prefix = periodoFilter.replace('mes:', '');
      items = items.filter(d => d.data_vencimento?.startsWith(prefix));
    } else if (periodoFilter !== 'all') {
      const ws = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const we = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      items = items.filter(d => {
        if (periodoFilter === 'hoje') return d.data_vencimento === todayStr;
        if (periodoFilter === 'semana') return d.data_vencimento >= ws && d.data_vencimento <= we;
        if (periodoFilter === 'mes') return d.data_vencimento >= todayStr.slice(0, 8) + '01' && d.data_vencimento <= endMonth;
        return true;
      });
    }

    return items.sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento));
  }, [despesas, search, statusFilter, categoriaFilter, periodoFilter, customDateRange, todayStr, endMonth]);
  const selectedItems = useMemo(() => {
    return filtered.filter(d => selected.has(d.id) && !(Number(d.valor_pago || 0) >= Number(d.valor) && Number(d.valor) > 0));
  }, [filtered, selected]);

  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtDate = (d: string) => format(new Date(d + 'T12:00:00'), 'dd/MM/yyyy');

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map(d => d.id)));
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoriaFilter('all');
    setPeriodoFilter('all');
    setCustomDateRange({});
  };

  const handleExport = () => {
    const csv = [
      ['Vencimento', 'Descrição', 'Favorecido', 'Categoria', 'Valor', 'Pago', 'Saldo', 'Status'].join(';'),
      ...filtered.map(d => [
        fmtDate(d.data_vencimento),
        d.nome,
        d.favorecido || '',
        d.tipo,
        Number(d.valor).toFixed(2),
        Number(d.valor_pago || 0).toFixed(2),
        (Number(d.valor) - Number(d.valor_pago || 0)).toFixed(2),
        getStatus(d),
      ].join(';')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `despesas_${todayStr}.csv`;
    a.click();
  };

  const handleBulkMarcar = () => {
    const hoje = format(new Date(), 'yyyy-MM-dd');
    selectedItems.forEach(d => {
      onUpdate({ id: d.id, valor_pago: Number(d.valor), pago: true, data_pagamento: hoje });
    });
    setSelected(new Set());
  };

  const handleBulkConfirm = (data: { forma_pagamento: string; observacoes?: string }) => {
    const hoje = format(new Date(), 'yyyy-MM-dd');
    selectedItems.forEach(d => {
      const saldo = Number(d.valor) - Number(d.valor_pago || 0);
      onRegistrarPagamento({ id: d.id, valor: saldo, forma_pagamento: data.forma_pagamento, observacoes: data.observacoes });
    });
    setSelected(new Set());
    setBulkOpen(false);
  };

  const fmtCurrencyCard = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const summaryCards = useMemo(() => {
    const vencidos = filtered.filter(d => getStatus(d) === 'atrasado');
    const hoje = filtered.filter(d => d.data_vencimento === todayStr && getStatus(d) !== 'pago');
    const aVencer = filtered.filter(d => getStatus(d) === 'em_aberto' && d.data_vencimento > todayStr);
    const pagos = filtered.filter(d => getStatus(d) === 'pago');
    return [
      { label: 'Vencidos', value: vencidos.reduce((s, d) => s + Number(d.valor) - Number(d.valor_pago || 0), 0), count: vencidos.length, icon: AlertTriangle, color: 'text-red-500' },
      { label: 'Vencem Hoje', value: hoje.reduce((s, d) => s + Number(d.valor) - Number(d.valor_pago || 0), 0), count: hoje.length, icon: Clock, color: 'text-amber-500' },
      { label: 'A Vencer', value: aVencer.reduce((s, d) => s + Number(d.valor) - Number(d.valor_pago || 0), 0), count: aVencer.length, icon: CalendarCheck, color: 'text-blue-500' },
      { label: 'Pagos', value: pagos.reduce((s, d) => s + Number(d.valor_pago || 0), 0), count: pagos.length, icon: DollarSign, color: 'text-emerald-500' },
      { label: 'Total', value: filtered.reduce((s, d) => s + Number(d.valor), 0), count: filtered.length, icon: TrendingUp, color: 'text-primary' },
    ];
  }, [filtered, todayStr]);

  const handleDeleteWithOptions = (item: any) => {
    setDeleteTarget(item);
  };

  const confirmDelete = (deleteMode: 'single' | 'future') => {
    if (!deleteTarget || !onDelete) return;
    if (deleteMode === 'single') {
      onDelete(deleteTarget.id);
    } else {
      // Delete this and future: find all with same name and vencimento >= this one
      const futureDespesas = despesas.filter(d =>
        d.nome === deleteTarget.nome &&
        d.escola_id === deleteTarget.escola_id &&
        d.tipo === deleteTarget.tipo &&
        d.data_vencimento >= deleteTarget.data_vencimento
      );
      futureDespesas.forEach(d => onDelete(d.id));
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {summaryCards.map(card => (
          <Card key={card.label}>
            <CardContent className="p-3 flex items-center gap-2">
              <card.icon className={`h-4 w-4 ${card.color} shrink-0`} />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground truncate">{card.label}</p>
                <p className="text-sm font-bold">{fmtCurrencyCard(card.value)}</p>
                <p className="text-xs text-muted-foreground">{card.count} itens</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <FinanceiroFilters
          search={search} onSearchChange={setSearch}
          statusFilter={statusFilter} onStatusChange={setStatusFilter}
          categoriaFilter={categoriaFilter} onCategoriaChange={setCategoriaFilter}
          categorias={categorias}
          periodoFilter={periodoFilter} onPeriodoChange={setPeriodoFilter}
          onClear={clearFilters}
          customDateRange={customDateRange}
          onCustomDateRangeChange={setCustomDateRange}
        />
        <Button variant="outline" size="sm" onClick={handleExport} className="gap-1">
          <Download className="h-3 w-3" /> Exportar
        </Button>
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
          <span className="text-sm font-medium">{selected.size} {selected.size === 1 ? 'item selecionado' : 'itens selecionados'}</span>
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" onClick={handleBulkMarcar} className="gap-1" disabled={selectedItems.length === 0}>
              <CheckCheck className="h-3.5 w-3.5" /> Marcar como pago
            </Button>
            <Button size="sm" onClick={() => setBulkOpen(true)} className="gap-1" disabled={selectedItems.length === 0}>
              <Wallet className="h-3.5 w-3.5" /> Informar pagamento em massa
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={selected.size === filtered.length && filtered.length > 0} onCheckedChange={toggleAll} />
              </TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead>Pagamento</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Favorecido</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">A Pagar</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                  Nenhuma despesa encontrada
                </TableCell>
              </TableRow>
            ) : (
              filtered.map(d => {
                const status = getStatus(d);
                const saldo = Number(d.valor) - Number(d.valor_pago || 0);
                return (
                  <TableRow key={d.id}>
                    <TableCell>
                      <Checkbox
                        checked={selected.has(d.id)}
                        onCheckedChange={v => {
                          const s = new Set(selected);
                          v ? s.add(d.id) : s.delete(d.id);
                          setSelected(s);
                        }}
                      />
                    </TableCell>
                    <TableCell className="text-sm">{fmtDate(d.data_vencimento)}</TableCell>
                    <TableCell className="text-sm">{d.data_pagamento ? fmtDate(d.data_pagamento) : '—'}</TableCell>
                    <TableCell className="text-sm font-medium">
                      {d.nome}
                      {d.total_parcelas && d.total_parcelas > 1 && (
                        <span className="text-xs text-muted-foreground ml-1">({d.parcela_atual || '?'}/{d.total_parcelas})</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{d.favorecido || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">{d.tipo}</Badge>
                    </TableCell>
                    <TableCell className="text-right text-sm font-medium">{fmtCurrency(Number(d.valor))}</TableCell>
                    <TableCell className="text-right text-sm font-bold">{fmtCurrency(saldo)}</TableCell>
                    <TableCell>
                      <StatusBadgeDropdown item={d} tipo="despesa" onStatusChange={(id, updates) => onUpdate({ id, ...updates })} />
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {status !== 'pago' && (
                            <DropdownMenuItem onClick={() => setPagamentoItem(d)}>
                              <CreditCard className="h-4 w-4 mr-2" /> Informar pagamento
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={() => setVisualizarItem(d)}>
                            <Eye className="h-4 w-4 mr-2" /> Visualizar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditarItem(d)}>
                            <Edit className="h-4 w-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          {onDelete && (
                            <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteWithOptions(d)}>
                              <Trash2 className="h-4 w-4 mr-2" /> Excluir
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <InformarPagamentoDialog
        open={!!pagamentoItem}
        onOpenChange={v => !v && setPagamentoItem(null)}
        lancamento={pagamentoItem}
        tipo="despesa"
        onConfirm={data => {
          onRegistrarPagamento({ id: pagamentoItem.id, ...data });
          setPagamentoItem(null);
        }}
        isPending={isPending}
      />

      <VisualizarLancamentoDialog
        open={!!visualizarItem}
        onOpenChange={v => !v && setVisualizarItem(null)}
        lancamento={visualizarItem}
        tipo="despesa"
      />

      <EditarLancamentoDialog
        open={!!editarItem}
        onOpenChange={v => !v && setEditarItem(null)}
        lancamento={editarItem}
        tipo="despesa"
        onSave={data => {
          if (editarItem?.total_parcelas > 1) {
            setPendingEditData(data);
            setEditScopeTarget(editarItem);
            setEditarItem(null);
          } else {
            onUpdate(data);
            setEditarItem(null);
          }
        }}
        isPending={isPending}
      />

      {/* Edit scope dialog: this or future */}
      <AlertDialog open={!!editScopeTarget} onOpenChange={o => { if (!o) { setEditScopeTarget(null); setPendingEditData(null); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Editar parcela(s)</AlertDialogTitle>
            <AlertDialogDescription>
              Esta despesa faz parte de um parcelamento. Deseja editar apenas esta parcela ou esta e as próximas?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (pendingEditData) onUpdate(pendingEditData);
              setEditScopeTarget(null);
              setPendingEditData(null);
            }}>
              Apenas esta
            </AlertDialogAction>
            <AlertDialogAction className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => {
              if (pendingEditData && editScopeTarget) {
                const futureDespesas = despesas.filter(d =>
                  d.nome === editScopeTarget.nome &&
                  d.escola_id === editScopeTarget.escola_id &&
                  d.tipo === editScopeTarget.tipo &&
                  d.data_vencimento >= editScopeTarget.data_vencimento
                );
                const { id, ...updates } = pendingEditData;
                futureDespesas.forEach(d => onUpdate({ id: d.id, ...updates }));
              }
              setEditScopeTarget(null);
              setPendingEditData(null);
            }}>
              Esta e as próximas
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BulkPaymentDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        tipo="despesa"
        items={selectedItems}
        onConfirm={handleBulkConfirm}
        isPending={isPending}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={o => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir despesa</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.total_parcelas > 1
                ? 'Esta despesa faz parte de um parcelamento. Deseja excluir apenas esta parcela ou esta e as próximas?'
                : 'Tem certeza que deseja excluir esta despesa?'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmDelete('single')}>
              {deleteTarget?.total_parcelas > 1 ? 'Apenas esta' : 'Excluir'}
            </AlertDialogAction>
            {deleteTarget?.total_parcelas > 1 && (
              <AlertDialogAction onClick={() => confirmDelete('future')} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Esta e as próximas
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
