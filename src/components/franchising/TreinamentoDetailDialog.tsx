import { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Check, X, Users } from 'lucide-react';
import type { Treinamento, TreinamentoPresenca, TreinamentoConfirmacao } from '@/hooks/useTreinamentos';

const SETOR_LABELS: Record<string, string> = {
  comercial: 'Comercial',
  pedagogico: 'Pedagógico',
  administrativo: 'Administrativo',
  gestao: 'Gestão',
  marketing: 'Marketing',
};

const SETOR_ROLES: Record<string, string[]> = {
  comercial: ['consultor'],
  pedagogico: ['professor', 'coordenador_pedagogico'],
  gestao: ['adm'],
  administrativo: ['adm', 'franqueado'],
  marketing: ['franqueado', 'consultor', 'adm', 'professor', 'coordenador_pedagogico'],
};

interface Colaborador {
  user_id: string;
  nome: string;
  escola_id: string;
  escola_nome: string;
}

interface TreinamentoDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treinamento: Treinamento | null;
  presencas: TreinamentoPresenca[];
  confirmacoes: TreinamentoConfirmacao[];
  onSavePresencas: (treinamentoId: string, userEscolas: { user_id: string; escola_id: string }[]) => Promise<boolean>;
  isAdmin: boolean;
}

export function TreinamentoDetailDialog({
  open, onOpenChange, treinamento, presencas, confirmacoes, onSavePresencas, isAdmin,
}: TreinamentoDetailDialogProps) {
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [loadingColab, setLoadingColab] = useState(false);

  useEffect(() => {
    if (!open || !treinamento) return;
    setLoadingColab(true);
    const roles = SETOR_ROLES[treinamento.setor] || [];

    (async () => {
      // Get users with matching roles
      const { data: roleUsers } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .in('role', roles as any) as any;

      if (!roleUsers || roleUsers.length === 0) {
        setColaboradores([]);
        setLoadingColab(false);
        return;
      }

      const userIds = [...new Set(roleUsers.map((r: any) => r.user_id))] as string[];

      // Get profiles
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, nome')
        .in('user_id', userIds as any)
        .eq('ativo', true);

      // Get escola associations
      const { data: userEscolas } = await supabase
        .from('usuario_escolas')
        .select('user_id, escola_id')
        .in('user_id', userIds as any);

      // Get escola names
      const { data: escolas } = await supabase
        .from('escolas')
        .select('id, nome')
        .eq('ativa', true);

      const escolaMap = new Map((escolas || []).map(e => [e.id, e.nome]));
      const profileMap = new Map((profiles || []).map(p => [p.user_id, p.nome]));

      const result: Colaborador[] = [];
      (userEscolas || []).forEach(ue => {
        const nome = profileMap.get(ue.user_id);
        const escolaNome = escolaMap.get(ue.escola_id);
        if (nome && escolaNome) {
          result.push({
            user_id: ue.user_id,
            nome,
            escola_id: ue.escola_id,
            escola_nome: escolaNome,
          });
        }
      });

      result.sort((a, b) => a.escola_nome.localeCompare(b.escola_nome) || a.nome.localeCompare(b.nome));
      setColaboradores(result);

      // Pre-select existing presencas
      const existingIds = new Set(presencas.filter(p => p.treinamento_id === treinamento.id).map(p => p.user_id));
      setSelectedIds(existingIds);
      setLoadingColab(false);
    })();
  }, [open, treinamento, presencas]);

  const confirmacaoMap = useMemo(() => {
    const map = new Map<string, boolean>();
    confirmacoes.forEach(c => map.set(c.user_id, c.confirmado));
    return map;
  }, [confirmacoes]);

  const toggleUser = (userId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleSave = async () => {
    if (!treinamento) return;
    setSaving(true);
    const userEscolas = colaboradores
      .filter(c => selectedIds.has(c.user_id))
      .map(c => ({ user_id: c.user_id, escola_id: c.escola_id }));
    await onSavePresencas(treinamento.id, userEscolas);
    setSaving(false);
  };

  if (!treinamento) return null;

  // Group by escola
  const byEscola = colaboradores.reduce<Record<string, Colaborador[]>>((acc, c) => {
    if (!acc[c.escola_nome]) acc[c.escola_nome] = [];
    acc[c.escola_nome].push(c);
    return acc;
  }, {});

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {treinamento.titulo}
            <Badge variant="secondary" className="text-xs">{SETOR_LABELS[treinamento.setor] || treinamento.setor}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="text-sm text-muted-foreground mb-2">
          {format(new Date(treinamento.data_treinamento + 'T00:00:00'), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })} às {treinamento.horario.slice(0, 5)}
          {treinamento.descricao && <p className="mt-1">{treinamento.descricao}</p>}
        </div>

        <Tabs defaultValue={isAdmin ? 'presenca' : 'confirmacoes'}>
          <TabsList className="w-full">
            <TabsTrigger value="confirmacoes" className="flex-1">Confirmações</TabsTrigger>
            {isAdmin && <TabsTrigger value="presenca" className="flex-1">Lançar Presença</TabsTrigger>}
          </TabsList>

          <TabsContent value="confirmacoes">
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-2">
                {colaboradores.length === 0 && !loadingColab && (
                  <p className="text-sm text-muted-foreground text-center py-4">Nenhum colaborador encontrado para este setor</p>
                )}
                {Object.entries(byEscola).map(([escolaNome, colabs]) => (
                  <div key={escolaNome}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{escolaNome}</p>
                    {colabs.map(c => {
                      const conf = confirmacaoMap.get(c.user_id);
                      return (
                        <div key={c.user_id} className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 mb-1">
                          <span className="text-sm text-foreground">{c.nome}</span>
                          {conf === undefined ? (
                            <Badge variant="outline" className="text-[10px]">Pendente</Badge>
                          ) : conf ? (
                            <Badge className="bg-green-500/15 text-green-600 text-[10px] gap-1"><Check className="h-3 w-3" />Confirmado</Badge>
                          ) : (
                            <Badge className="bg-red-500/15 text-red-600 text-[10px] gap-1"><X className="h-3 w-3" />Recusou</Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {isAdmin && (
            <TabsContent value="presenca">
              <ScrollArea className="h-[350px] pr-4">
                {loadingColab ? (
                  <div className="flex justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(byEscola).map(([escolaNome, colabs]) => (
                      <div key={escolaNome}>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{escolaNome}</p>
                        {colabs.map(c => (
                          <label key={c.user_id} className="flex items-center gap-3 rounded-md bg-muted/50 px-3 py-2 mb-1 cursor-pointer hover:bg-muted transition-colors">
                            <Checkbox
                              checked={selectedIds.has(c.user_id)}
                              onCheckedChange={() => toggleUser(c.user_id)}
                            />
                            <span className="text-sm text-foreground flex-1">{c.nome}</span>
                          </label>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
              <div className="flex items-center justify-between mt-3 pt-3 border-t">
                <span className="text-xs text-muted-foreground">
                  <Users className="h-3 w-3 inline mr-1" />{selectedIds.size} selecionado(s)
                </span>
                <Button onClick={handleSave} disabled={saving} size="sm">
                  {saving ? 'Salvando...' : 'Salvar Presenças'}
                </Button>
              </div>
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
