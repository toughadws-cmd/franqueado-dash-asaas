import { useState, useMemo } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { FinanceiroFilters } from './FinanceiroFilters';
import { InformarPagamentoDialog } from './InformarPagamentoDialog';
import { EnviarCobrancaDialog } from './EnviarCobrancaDialog';
import { VisualizarLancamentoDialog } from './VisualizarLancamentoDialog';
import { EditarLancamentoDialog } from './EditarLancamentoDialog';
import { StatusBadgeDropdown } from './StatusBadgeDropdown';
import { BulkPaymentDialog } from './BulkPaymentDialog';
import { NovaParcelaDialog } from './NovaParcelaDialog';
import { MoreHorizontal, Plus, Download, CreditCard, Send, Eye, Edit, CheckCheck, Wallet, Trash2, AlertTriangle, CalendarCheck, Clock, DollarSign, TrendingUp, Receipt, CalendarClock, FileText, ExternalLink } from 'lucide-react';
import { GerarBoletoAsaasDialog } from './GerarBoletoAsaasDialog';
import { useAsaasCobrancasByReceitas } from '@/hooks/useAsaasBoleto';
import { format, startOfWeek, endOfWeek, endOfMonth, addDays } from 'date-fns';
import { generateComprovantePagamento } from '@/lib/receitaPdfExport';
import { toast } from 'sonner';
import { useEscolas } from '@/hooks/useEscolas';
import { useEscolaConfigJuros } from '@/hooks/useEscolaConfigJuros';
import { calcularJurosAtraso } from '@/lib/jurosCalc';

interface RecebimentosTabProps {
  receitas: any[];
  initialFilter?: string;
  onRegistrarRecebimento: (data: { id: string; valor: number; forma_pagamento: string; observacoes?: string; juros?: number }) => void;
  onUpdate: (data: any) => void;
  onDelete?: (id: string) => void;
  onCreateReceita?: (data: any) => void;
  isPending?: boolean;
  hideSensitiveValues?: boolean;
}

function getStatus(item: any) {
  const valorPago = Number(item.valor_pago || 0);
  const valor = Number(item.valor);
  if (item.pago || (valorPago >= valor && valor > 0)) return 'pago';
  if (item.data_vencimento < format(new Date(), 'yyyy-MM-dd')) return 'atrasado';
  return 'em_aberto';
}

const categorias = [
  { value: 'mensalidade', label: 'Mensalidade' },
  { value: 'material', label: 'Material Didático' },
  { value: 'taxa_matricula', label: 'Taxa de Matrícula' },
  { value: 'renegociacao', label: 'Renegociação' },
  { value: 'cantina', label: 'Cantina' },
  { value: 'multa_rescisao', label: 'Multa Rescisão' },
  { value: 'reposicao', label: 'Reposição' },
  { value: 'outro', label: 'Outro' },
];

export function RecebimentosTab({ receitas, initialFilter, onRegistrarRecebimento, onUpdate, onDelete, onCreateReceita, isPending, hideSensitiveValues }: RecebimentosTabProps) {
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const endMonth = format(endOfMonth(today), 'yyyy-MM-dd');
  const { escolas } = useEscolas();
  const { getConfig } = useEscolaConfigJuros();

  const calcAtraso = (r: any) => {
    const restante = Number(r.valor) - Number(r.valor_pago || 0);
    return calcularJurosAtraso(restante, r.data_vencimento, getConfig(r.escola_id));
  };

  const emitirRecibo = (r: any) => {
    const escolaNome = escolas?.find((e: any) => e.id === r.escola_id)?.nome || 'Escola';
    generateComprovantePagamento({
      alunoNome: r.alunos?.nome || 'Não informado',
      tipoReceita: r.tipo,
      valor: Number(r.valor),
      parcela: r.total_parcelas && r.total_parcelas > 1 ? `${r.parcela_atual || '?'}/${r.total_parcelas}` : '-',
      dataVencimento: fmtDate(r.data_vencimento),
      dataPagamento: r.data_pagamento ? fmtDate(r.data_pagamento) : fmtDate(todayStr),
      escolaNome,
      observacoes: r.observacoes,
      livroNome: r.tipo === 'material' ? (r.ped_livros?.nome || 'Livro não vinculado') : undefined,
    });
  };

  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtDate = (d: string) => format(new Date(d + 'T12:00:00'), 'dd/MM/yyyy');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialFilter === 'vencidas' ? 'atrasado' : 'all');
  const [categoriaFilter, setCategoriaFilter] = useState('all');
  const [periodoFilter, setPeriodoFilter] = useState(initialFilter === 'a_vencer' ? 'mes' : 'all');
  const [customDateRange, setCustomDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [pagamentoItem, setPagamentoItem] = useState<any>(null);
  const [cobrancaItem, setCobrancaItem] = useState<any>(null);
  const [visualizarItem, setVisualizarItem] = useState<any>(null);
  const [editarItem, setEditarItem] = useState<any>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [novaParcelaContext, setNovaParcelaContext] = useState<{ alunoId?: string; alunoNome?: string; escolaId: string } | null>(null);
  const [boletoAsaasItem, setBoletoAsaasItem] = useState<any>(null);

  const mensalidadeIds = useMemo(
    () => receitas.filter(r => r.tipo === 'mensalidade').map(r => r.id),
    [receitas],
  );
  const { data: asaasCobrancasMap } = useAsaasCobrancasByReceitas(mensalidadeIds);

  const filtered = useMemo(() => {
    let items = receitas;

    if (search) {
      const s = search.toLowerCase();
      items = items.filter(r =>
        (r.alunos?.nome || '').toLowerCase().includes(s) ||
        (r.nome_tipo_custom || r.tipo || '').toLowerCase().includes(s) ||
        (r.observacoes || '').toLowerCase().includes(s)
      );
    }

    if (statusFilter !== 'all') {
      items = items.filter(r => getStatus(r) === statusFilter);
    }

    if (categoriaFilter !== 'all') {
      items = items.filter(r => r.tipo === categoriaFilter);
    }

    if (periodoFilter === 'custom') {
      if (customDateRange.from) {
        const fromStr = format(customDateRange.from, 'yyyy-MM-dd');
        items = items.filter(r => r.data_vencimento >= fromStr);
      }
      if (customDateRange.to) {
        const toStr = format(customDateRange.to, 'yyyy-MM-dd');
        items = items.filter(r => r.data_vencimento <= toStr);
      }
    } else if (periodoFilter.startsWith('mes:')) {
      const prefix = periodoFilter.replace('mes:', '');
      items = items.filter(r => r.data_vencimento?.startsWith(prefix));
    } else if (periodoFilter !== 'all') {
      const ws = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const we = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      items = items.filter(r => {
        if (periodoFilter === 'hoje') return r.data_vencimento === todayStr;
        if (periodoFilter === 'semana') return r.data_vencimento >= ws && r.data_vencimento <= we;
        if (periodoFilter === 'mes') return r.data_vencimento >= todayStr.slice(0, 8) + '01' && r.data_vencimento <= endMonth;
        return true;
      });
    }

    return items.sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento));
  }, [receitas, search, statusFilter, categoriaFilter, periodoFilter, customDateRange, todayStr, endMonth]);
  const selectedItems = useMemo(() => {
    return filtered.filter(r => selected.has(r.id) && !(Number(r.valor_pago || 0) >= Number(r.valor) && Number(r.valor) > 0));
  }, [filtered, selected]);


  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map(r => r.id)));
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
      ['Vencimento', 'Aluno', 'Categoria', 'Valor', 'Pago', 'Saldo', 'Status'].join(';'),
      ...filtered.map(r => [
        fmtDate(r.data_vencimento),
        r.alunos?.nome || '',
        r.tipo === 'material' ? `${r.nome_tipo_custom || r.tipo} — ${r.ped_livros?.nome || 'Livro não vinculado'}` : (r.nome_tipo_custom || r.tipo),
        Number(r.valor).toFixed(2),
        Number(r.valor_pago || 0).toFixed(2),
        (Number(r.valor) - Number(r.valor_pago || 0)).toFixed(2),
        getStatus(r),
      ].join(';')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recebimentos_${todayStr}.csv`;
    a.click();
  };

  const handleBulkMarcar = () => {
    const hoje = format(new Date(), 'yyyy-MM-dd');
    selectedItems.forEach(r => {
      onUpdate({ id: r.id, valor_pago: Number(r.valor), pago: true, data_pagamento: hoje });
    });
    setSelected(new Set());
  };

  const handleBulkConfirm = (data: { forma_pagamento: string; observacoes?: string }) => {
    const hoje = format(new Date(), 'yyyy-MM-dd');
    selectedItems.forEach(r => {
      const saldo = Number(r.valor) - Number(r.valor_pago || 0);
      onRegistrarRecebimento({ id: r.id, valor: saldo, forma_pagamento: data.forma_pagamento, observacoes: data.observacoes });
    });
    setSelected(new Set());
    setBulkOpen(false);
  };

  const fmtCurrencyCard = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const summaryCards = useMemo(() => {
    const vencidos = filtered.filter(r => getStatus(r) === 'atrasado');
    const hoje = filtered.filter(r => r.data_vencimento === todayStr && getStatus(r) !== 'pago');
    const aVencer = filtered.filter(r => getStatus(r) === 'em_aberto' && r.data_vencimento > todayStr);
    const limit3days = format(addDays(new Date(), 3), 'yyyy-MM-dd');
    const aVencer3Dias = filtered.filter(r => getStatus(r) === 'em_aberto' && r.data_vencimento > todayStr && r.data_vencimento <= limit3days);
    const recebidos = filtered.filter(r => getStatus(r) === 'pago');

    const vencidosOriginal = vencidos.reduce((s, r) => s + Number(r.valor) - Number(r.valor_pago || 0), 0);
    const vencidosAtualizado = vencidos.reduce((s, r) => s + calcAtraso(r).valorAtualizado, 0);

    const allCards = [
      { label: 'Vencidos', value: vencidosOriginal, valueAtualizado: vencidosAtualizado > vencidosOriginal ? vencidosAtualizado : undefined, count: vencidos.length, icon: AlertTriangle, color: 'text-red-500', key: 'vencidos' },
      { label: 'Vencem Hoje', value: hoje.reduce((s, r) => s + Number(r.valor) - Number(r.valor_pago || 0), 0), count: hoje.length, icon: Clock, color: 'text-amber-500', key: 'hoje' },
      { label: 'A Vencer (3 dias)', value: aVencer3Dias.reduce((s, r) => s + Number(r.valor) - Number(r.valor_pago || 0), 0), count: aVencer3Dias.length, icon: CalendarClock, color: 'text-orange-500', key: 'a_vencer_3' },
      { label: 'A Vencer', value: aVencer.reduce((s, r) => s + Number(r.valor) - Number(r.valor_pago || 0), 0), count: aVencer.length, icon: CalendarCheck, color: 'text-blue-500', key: 'a_vencer' },
      { label: 'Recebidos', value: recebidos.reduce((s, r) => s + Number(r.valor_pago || 0), 0), count: recebidos.length, icon: DollarSign, color: 'text-emerald-500', key: 'recebidos' },
      { label: 'Total', value: filtered.reduce((s, r) => s + Number(r.valor), 0), count: filtered.length, icon: TrendingUp, color: 'text-primary', key: 'total' },
    ] as Array<{ label: string; value: number; valueAtualizado?: number; count: number; icon: any; color: string; key: string }>;

    if (hideSensitiveValues) {
      return allCards.filter(c => ['vencidos', 'hoje', 'a_vencer_3'].includes(c.key));
    }
    return allCards;
  }, [filtered, todayStr, hideSensitiveValues]);

  return (
    <div className="space-y-4">
      <div className={`grid grid-cols-2 ${hideSensitiveValues ? 'md:grid-cols-3' : 'md:grid-cols-6'} gap-3`}>
        {summaryCards.map(card => (
          <Card key={card.key}>
            <CardContent className="p-3 flex items-center gap-2">
              <card.icon className={`h-4 w-4 ${card.color} shrink-0`} />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground truncate">{card.label}</p>
                {hideSensitiveValues ? (
                  <p className="text-sm font-bold">{card.count} itens</p>
                ) : (
                  <>
                    <p className="text-sm font-bold">{fmtCurrencyCard(card.value)}</p>
                    {card.valueAtualizado !== undefined && (
                      <p className="text-[10px] text-primary font-medium">Atualizado: {fmtCurrencyCard(card.valueAtualizado)}</p>
                    )}
                    <p className="text-xs text-muted-foreground">{card.count} itens</p>
                  </>
                )}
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
              <CheckCheck className="h-3.5 w-3.5" /> Marcar como recebido
            </Button>
            <Button size="sm" onClick={() => setBulkOpen(true)} className="gap-1" disabled={selectedItems.length === 0}>
              <Wallet className="h-3.5 w-3.5" /> Informar recebimento em massa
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
              <TableHead>Recebimento</TableHead>
              <TableHead>Resumo</TableHead>
              <TableHead>Aluno</TableHead>
              <TableHead>Categoria</TableHead>
              {!hideSensitiveValues && <TableHead className="text-right">Total</TableHead>}
              {!hideSensitiveValues && <TableHead className="text-right">A Receber</TableHead>}
              <TableHead>Status</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={hideSensitiveValues ? 8 : 10} className="text-center text-muted-foreground py-8">
                  Nenhum recebimento encontrado
                </TableCell>
              </TableRow>
            ) : (
              filtered.map(r => {
                const status = getStatus(r);
                const saldo = Number(r.valor) - Number(r.valor_pago || 0);
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Checkbox
                        checked={selected.has(r.id)}
                        onCheckedChange={v => {
                          const s = new Set(selected);
                          v ? s.add(r.id) : s.delete(r.id);
                          setSelected(s);
                        }}
                      />
                    </TableCell>
                    <TableCell className="text-sm">{fmtDate(r.data_vencimento)}</TableCell>
                    <TableCell className="text-sm">{r.data_pagamento ? fmtDate(r.data_pagamento) : '—'}</TableCell>
                    <TableCell className="text-sm font-medium capitalize">
                      {r.nome_tipo_custom || r.tipo}
                      {r.total_parcelas && r.total_parcelas > 1 && (
                        <span className="text-xs text-muted-foreground ml-1">({r.parcela_atual || '?'}/{r.total_parcelas})</span>
                      )}
                      {r.tipo === 'material' && (
                        <div className="text-xs text-muted-foreground font-normal normal-case mt-0.5">
                          {r.ped_livros?.nome || 'Livro não vinculado'}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{r.alunos?.nome || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">{r.tipo}</Badge>
                    </TableCell>
                    {!hideSensitiveValues && <TableCell className="text-right text-sm font-medium">{fmtCurrency(Number(r.valor))}</TableCell>}
                    {!hideSensitiveValues && (
                      <TableCell className="text-right text-sm font-bold">
                        {fmtCurrency(saldo)}
                        {(() => {
                          const c = calcAtraso(r);
                          if (status === 'atrasado' && (c.multa + c.juros) > 0) {
                            return (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div className="text-[10px] text-primary font-medium cursor-help">
                                      +{fmtCurrency(c.multa + c.juros)} → {fmtCurrency(c.valorAtualizado)}
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p className="text-xs">
                                      {c.diasAtraso} dias de atraso<br />
                                      Multa: {fmtCurrency(c.multa)}<br />
                                      Juros: {fmtCurrency(c.juros)}
                                    </p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            );
                          }
                          return null;
                        })()}
                      </TableCell>
                    )}
                    <TableCell>
                      <StatusBadgeDropdown item={r} tipo="receita" onStatusChange={(id, updates) => onUpdate({ id, ...updates })} />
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
                            <DropdownMenuItem onClick={() => setPagamentoItem(r)}>
                              <CreditCard className="h-4 w-4 mr-2" /> Informar recebimento
                            </DropdownMenuItem>
                          )}
                          {status !== 'pago' && (
                            <DropdownMenuItem onClick={() => setCobrancaItem(r)}>
                              <Send className="h-4 w-4 mr-2" /> Enviar cobrança
                            </DropdownMenuItem>
                          )}
                          {r.tipo === 'mensalidade' && status !== 'pago' && (() => {
                            const cob = asaasCobrancasMap?.[r.id];
                            if (cob?.invoice_url) {
                              return (
                                <DropdownMenuItem onClick={() => window.open(cob.invoice_url!, '_blank')}>
                                  <ExternalLink className="h-4 w-4 mr-2" /> Ver boleto Asaas
                                </DropdownMenuItem>
                              );
                            }
                            return (
                              <DropdownMenuItem onClick={() => setBoletoAsaasItem(r)}>
                                <FileText className="h-4 w-4 mr-2" /> Gerar boleto Asaas
                              </DropdownMenuItem>
                            );
                          })()}
                          <DropdownMenuItem onClick={() => setVisualizarItem(r)}>
                            <Eye className="h-4 w-4 mr-2" /> Visualizar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditarItem(r)}>
                            <Edit className="h-4 w-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          {onCreateReceita && (
                            <DropdownMenuItem onClick={() => setNovaParcelaContext({ alunoId: r.aluno_id, alunoNome: r.alunos?.nome, escolaId: r.escola_id })}>
                              <Plus className="h-4 w-4 mr-2" /> Adicionar Parcela
                            </DropdownMenuItem>
                          )}
                          {status === 'pago' && (
                            <DropdownMenuItem onClick={() => emitirRecibo(r)}>
                              <Receipt className="h-4 w-4 mr-2" /> Emitir Recibo
                            </DropdownMenuItem>
                          )}
                          {onDelete && (
                            <DropdownMenuItem className="text-destructive" onClick={() => { if (confirm('Tem certeza que deseja excluir este lançamento?')) onDelete(r.id); }}>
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
        tipo="receita"
        onConfirm={data => {
          const item = pagamentoItem;
          onRegistrarRecebimento({ id: item.id, ...data });
          // Check if payment will fully settle the balance
          const saldoAntes = Number(item.valor) - Number(item.valor_pago || 0);
          if (data.valor >= saldoAntes) {
            toast.success('Pagamento quitado!', {
              action: { label: 'Emitir Recibo', onClick: () => emitirRecibo({ ...item, data_pagamento: data.data_pagamento || format(new Date(), 'yyyy-MM-dd') }) },
            });
          }
          setPagamentoItem(null);
        }}
        isPending={isPending}
      />

      <EnviarCobrancaDialog
        open={!!cobrancaItem}
        onOpenChange={v => !v && setCobrancaItem(null)}
        receita={cobrancaItem}
      />

      <VisualizarLancamentoDialog
        open={!!visualizarItem}
        onOpenChange={v => !v && setVisualizarItem(null)}
        lancamento={visualizarItem}
        tipo="receita"
      />

      <EditarLancamentoDialog
        open={!!editarItem}
        onOpenChange={v => !v && setEditarItem(null)}
        lancamento={editarItem}
        tipo="receita"
        onSave={data => {
          onUpdate(data);
          setEditarItem(null);
        }}
        isPending={isPending}
      />

      <BulkPaymentDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        tipo="receita"
        items={selectedItems}
        onConfirm={handleBulkConfirm}
        isPending={isPending}
      />

      <GerarBoletoAsaasDialog
        open={!!boletoAsaasItem}
        onOpenChange={v => !v && setBoletoAsaasItem(null)}
        receita={boletoAsaasItem}
      />

      {onCreateReceita && (
        <NovaParcelaDialog
          open={!!novaParcelaContext}
          onOpenChange={v => !v && setNovaParcelaContext(null)}
          alunoId={novaParcelaContext?.alunoId}
          alunoNome={novaParcelaContext?.alunoNome}
          escolaId={novaParcelaContext?.escolaId || ''}
          onCreateParcelas={parcelas => {
            parcelas.forEach(p => onCreateReceita(p));
          }}
          isPending={isPending}
        />
      )}
    </div>
  );
}
