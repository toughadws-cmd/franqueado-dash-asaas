import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export interface Aluno {
  id: string;
  nome: string;
  data_nascimento: string | null;
  genero: 'M' | 'F' | 'Outro';
  escola_id: string;
  curso_id: string | null;
  status: 'ativo' | 'trancado' | 'cancelado' | 'finalizado';
  data_ingresso: string;
  data_trancamento: string | null;
  data_retorno_trancamento: string | null;
  data_cancelamento: string | null;
  data_renovacao: string | null;
  created_at: string;
  cpf: string | null;
  rg: string | null;
  responsavel_nome: string | null;
  responsavel_cpf: string | null;
  responsavel_telefone: string | null;
  disponibilidade_dias: string | null;
  aguardando_turma: boolean;
  matricula_origem: string | null;
  endereco: string | null;
  nacionalidade: string | null;
  telefone: string | null;
  profissao: string | null;
  estado_civil: string | null;
  email: string | null;
}

export const useAlunos = () => {
  const { toast } = useToast();
  const { escolaIds } = useAuth();
  const queryClient = useQueryClient();

  const { data: alunos = [], isLoading: loading, refetch } = useQuery({
    queryKey: ['alunos', escolaIds],
    queryFn: async () => {
      let query = supabase.from('alunos').select('*').order('nome');
      if (escolaIds.length > 0) {
        query = query.in('escola_id', escolaIds);
      }
      const { data, error } = await query;
      if (error) {
        toast({ title: 'Erro', description: error.message, variant: 'destructive' });
        throw error;
      }
      return (data || []) as Aluno[];
    },
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const fetchAlunos = async () => { await refetch(); };
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['alunos'] });

  const createAluno = async (data: Partial<Aluno>) => {
    const { error } = await supabase.from('alunos').insert(data as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    toast({ title: 'Aluno cadastrado' }); invalidate(); return { error: null };
  };

  const updateAluno = async (id: string, data: Partial<Aluno>) => {
    const { error } = await supabase.from('alunos').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    invalidate(); return { error: null };
  };

  const deleteAluno = async (id: string) => {
    const { error } = await supabase.from('alunos').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    invalidate(); return { error: null };
  };

  return { alunos, loading, fetchAlunos, createAluno, updateAluno, deleteAluno };
};
