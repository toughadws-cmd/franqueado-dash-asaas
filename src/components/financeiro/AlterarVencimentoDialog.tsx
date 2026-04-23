import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CalendarClock, Search, ArrowRight, AlertTriangle, FastForward } from 'lucide-react';
import { format, isPast, isToday, isThisWeek, isThisMonth, addMonths, differenceInDays, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Receita {
  id: string;
  aluno_id?: string;
  tipo: string;
  valor: number;
  valor_pago?: number;
  data_vencimento: string;
  status?: string;
  pago?: boolean;
  parcela_atual?: number;
  total_parcelas?: number;
  escola_id?: string;
  mes_referencia?: number;
  ano_referencia?: number;
  [key: string]: any;
}

interface Aluno {
  id: string;
  nome: string;
  status: string;
  [key: string]: any;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receitas: Receita[];
  alunos: Aluno[];
  onUpdate: (data: any) => void;
  isPending: boolean;
}

const FILTROS_VENCIMENTO = [
  { key: 'vencidas', label: 'Vencidas' },
  { key: 'hoje', label: 'Hoje' },
  { key: 'semana', label: 'Semana' },
  { key: 'mes', label: 'Mês' },
];

const FILTROS_TIPO = [
  { key: 'mensalidade', label: 'Mensalidade' },
  { key: 'material', label: 'Material' },
  { key: 'taxa_matricula', label: 'Taxa' },
];

const TIPO_LABELS: Record<string, string> = {
  mensalidade: 'Mensalidade',
  material: 'Material',
  taxa_matricula: 'Taxa Matrícula',
  renegociacao: 'Renegociação',
  cantina: 'Cantina',
  multa_rescisao: 'Multa Rescisão',
  reposicao: 'Reposição',
};

export function AlterarVencimentoDialog({ open, onOpenChange, receitas, alunos, onUpdate, isPending }: Props) {
  const [search, setSearch] = useState('');
  const [filtroVencimento, setFiltroVencimento] = useState<string | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [step, setStep] = useState<'select' | 'edit'>('select');
  const [novaData, setNovaData] = useState('');
  const [reorganizar, setReorganizar] = useState(true);

  const alunoMap = useMemo(() => {
    if (!open) return {};
    const map: Record<string, string> = {};
    alunos.forEach(a => { map[a.id] = a.nome; });
    return map;
  }, [alunos, open]);

  const pendentes = useMemo(() => {
    if (!open) return [];
    return receitas.filter(r => !r.pago && r.status !== 'pago' && r.status !== 'cancelado');
  }, [receitas, open]);

  const filtered = useMemo(() => {
    return pendentes.filter(r => {
      if (search) {
        const nome = r.aluno_id ? (alunoMap[r.aluno_id] || '') : '';
        if (!nome.toLowerCase().includes(search.toLowerCase())) return false;
      }
      if (filtroTipo && r.tipo !== filtroTipo) return false;
      if (filtroVencimento) {
        const d = new Date(r.data_vencimento + 'T12:00:00');
        if (filtroVencimento === 'vencidas' && !isPast(d)) return false;
        if (filtroVencimento === 'hoje' && !isToday(d)) return false;
        if (filtroVencimento === 'semana' && !isThisWeek(d, { weekStartsOn: 1 })) return false;
        if (filtroVencimento === 'mes' && !isThisMonth(d)) return false;
      }
      return true;
    });
  }, [pendentes, search, filtroTipo, filtroVencimento, alunoMap]);

  const grouped = useMemo(() => {
    const groups: Record<string, { nome: string; receitas: Receita[] }> = {};
    filtered.forEach(r => {
      const key = r.aluno_id || '_sem_aluno';
      if (!groups[key]) {
        groups[key] = { nome: r.aluno_id ? (alunoMap[r.aluno_id] || 'Sem nome') : 'Sem aluno', receitas: [] };
      }
      groups[key].receitas.push(r);
    });
    Object.values(groups).forEach(g => g.receitas.sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento)));
    return groups;
  }, [filtered, alunoMap]);

  const selectedReceita = selectedId ? pendentes.find(r => r.id === selectedId) : null;

  const handleSelectAndEdit = (id: string) => {
    setSelectedId(id);
    const rec = pendentes.find(r => r.id === id);
    if (rec) setNovaData(rec.data_vencimento);
    setReorganizar(true);
    setStep('edit');
  };

  const handleAdiar = () => {
    if (!selectedReceita) return;
    const atual = new Date(selectedReceita.data_vencimento + 'T12:00:00');
    const proxMes = addMonths(atual, 1);
    setNovaData(format(proxMes, 'yyyy-MM-dd'));
    setReorganizar(true);
  };

  const handleConfirm = () => {
    if (!selectedReceita || !novaData) return;

    const dataAntiga = new Date(selectedReceita.data_vencimento + 'T12:00:00');
    const dataNova = new Date(novaData + 'T12:00:00');
    const diffDias = differenceInDays(dataNova, dataAntiga);

    const novoMes = dataNova.getMonth() + 1;
    const novoAno = dataNova.getFullYear();
    onUpdate({
      id: selectedReceita.id,
      data_vencimento: novaData,
      mes_referencia: novoMes,
      ano_referencia: novoAno,
    });

    if (reorganizar && diffDias !== 0 && selectedReceita.aluno_id) {
      const futuras = pendentes.filter(r =>
        r.aluno_id === selectedReceita.aluno_id &&
        r.tipo === selectedReceita.tipo &&
        r.id !== selectedReceita.id &&
        r.data_vencimento > selectedReceita.data_vencimento
      );
      futuras.forEach(f => {
        const fData = addDays(new Date(f.data_vencimento + 'T12:00:00'), diffDias);
        onUpdate({
          id: f.id,
          data_vencimento: format(fData, 'yyyy-MM-dd'),
          mes_referencia: fData.getMonth() + 1,
          ano_referencia: fData.getFullYear(),
        });
      });
    }

    handleClose();
  };

  const handleClose = () => {
    setSearch('');
    setFiltroVencimento(null);
    setFiltroTipo(null);
    setSelectedId(null);
    setStep('select');
    setNovaData('');
    setReorganizar(true);
    onOpenChange(false);
  };

  const futurasCount = useMemo(() => {
    if (!selectedReceita || !selectedReceita.aluno_id) return 0;
    return pendentes.filter(r =>
      r.aluno_id === selectedReceita.aluno_id &&
      r.tipo === selectedReceita.tipo &&
      r.id !== selectedReceita.id &&
      r.data_vencimento > selectedReceita.data_vencimento
    ).length;
  }, [selectedReceita, pendentes]);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-yellow-500" />
            Alterar Vencimento
          </DialogTitle>
        </DialogHeader>

        {step === 'select' && (
          <div className="flex flex-col gap-3 flex-1 min-h-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar aluno..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FILTROS_VENCIMENTO.map(f => (
                <Badge
                  key={f.key}
                  variant={filtroVencimento === f.key ? 'default' : 'outline'}
                  className="cursor-pointer text-xs"
                  onClick={() => setFiltroVencimento(v => v === f.key ? null : f.key)}
                >
                  {f.label}
                </Badge>
              ))}
              <span className="w-px h-5 bg-border" />
              {FILTROS_TIPO.map(f => (
                <Badge
                  key={f.key}
                  variant={filtroTipo === f.key ? 'default' : 'outline'}
                  className="cursor-pointer text-xs"
                  onClick={() => setFiltroTipo(v => v === f.key ? null : f.key)}
                >
                  {f.label}
                </Badge>
              ))}
            </div>

            <ScrollArea className="flex-1 min-h-0 max-h-[45vh] border rounded-md p-2">
              {Object.keys(grouped).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Nenhuma receita pendente encontrada</p>
              ) : (
                Object.entries(grouped).map(([key, group]) => (
                  <div key={key} className="mb-3">
                    <p className="text-sm font-semibold mb-1">{group.nome}</p>
                    {group.receitas.map(r => {
                      const venc = new Date(r.data_vencimento + 'T12:00:00');
                      const vencida = isPast(venc) && !isToday(venc);
                      return (
                        <label
                          key={r.id}
                          className={`flex items-center gap-2 py-1.5 px-2 rounded cursor-pointer hover:bg-muted/50 text-sm ${selectedId === r.id ? 'bg-muted' : ''}`}
                          onClick={() => handleSelectAndEdit(r.id)}
                        >
                          <input
                            type="radio"
                            name="receita-venc"
                            checked={selectedId === r.id}
                            onChange={() => handleSelectAndEdit(r.id)}
                            className="accent-yellow-500"
                          />
                          <span className="flex-1">
                            {TIPO_LABELS[r.tipo] || r.tipo}
                            {r.parcela_atual && r.total_parcelas ? ` ${r.parcela_atual}/${r.total_parcelas}` : ''}
                          </span>
                          <span className="text-muted-foreground">
                            {format(venc, 'dd/MM/yy')}
                          </span>
                          <span className="font-medium">
                            R$ {Number(r.valor).toFixed(2)}
                          </span>
                          {vencida && <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
                        </label>
                      );
                    })}
                  </div>
                ))
              )}
            </ScrollArea>
          </div>
        )}

        {step === 'edit' && selectedReceita && (
          <div className="space-y-4">
            <Button variant="ghost" size="sm" onClick={() => setStep('select')}>
              ← Voltar
            </Button>

            <div className="bg-muted/50 rounded-md p-3 space-y-1 text-sm">
              <p><strong>Aluno:</strong> {selectedReceita.aluno_id ? alunoMap[selectedReceita.aluno_id] || '—' : 'Sem aluno'}</p>
              <p><strong>Tipo:</strong> {TIPO_LABELS[selectedReceita.tipo] || selectedReceita.tipo}
                {selectedReceita.parcela_atual && selectedReceita.total_parcelas ? ` (${selectedReceita.parcela_atual}/${selectedReceita.total_parcelas})` : ''}
              </p>
              <p><strong>Vencimento atual:</strong> {format(new Date(selectedReceita.data_vencimento + 'T12:00:00'), 'dd/MM/yyyy')}</p>
              <p><strong>Valor:</strong> R$ {Number(selectedReceita.valor).toFixed(2)}</p>
            </div>

            <div>
              <Label>Nova data de vencimento</Label>
              <Input
                type="date"
                value={novaData}
                onChange={e => setNovaData(e.target.value)}
              />
            </div>

            <Button
              variant="outline"
              className="w-full border-yellow-400 text-yellow-700 hover:bg-yellow-50"
              onClick={handleAdiar}
            >
              <FastForward className="h-4 w-4 mr-1" />
              Adiar +1 mês
            </Button>

            <div className="flex items-center gap-3">
              <Switch checked={reorganizar} onCheckedChange={setReorganizar} />
              <div>
                <Label>Reorganizar parcelas futuras</Label>
                {futurasCount > 0 && (
                  <p className="text-xs text-muted-foreground">{futurasCount} parcela(s) futura(s) será(ão) deslocada(s)</p>
                )}
              </div>
            </div>

            {novaData && novaData !== selectedReceita.data_vencimento && (
              <div className="bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 rounded-md p-3 text-sm flex items-start gap-2">
                <ArrowRight className="h-4 w-4 text-yellow-600 mt-0.5 shrink-0" />
                <span>
                  {format(new Date(selectedReceita.data_vencimento + 'T12:00:00'), 'dd/MM/yyyy')}
                  {' → '}
                  {format(new Date(novaData + 'T12:00:00'), 'dd/MM/yyyy')}
                  {reorganizar && futurasCount > 0 && ` (+${futurasCount} parcelas)`}
                </span>
              </div>
            )}

            <Button
              className="w-full bg-yellow-500 hover:bg-yellow-600 text-white"
              onClick={handleConfirm}
              disabled={isPending || !novaData || novaData === selectedReceita.data_vencimento}
            >
              Confirmar Alteração
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
