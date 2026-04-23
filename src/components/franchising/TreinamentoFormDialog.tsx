import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MultiSelect } from '@/components/ui/multi-select';
import { useEscolas } from '@/hooks/useEscolas';
import type { CreateTreinamentoData } from '@/hooks/useTreinamentos';

const SETORES = [
  { value: 'comercial', label: 'Comercial' },
  { value: 'pedagogico', label: 'Pedagógico' },
  { value: 'administrativo', label: 'Administrativo' },
  { value: 'gestao', label: 'Gestão' },
  { value: 'marketing', label: 'Marketing' },
];

interface TreinamentoFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateTreinamentoData) => Promise<boolean>;
}

export function TreinamentoFormDialog({ open, onOpenChange, onSubmit }: TreinamentoFormDialogProps) {
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [setor, setSetor] = useState('comercial');
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [duracao, setDuracao] = useState('60');
  const [tipo, setTipo] = useState('geral');
  const [escolaIds, setEscolaIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const { escolas } = useEscolas();

  const escolaOptions = (escolas || [])
    .filter((e: any) => e.ativa)
    .map((e: any) => ({ value: e.id, label: e.nome }));

  const handleSubmit = async () => {
    if (!titulo || !data || !horario) return;
    if (tipo === 'especifico' && escolaIds.length === 0) return;
    setSubmitting(true);
    const ok = await onSubmit({
      titulo,
      descricao: descricao || undefined,
      setor,
      data_treinamento: data,
      horario,
      duracao_minutos: parseInt(duracao) || 60,
      tipo,
      escola_ids: tipo === 'especifico' ? escolaIds : undefined,
    });
    setSubmitting(false);
    if (ok) {
      setTitulo('');
      setDescricao('');
      setSetor('comercial');
      setData('');
      setHorario('');
      setDuracao('60');
      setTipo('geral');
      setEscolaIds([]);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo Treinamento</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Título</Label>
            <Input value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Nome do treinamento" />
          </div>
          <div>
            <Label>Setor</Label>
            <Select value={setor} onValueChange={setSetor}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {SETORES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Tipo de Treinamento</Label>
            <Select value={tipo} onValueChange={(v) => { setTipo(v); if (v === 'geral') setEscolaIds([]); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="geral">Treinamento Geral</SelectItem>
                <SelectItem value="especifico">Específico para Unidades</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {tipo === 'especifico' && (
            <div>
              <Label>Unidades</Label>
              <MultiSelect
                options={escolaOptions}
                selected={escolaIds}
                onChange={setEscolaIds}
                placeholder="Selecione as unidades..."
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data</Label>
              <Input type="date" value={data} onChange={e => setData(e.target.value)} />
            </div>
            <div>
              <Label>Horário</Label>
              <Input type="time" value={horario} onChange={e => setHorario(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Duração (minutos)</Label>
            <Input type="number" value={duracao} onChange={e => setDuracao(e.target.value)} />
          </div>
          <div>
            <Label>Descrição (opcional)</Label>
            <Textarea value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Detalhes do treinamento..." rows={3} />
          </div>
          <Button onClick={handleSubmit} disabled={submitting || !titulo || !data || !horario || (tipo === 'especifico' && escolaIds.length === 0)} className="w-full">
            {submitting ? 'Criando...' : 'Criar Treinamento'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
