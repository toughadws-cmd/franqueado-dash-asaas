import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface Chamado {
  id: string;
  escola_id: string;
  titulo: string;
  descricao: string;
  solicitante_id: string;
  responsavel_id: string;
  status: 'aberto' | 'concluido';
  concluido_em: string | null;
  concluido_por: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChamadoComentario {
  id: string;
  chamado_id: string;
  autor_id: string;
  tipo: 'comentario' | 'troca_responsavel' | 'conclusao';
  texto: string | null;
  responsavel_anterior: string | null;
  responsavel_novo: string | null;
  created_at: string;
}

export function useChamados() {
  const { escolaIds, isAdmin } = useAuth();

  return useQuery({
    queryKey: ['chamados', escolaIds, isAdmin],
    queryFn: async (): Promise<Chamado[]> => {
      let q = supabase.from('chamados').select('*').order('created_at', { ascending: false });
      if (!isAdmin && escolaIds.length > 0) q = q.in('escola_id', escolaIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as Chamado[];
    },
    enabled: isAdmin || escolaIds.length > 0,
  });
}

export function useChamadoComentarios(chamadoId: string | null) {
  return useQuery({
    queryKey: ['chamado-comentarios', chamadoId],
    queryFn: async (): Promise<ChamadoComentario[]> => {
      if (!chamadoId) return [];
      const { data, error } = await supabase
        .from('chamado_comentarios')
        .select('*')
        .eq('chamado_id', chamadoId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data || []) as ChamadoComentario[];
    },
    enabled: !!chamadoId,
  });
}

export function useCreateChamado() {
  const { user, escolaIds } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      titulo: string;
      descricao: string;
      responsavel_id: string;
      escola_id?: string;
    }) => {
      if (!user) throw new Error('Não autenticado');
      const escola_id = input.escola_id || escolaIds[0];
      if (!escola_id) throw new Error('Selecione uma unidade');
      const { data, error } = await supabase
        .from('chamados')
        .insert({
          titulo: input.titulo.trim(),
          descricao: input.descricao.trim(),
          responsavel_id: input.responsavel_id,
          solicitante_id: user.id,
          escola_id,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success('Chamado registrado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['chamados'] });
      queryClient.invalidateQueries({ queryKey: ['chamados-pendentes-count'] });
    },
    onError: (err: any) => {
      toast.error('Erro ao criar chamado: ' + (err.message || ''));
    },
  });
}

export function useAddChamadoComentario() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { chamado_id: string; texto: string }) => {
      if (!user) throw new Error('Não autenticado');
      const { error } = await supabase.from('chamado_comentarios').insert({
        chamado_id: input.chamado_id,
        autor_id: user.id,
        tipo: 'comentario',
        texto: input.texto.trim(),
      });
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['chamado-comentarios', vars.chamado_id] });
    },
    onError: (err: any) => toast.error('Erro ao comentar: ' + (err.message || '')),
  });
}

export function useTrocarResponsavelChamado() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      chamado_id: string;
      responsavel_anterior: string;
      responsavel_novo: string;
    }) => {
      if (!user) throw new Error('Não autenticado');
      const { error: e1 } = await supabase
        .from('chamados')
        .update({ responsavel_id: input.responsavel_novo })
        .eq('id', input.chamado_id);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('chamado_comentarios').insert({
        chamado_id: input.chamado_id,
        autor_id: user.id,
        tipo: 'troca_responsavel',
        responsavel_anterior: input.responsavel_anterior,
        responsavel_novo: input.responsavel_novo,
      });
      if (e2) throw e2;
    },
    onSuccess: (_d, vars) => {
      toast.success('Responsável atualizado');
      queryClient.invalidateQueries({ queryKey: ['chamados'] });
      queryClient.invalidateQueries({ queryKey: ['chamado-comentarios', vars.chamado_id] });
      queryClient.invalidateQueries({ queryKey: ['chamados-pendentes-count'] });
    },
    onError: (err: any) => toast.error('Erro: ' + (err.message || '')),
  });
}

export function useConcluirChamado() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { chamado_id: string; comentario?: string }) => {
      if (!user) throw new Error('Não autenticado');
      const { error: e1 } = await supabase
        .from('chamados')
        .update({
          status: 'concluido',
          concluido_em: new Date().toISOString(),
          concluido_por: user.id,
        })
        .eq('id', input.chamado_id);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('chamado_comentarios').insert({
        chamado_id: input.chamado_id,
        autor_id: user.id,
        tipo: 'conclusao',
        texto: input.comentario?.trim() || null,
      });
      if (e2) throw e2;
    },
    onSuccess: (_d, vars) => {
      toast.success('Chamado concluído');
      queryClient.invalidateQueries({ queryKey: ['chamados'] });
      queryClient.invalidateQueries({ queryKey: ['chamado-comentarios', vars.chamado_id] });
      queryClient.invalidateQueries({ queryKey: ['chamados-pendentes-count'] });
    },
    onError: (err: any) => toast.error('Erro: ' + (err.message || '')),
  });
}
