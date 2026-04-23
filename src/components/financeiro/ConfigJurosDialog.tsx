import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEscolaConfigJuros } from '@/hooks/useEscolaConfigJuros';
import { calcularJurosAtraso } from '@/lib/jurosCalc';
import { Percent } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  escolas: { id: string; nome: string }[];
  defaultEscolaId?: string;
}

export function ConfigJurosDialog({ open, onOpenChange, escolas, defaultEscolaId }: Props) {
  const { getConfig, upsertConfig } = useEscolaConfigJuros();
  const [escolaId, setEscolaId] = useState(defaultEscolaId || escolas[0]?.id || '');
  const [ativo, setAtivo] = useState(false);
  const [diasCarencia, setDiasCarencia] = useState('0');
  const [multa, setMulta] = useState('0');
  const [jurosMensal, setJurosMensal] = useState('0');

  useEffect(() => {
    if (!open) return;
    const eid = defaultEscolaId || escolaId || escolas[0]?.id || '';
    setEscolaId(eid);
  }, [open, defaultEscolaId]);

  useEffect(() => {
    if (!escolaId) return;
    const cfg = getConfig(escolaId);
    setAtivo(!!cfg?.ativo);
    setDiasCarencia(String(cfg?.dias_carencia ?? 0));
    setMulta(String(cfg?.multa_percent ?? 0));
    setJurosMensal(String(cfg?.juros_mensal_percent ?? 0));
  }, [escolaId, open]);

  const preview = useMemo(() => {
    const venc = new Date();
    venc.setDate(venc.getDate() - 10);
    const dataVenc = venc.toISOString().split('T')[0];
    return calcularJurosAtraso(100, dataVenc, {
      ativo: true,
      multa_percent: Number(multa) || 0,
      juros_mensal_percent: Number(jurosMensal) || 0,
      dias_carencia: Number(diasCarencia) || 0,
    });
  }, [multa, jurosMensal, diasCarencia]);

  const handleSave = () => {
    if (!escolaId) return;
    upsertConfig.mutate(
      {
        escola_id: escolaId,
        ativo,
        multa_percent: Number(multa) || 0,
        juros_mensal_percent: Number(jurosMensal) || 0,
        dias_carencia: Number(diasCarencia) || 0,
      },
      {
        onSuccess: () => onOpenChange(false),
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-primary" />
            Juros por Atraso
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {escolas.length > 1 && (
            <div className="space-y-2">
              <Label>Escola</Label>
              <Select value={escolaId} onValueChange={setEscolaId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {escolas.map(e => (
                    <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Cobrar juros automaticamente em parcelas vencidas</p>
              <p className="text-xs text-muted-foreground">Se desativado, nada é calculado.</p>
            </div>
            <Switch checked={ativo} onCheckedChange={setAtivo} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label>Carência (dias)</Label>
              <Input type="number" min="0" value={diasCarencia} onChange={e => setDiasCarencia(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Multa (%)</Label>
              <Input type="number" step="0.01" min="0" value={multa} onChange={e => setMulta(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Juros ao mês (%)</Label>
              <Input type="number" step="0.01" min="0" value={jurosMensal} onChange={e => setJurosMensal(e.target.value)} />
            </div>
          </div>

          <div className="rounded-lg bg-primary/5 border border-primary/20 p-3 text-sm">
            <p className="text-xs text-muted-foreground mb-1">📊 Pré-visualização</p>
            <p>
              Parcela de <strong>R$ 100,00</strong> vencida há <strong>{preview.diasAtraso} dias</strong> →{' '}
              multa <strong>R$ {preview.multa.toFixed(2)}</strong> + juros{' '}
              <strong>R$ {preview.juros.toFixed(2)}</strong> ={' '}
              <strong className="text-primary">R$ {preview.valorAtualizado.toFixed(2)}</strong>
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={upsertConfig.isPending || !escolaId}>
            {upsertConfig.isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
