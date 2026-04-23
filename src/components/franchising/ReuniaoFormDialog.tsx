import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Reuniao } from '@/hooks/useReunioesFranqueados';

interface Franqueado {
  user_id: string;
  nome: string;
}

interface ReuniaoFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { franqueado_user_id: string; data_reuniao: string; horario: string; assunto: string }) => void;
  franqueados: Franqueado[];
  editData?: Reuniao | null;
}

export function ReuniaoFormDialog({ open, onOpenChange, onSubmit, franqueados, editData }: ReuniaoFormDialogProps) {
  const [franqueadoId, setFranqueadoId] = useState('');
  const [dataReuniao, setDataReuniao] = useState('');
  const [horario, setHorario] = useState('');
  const [assunto, setAssunto] = useState('');

  useEffect(() => {
    if (editData) {
      setFranqueadoId(editData.franqueado_user_id);
      setDataReuniao(editData.data_reuniao);
      setHorario(editData.horario);
      setAssunto(editData.assunto);
    } else {
      setFranqueadoId('');
      setDataReuniao('');
      setHorario('');
      setAssunto('');
    }
  }, [editData, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!franqueadoId || !dataReuniao || !horario || !assunto) return;
    onSubmit({ franqueado_user_id: franqueadoId, data_reuniao: dataReuniao, horario, assunto });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editData ? 'Editar Reunião' : 'Agendar Reunião'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Franqueado</Label>
            <Select value={franqueadoId} onValueChange={setFranqueadoId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o franqueado" />
              </SelectTrigger>
              <SelectContent>
                {franqueados.map(f => (
                  <SelectItem key={f.user_id} value={f.user_id}>{f.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Data</Label>
              <Input type="date" value={dataReuniao} onChange={e => setDataReuniao(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Horário</Label>
              <Input type="time" value={horario} onChange={e => setHorario(e.target.value)} required />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Assunto</Label>
            <Textarea value={assunto} onChange={e => setAssunto(e.target.value)} placeholder="Tema da reunião..." required />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!franqueadoId || !dataReuniao || !horario || !assunto}>
              {editData ? 'Salvar' : 'Agendar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
