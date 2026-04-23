import { useEffect, useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Loader2, Send, UserCog, CheckCircle2, MessageSquare, Repeat, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  useChamadoComentarios,
  useAddChamadoComentario,
  useTrocarResponsavelChamado,
  useConcluirChamado,
  type Chamado,
} from '@/hooks/useChamados';
import { useColaboradoresEscola } from '@/hooks/useColaboradoresEscola';
import { useQueryClient } from '@tanstack/react-query';

interface ChamadoDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chamado: Chamado | null;
  getUsuarioNome: (id: string) => string;
}

export function ChamadoDetailDialog({ open, onOpenChange, chamado, getUsuarioNome }: ChamadoDetailDialogProps) {
  const { user, isAdmin, isFranqueado } = useAuth();
  const queryClient = useQueryClient();
  const { data: comentarios = [], isLoading } = useChamadoComentarios(chamado?.id || null);
  const { data: colaboradores = [] } = useColaboradoresEscola();
  const addComentario = useAddChamadoComentario();
  const trocarResp = useTrocarResponsavelChamado();
  const concluir = useConcluirChamado();

  const [novoComentario, setNovoComentario] = useState('');
  const [novoResponsavel, setNovoResponsavel] = useState('');
  const [showTroca, setShowTroca] = useState(false);
  const [comentarioConclusao, setComentarioConclusao] = useState('');
  const [showConcluir, setShowConcluir] = useState(false);

  // Realtime: subscribe to comments for the open chamado
  useEffect(() => {
    if (!chamado?.id) return;
    const channel = supabase
      .channel(`chamado-${chamado.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chamado_comentarios', filter: `chamado_id=eq.${chamado.id}` },
        () => queryClient.invalidateQueries({ queryKey: ['chamado-comentarios', chamado.id] }),
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chamados', filter: `id=eq.${chamado.id}` },
        () => queryClient.invalidateQueries({ queryKey: ['chamados'] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [chamado?.id, queryClient]);

  useEffect(() => {
    if (!open) {
      setNovoComentario('');
      setNovoResponsavel('');
      setShowTroca(false);
      setComentarioConclusao('');
      setShowConcluir(false);
    }
  }, [open]);

  const isOpen = chamado?.status === 'aberto';
  const canModify = useMemo(() => {
    if (!user || !chamado) return false;
    return (
      isAdmin ||
      isFranqueado ||
      chamado.solicitante_id === user.id ||
      chamado.responsavel_id === user.id
    );
  }, [user, chamado, isAdmin, isFranqueado]);

  const canConclude = useMemo(() => {
    if (!user || !chamado || !isOpen) return false;
    return isAdmin || isFranqueado || chamado.responsavel_id === user.id;
  }, [user, chamado, isAdmin, isFranqueado, isOpen]);

  if (!chamado) return null;

  const handleComentar = async () => {
    if (!novoComentario.trim()) return;
    await addComentario.mutateAsync({ chamado_id: chamado.id, texto: novoComentario });
    setNovoComentario('');
  };

  const handleTrocar = async () => {
    if (!novoResponsavel || novoResponsavel === chamado.responsavel_id) {
      setShowTroca(false);
      return;
    }
    await trocarResp.mutateAsync({
      chamado_id: chamado.id,
      responsavel_anterior: chamado.responsavel_id,
      responsavel_novo: novoResponsavel,
    });
    setShowTroca(false);
    setNovoResponsavel('');
  };

  const handleConcluir = async () => {
    await concluir.mutateAsync({ chamado_id: chamado.id, comentario: comentarioConclusao });
    setShowConcluir(false);
    setComentarioConclusao('');
    onOpenChange(false);
  };

  const initials = (name: string) => name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

  const renderFeedItem = (c: typeof comentarios[number]) => {
    const autor = getUsuarioNome(c.autor_id);
    const when = format(new Date(c.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

    if (c.tipo === 'troca_responsavel') {
      return (
        <div key={c.id} className="flex items-center gap-2 text-xs text-muted-foreground py-1">
          <Repeat className="h-3.5 w-3.5" />
          <span>
            <strong className="text-foreground">{autor}</strong> alterou responsável de{' '}
            <strong className="text-foreground">{getUsuarioNome(c.responsavel_anterior || '')}</strong> para{' '}
            <strong className="text-foreground">{getUsuarioNome(c.responsavel_novo || '')}</strong>
          </span>
          <span className="ml-auto">{when}</span>
        </div>
      );
    }
    if (c.tipo === 'conclusao') {
      return (
        <div key={c.id} className="space-y-1 py-1">
          <div className="flex items-center gap-2 text-xs text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>
              <strong>{autor}</strong> concluiu o chamado
            </span>
            <span className="ml-auto text-muted-foreground">{when}</span>
          </div>
          {c.texto && (
            <p className="text-sm text-foreground/80 pl-5 border-l-2 border-green-500/30">{c.texto}</p>
          )}
        </div>
      );
    }
    // comentario
    return (
      <div key={c.id} className="flex gap-3 py-2">
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials(autor)}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-foreground">{autor}</span>
            <span className="text-muted-foreground">{when}</span>
          </div>
          <p className="text-sm text-foreground/90 whitespace-pre-wrap mt-0.5">{c.texto}</p>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-lg">{chamado.titulo}</DialogTitle>
              <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground mt-2">
                <span>
                  Solicitante: <strong className="text-foreground">{getUsuarioNome(chamado.solicitante_id)}</strong>
                </span>
                <span>
                  Responsável: <strong className="text-foreground">{getUsuarioNome(chamado.responsavel_id)}</strong>
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {format(new Date(chamado.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                </span>
              </div>
            </div>
            <Badge
              className={
                isOpen
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                  : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
              }
            >
              {isOpen ? 'Aberto' : 'Concluído'}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-sm text-foreground whitespace-pre-wrap">{chamado.descricao}</p>
          </div>

          <Separator />

          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-2">
              <MessageSquare className="h-4 w-4" /> Interações
            </h3>
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : comentarios.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">Nenhuma interação ainda</p>
            ) : (
              <div className="space-y-1 divide-y divide-border/50">
                {comentarios.map(renderFeedItem)}
              </div>
            )}
          </div>

          {isOpen && canModify && (
            <>
              <Separator />
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Adicionar comentário</label>
                <Textarea
                  value={novoComentario}
                  onChange={(e) => setNovoComentario(e.target.value)}
                  placeholder="Escreva seu comentário..."
                  rows={3}
                />
                <div className="flex justify-end">
                  <Button size="sm" onClick={handleComentar} disabled={!novoComentario.trim() || addComentario.isPending}>
                    {addComentario.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    Comentar
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="flex items-center gap-2 flex-wrap">
                {!showTroca ? (
                  <Button variant="outline" size="sm" onClick={() => setShowTroca(true)}>
                    <UserCog className="h-4 w-4 mr-2" /> Trocar Responsável
                  </Button>
                ) : (
                  <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                    <Select value={novoResponsavel} onValueChange={setNovoResponsavel}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Novo responsável" />
                      </SelectTrigger>
                      <SelectContent>
                        {colaboradores
                          .filter((c) => c.user_id !== chamado.responsavel_id)
                          .map((c) => (
                            <SelectItem key={c.user_id} value={c.user_id}>
                              {c.nome}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <Button size="sm" onClick={handleTrocar} disabled={!novoResponsavel || trocarResp.isPending}>
                      {trocarResp.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                      Confirmar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setShowTroca(false)}>
                      Cancelar
                    </Button>
                  </div>
                )}

                {canConclude && !showConcluir && (
                  <Button
                    size="sm"
                    className="ml-auto bg-green-600 hover:bg-green-700 text-white"
                    onClick={() => setShowConcluir(true)}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" /> Concluir Chamado
                  </Button>
                )}
              </div>

              {showConcluir && (
                <div className="space-y-2 rounded-lg border border-green-500/30 bg-green-50/30 dark:bg-green-900/10 p-3">
                  <label className="text-sm font-medium text-foreground">Comentário de conclusão (opcional)</label>
                  <Textarea
                    value={comentarioConclusao}
                    onChange={(e) => setComentarioConclusao(e.target.value)}
                    placeholder="Descreva como foi resolvido..."
                    rows={3}
                  />
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setShowConcluir(false)}>
                      Cancelar
                    </Button>
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white"
                      onClick={handleConcluir}
                      disabled={concluir.isPending}
                    >
                      {concluir.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                      Confirmar Conclusão
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          {!isOpen && chamado.concluido_em && (
            <div className="rounded-lg bg-green-50/50 dark:bg-green-900/10 border border-green-200/30 p-3 text-sm">
              <p className="font-medium text-green-800 dark:text-green-400">
                Concluído por {getUsuarioNome(chamado.concluido_por || '')}
              </p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(chamado.concluido_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
