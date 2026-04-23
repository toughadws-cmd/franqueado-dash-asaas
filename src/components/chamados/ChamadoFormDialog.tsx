import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { useColaboradoresEscola } from '@/hooks/useColaboradoresEscola';
import { useCreateChamado } from '@/hooks/useChamados';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';

interface ChamadoFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChamadoFormDialog({ open, onOpenChange }: ChamadoFormDialogProps) {
  const { user, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const { data: colaboradores = [], isLoading: loadingColabs } = useColaboradoresEscola();
  const createChamado = useCreateChamado();

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [responsavelId, setResponsavelId] = useState('');
  const [escolaId, setEscolaId] = useState(escolaIds[0] || '');

  const minhasEscolas = escolas.filter((e) => escolaIds.includes(e.id));
  const showEscolaSelect = minhasEscolas.length > 1;

  const reset = () => {
    setTitulo('');
    setDescricao('');
    setResponsavelId('');
    setEscolaId(escolaIds[0] || '');
  };

  const handleClose = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleSubmit = async () => {
    if (!titulo.trim() || !descricao.trim() || !responsavelId) return;
    await createChamado.mutateAsync({
      titulo,
      descricao,
      responsavel_id: responsavelId,
      escola_id: showEscolaSelect ? escolaId : escolaIds[0],
    });
    reset();
    onOpenChange(false);
  };

  // remove o próprio usuário da lista de responsáveis (você pode atribuir a si mesmo? sim — manter)
  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar Chamado / Solicitação</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {showEscolaSelect && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Unidade</label>
              <Select value={escolaId} onValueChange={setEscolaId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a unidade" />
                </SelectTrigger>
                <SelectContent>
                  {minhasEscolas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Responsável</label>
            <Select value={responsavelId} onValueChange={setResponsavelId} disabled={loadingColabs}>
              <SelectTrigger>
                <SelectValue placeholder={loadingColabs ? 'Carregando...' : 'Selecione o responsável'} />
              </SelectTrigger>
              <SelectContent>
                {colaboradores.map((c) => (
                  <SelectItem key={c.user_id} value={c.user_id}>
                    {c.nome}
                    {c.user_id === user?.id ? ' (você)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Título</label>
            <Input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value.slice(0, 200))}
              placeholder="Ex: Solicito reposição de aula para o aluno X"
              maxLength={200}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Descrição</label>
            <Textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value.slice(0, 2000))}
              placeholder="Descreva a solicitação com detalhes..."
              rows={5}
              maxLength={2000}
            />
            <p className="text-xs text-muted-foreground text-right">{descricao.length}/2000</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)} disabled={createChamado.isPending}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              createChamado.isPending ||
              !titulo.trim() ||
              !descricao.trim() ||
              !responsavelId ||
              (showEscolaSelect && !escolaId)
            }
          >
            {createChamado.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
