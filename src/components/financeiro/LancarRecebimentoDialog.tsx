import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { generateComprovantePagamento } from '@/lib/receitaPdfExport';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Search, ArrowLeft, ArrowRight, AlertTriangle, CheckCircle2, Banknote } from 'lucide-react';
import { format, isBefore, isToday, isThisWeek, isThisMonth, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useEscolaConfigJuros } from '@/hooks/useEscolaConfigJuros';
import { calcularJurosAtraso } from '@/lib/jurosCalc';

interface Receita {
  id: string;
  aluno_id?: string;
  tipo: string;
  valor: number;
  valor_pago: number;
  pago: boolean;
  cancelado?: boolean;
  data_vencimento: string;
  parcela_atual?: number;
  total_parcelas?: number;
  escola_id: string;
  alunos?: { nome: string; responsavel_nome?: string; responsavel_telefone?: string; telefone?: string } | null;
  ped_livros?: { nome: string } | null;
}

interface Aluno {
  id: string;
  nome: string;
  status: string;
  escola_id: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receitas: Receita[];
  alunos: Aluno[];
  onRegistrarRecebimento: (data: { id: string; valor: number; forma_pagamento: string; observacoes?: string; data_pagamento?: string; juros?: number }) => void;
  isPending: boolean;
  escolaNome: string;
}

type VencFilter = 'todas' | 'vencidas' | 'hoje' | 'semana' | 'mes';
type TipoFilter = 'todos' | 'mensalidade' | 'material' | 'taxa_matricula';

const FORMAS_PAGAMENTO = [
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'pix', label: 'PIX' },
  { value: 'cartao_credito', label: 'Cartão de Crédito' },
  { value: 'cartao_debito', label: 'Cartão de Débito' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'transferencia', label: 'Transferência' },
];

const TIPO_LABELS: Record<string, string> = {
  mensalidade: 'Mensalidade',
  material: 'Material',
  taxa_matricula: 'Taxa Matr.',
};

export function LancarRecebimentoDialog({ open, onOpenChange, receitas, alunos, onRegistrarRecebimento, isPending, escolaNome }: Props) {
  const [step, setStep] = useState<'select' | 'payment'>('select');
  const [search, setSearch] = useState('');
  const [vencFilter, setVencFilter] = useState<VencFilter>('mes');
  const [tipoFilter, setTipoFilter] = useState<TipoFilter>('todos');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [valoresPorId, setValoresPorId] = useState<Record<string, string>>({});

  const { getConfig } = useEscolaConfigJuros();

  // Payment step
  const [formaPagamento, setFormaPagamento] = useState('pix');
  const [dataPagamento, setDataPagamento] = useState(new Date().toISOString().split('T')[0]);
  const [observacoes, setObservacoes] = useState('');

  const reset = () => {
    setStep('select');
    setSearch('');
    setVencFilter('mes');
    setTipoFilter('todos');
    setSelectedIds(new Set());
    setValoresPorId({});
    setFormaPagamento('pix');
    setDataPagamento(new Date().toISOString().split('T')[0]);
    setObservacoes('');
  };

  const handleOpenChange = (o: boolean) => {
    if (!o) reset();
    onOpenChange(o);
  };

  // Pending receitas only
  const pendentes = useMemo(() => {
    if (!open) return [];
    return receitas.filter(r => !r.pago && !r.cancelado);
  }, [receitas, open]);

  // Cálculo de juros por receita
  const jurosPorId = useMemo(() => {
    const map = new Map<string, { multa: number; juros: number; valorAtualizado: number; diasAtraso: number }>();
    pendentes.forEach(r => {
      const cfg = getConfig(r.escola_id);
      const restante = Number(r.valor) - Number(r.valor_pago || 0);
      const calc = calcularJurosAtraso(restante, r.data_vencimento, cfg);
      map.set(r.id, calc);
    });
    return map;
  }, [pendentes, getConfig]);


  // Apply filters
  const filtered = useMemo(() => {
    return pendentes.filter(r => {
      // Search by student name
      if (search) {
        const nome = r.alunos?.nome?.toLowerCase() || '';
        if (!nome.includes(search.toLowerCase())) return false;
      }

      // Tipo filter
      if (tipoFilter !== 'todos' && r.tipo !== tipoFilter) return false;

      // Vencimento filter
      if (vencFilter !== 'todas') {
        const venc = new Date(r.data_vencimento + 'T12:00:00');
        const today = startOfDay(new Date());
        if (vencFilter === 'vencidas' && !isBefore(venc, today)) return false;
        if (vencFilter === 'hoje' && !isToday(venc)) return false;
        if (vencFilter === 'semana' && !isThisWeek(venc, { locale: ptBR })) return false;
        if (vencFilter === 'mes' && !isThisMonth(venc)) return false;
      }

      return true;
    });
  }, [pendentes, search, tipoFilter, vencFilter]);

  // Group by aluno
  const grouped = useMemo(() => {
    const map = new Map<string, { nome: string; receitas: Receita[] }>();
    for (const r of filtered) {
      const key = r.aluno_id || 'sem_aluno';
      const nome = r.alunos?.nome || 'Sem aluno vinculado';
      if (!map.has(key)) map.set(key, { nome, receitas: [] });
      map.get(key)!.receitas.push(r);
    }
    // Sort receitas dentro de cada aluno: vencimento mais recente -> mais antigo
    for (const group of map.values()) {
      group.receitas.sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento));
    }
    // Sort by name
    return Array.from(map.entries()).sort((a, b) => a[1].nome.localeCompare(b[1].nome));
  }, [filtered]);

  const restanteOf = (r: Receita) => Number(r.valor) - Number(r.valor_pago || 0);

  // Valor padrão a sugerir = restante + multa + juros (se config ativa)
  const valorSugeridoOf = (r: Receita): number => {
    const restante = restanteOf(r);
    const calc = jurosPorId.get(r.id);
    return calc ? calc.valorAtualizado : restante;
  };

  const acrescimoOf = (r: Receita): number => {
    const calc = jurosPorId.get(r.id);
    return calc ? calc.multa + calc.juros : 0;
  };

  const selectedReceitas = useMemo(() => pendentes.filter(r => selectedIds.has(r.id)), [pendentes, selectedIds]);

  const getValorEditado = (r: Receita): number => {
    const raw = valoresPorId[r.id];
    if (raw === undefined || raw === '') return valorSugeridoOf(r);
    const n = parseFloat(raw);
    return isNaN(n) ? valorSugeridoOf(r) : n;
  };

  const isValorInvalido = (r: Receita): boolean => {
    const raw = valoresPorId[r.id];
    if (raw === undefined || raw === '') return false;
    const n = parseFloat(raw);
    const max = valorSugeridoOf(r);
    return isNaN(n) || n <= 0 || n > max + 0.001;
  };

  const totalSelecionado = selectedReceitas.reduce((s, r) => s + getValorEditado(r), 0);
  const algumInvalido = selectedReceitas.some(isValorInvalido);

  const toggleId = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    setValoresPorId(prev => {
      const next = { ...prev };
      if (selectedIds.has(id)) {
        delete next[id];
      } else {
        const r = pendentes.find(p => p.id === id);
        if (r) next[id] = valorSugeridoOf(r).toFixed(2);
      }
      return next;
    });
  };

  const toggleAluno = (alunoReceitas: Receita[]) => {
    const ids = alunoReceitas.map(r => r.id);
    const allSelected = ids.every(id => selectedIds.has(id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => allSelected ? next.delete(id) : next.add(id));
      return next;
    });
    setValoresPorId(prev => {
      const next = { ...prev };
      alunoReceitas.forEach(r => {
        if (allSelected) {
          delete next[r.id];
        } else {
          next[r.id] = valorSugeridoOf(r).toFixed(2);
        }
      });
      return next;
    });
  };

  const handleConfirm = () => {
    selectedReceitas.forEach(r => {
      const valor = getValorEditado(r);
      const acrescimo = acrescimoOf(r);
      // Proporcionar acréscimo se o usuário pagou parcial
      const restante = restanteOf(r);
      const totalAtualizado = restante + acrescimo;
      const jurosAplicado = totalAtualizado > 0 && acrescimo > 0
        ? Math.round((acrescimo * (valor / totalAtualizado)) * 100) / 100
        : 0;
      onRegistrarRecebimento({
        id: r.id,
        valor,
        forma_pagamento: formaPagamento,
        observacoes: observacoes || undefined,
        data_pagamento: dataPagamento,
        juros: jurosAplicado > 0 ? jurosAplicado : undefined,
      });
      generateComprovantePagamento({
        alunoNome: r.alunos?.nome || 'Não informado',
        tipoReceita: r.tipo,
        valor,
        parcela: r.total_parcelas ? `${r.parcela_atual}/${r.total_parcelas}` : '-',
        dataVencimento: format(new Date(r.data_vencimento + 'T12:00:00'), 'dd/MM/yyyy'),
        dataPagamento: format(new Date(dataPagamento + 'T12:00:00'), 'dd/MM/yyyy'),
        escolaNome,
        observacoes: observacoes || undefined,
        acrescimoAtraso: jurosAplicado > 0 ? jurosAplicado : undefined,
        livroNome: r.tipo === 'material' ? (r.ped_livros?.nome || 'Livro não vinculado') : undefined,
      });
    });
    handleOpenChange(false);
  };

  const isVencida = (d: string) => isBefore(new Date(d + 'T12:00:00'), startOfDay(new Date()));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="h-5 w-5 text-green-600" />
            Lançar Recebimento
          </DialogTitle>
        </DialogHeader>

        {step === 'select' && (
          <div className="flex-1 overflow-hidden flex flex-col gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar aluno..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-2">
              <span className="text-xs text-muted-foreground self-center">Vencimento:</span>
              {([['todas', 'Todas'], ['vencidas', 'Vencidas'], ['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês']] as const).map(([key, label]) => (
                <Badge
                  key={key}
                  variant={vencFilter === key ? 'default' : 'outline'}
                  className={`cursor-pointer ${vencFilter === key ? '' : 'hover:bg-accent'} ${key === 'vencidas' && vencFilter === key ? 'bg-destructive text-destructive-foreground' : ''}`}
                  onClick={() => setVencFilter(key)}
                >
                  {label}
                </Badge>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="text-xs text-muted-foreground self-center">Tipo:</span>
              {([['todos', 'Todos'], ['mensalidade', 'Mensalidade'], ['material', 'Material'], ['taxa_matricula', 'Taxa Matr.']] as const).map(([key, label]) => (
                <Badge
                  key={key}
                  variant={tipoFilter === key ? 'default' : 'outline'}
                  className={`cursor-pointer ${tipoFilter === key ? '' : 'hover:bg-accent'}`}
                  onClick={() => setTipoFilter(key)}
                >
                  {label}
                </Badge>
              ))}
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
              {grouped.length === 0 && (
                <p className="text-muted-foreground text-sm text-center py-8">Nenhuma receita pendente encontrada.</p>
              )}
              {grouped.map(([alunoKey, { nome, receitas: aReceitas }]) => {
                const allSelected = aReceitas.every(r => selectedIds.has(r.id));
                return (
                  <div key={alunoKey} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={() => toggleAluno(aReceitas)}
                      />
                      <span className="font-medium text-sm">{nome}</span>
                      <Badge variant="secondary" className="text-xs">{aReceitas.length}</Badge>
                    </div>
                    <div className="ml-6 space-y-1">
                      {aReceitas.map(r => {
                        const restante = Number(r.valor) - Number(r.valor_pago || 0);
                        const acrescimo = acrescimoOf(r);
                        const valorMax = restante + acrescimo;
                        const vencida = isVencida(r.data_vencimento);
                        const selecionado = selectedIds.has(r.id);
                        const invalido = isValorInvalido(r);
                        return (
                          <div key={r.id} className="flex items-center gap-2 text-sm hover:bg-accent/50 rounded px-2 py-1">
                            <Checkbox
                              checked={selecionado}
                              onCheckedChange={() => toggleId(r.id)}
                            />
                            <div className="flex items-center gap-2 flex-1 cursor-pointer min-w-0" onClick={() => toggleId(r.id)}>
                              <span className="text-muted-foreground min-w-[80px]">
                                {TIPO_LABELS[r.tipo] || r.tipo}
                                {r.tipo === 'mensalidade' && r.parcela_atual ? ` ${r.parcela_atual}/${r.total_parcelas}` : ''}
                                {r.tipo === 'material' && (
                                  <span className="ml-1 text-foreground">— {r.ped_livros?.nome || 'Livro não vinculado'}</span>
                                )}
                              </span>
                              <span className="text-muted-foreground">—</span>
                              <span className={vencida ? 'text-destructive font-medium' : ''}>
                                {format(new Date(r.data_vencimento + 'T12:00:00'), 'dd/MM/yy')}
                              </span>
                              {vencida && <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
                              {acrescimo > 0 && (
                                <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-primary/40 text-primary">
                                  +R$ {acrescimo.toFixed(2)} juros
                                </Badge>
                              )}
                            </div>
                            {selecionado ? (
                              <div className="flex flex-col items-end">
                                <div className="flex items-center gap-1">
                                  <span className="text-xs text-muted-foreground">R$</span>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    max={valorMax}
                                    value={valoresPorId[r.id] ?? valorMax.toFixed(2)}
                                    onChange={(e) => setValoresPorId(prev => ({ ...prev, [r.id]: e.target.value }))}
                                    onClick={(e) => e.stopPropagation()}
                                    className={`h-7 w-24 text-right ${invalido ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                                    title={invalido ? 'Valor maior que o saldo pendente atualizado' : undefined}
                                  />
                                </div>
                                <span className={`text-[10px] ${invalido ? 'text-destructive' : 'text-muted-foreground'}`}>
                                  máx R$ {valorMax.toFixed(2)}
                                </span>
                              </div>
                            ) : (
                              <span className="font-medium">R$ {valorMax.toFixed(2)}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="border-t pt-3 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {selectedIds.size} {selectedIds.size === 1 ? 'item' : 'itens'} — <span className="font-semibold text-foreground">R$ {totalSelecionado.toFixed(2)}</span>
              </span>
              <Button
                disabled={selectedIds.size === 0 || algumInvalido}
                onClick={() => setStep('payment')}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                Continuar <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {step === 'payment' && (
          <div className="space-y-4">
            <Button variant="ghost" size="sm" onClick={() => setStep('select')}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
            </Button>

            <div className="bg-muted/50 rounded-lg p-4 space-y-1">
              <p className="text-sm font-medium">{selectedIds.size} {selectedIds.size === 1 ? 'recebimento' : 'recebimentos'}</p>
              <p className="text-2xl font-bold text-green-600">R$ {totalSelecionado.toFixed(2)}</p>
            </div>

            <div>
              <Label>Forma de Pagamento</Label>
              <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FORMAS_PAGAMENTO.map(f => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Data do Pagamento</Label>
              <Input type="date" value={dataPagamento} onChange={e => setDataPagamento(e.target.value)} />
            </div>

            <div>
              <Label>Observações (opcional)</Label>
              <Textarea value={observacoes} onChange={e => setObservacoes(e.target.value)} rows={2} />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('select')}>Voltar</Button>
              <Button
                onClick={handleConfirm}
                disabled={isPending}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <CheckCircle2 className="h-4 w-4 mr-1" />
                Confirmar Recebimento
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
