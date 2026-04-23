import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export interface Reposicao {
  id: string;
  aluno_id: string;
  turma_original_id: string;
  turma_reposicao_id: string | null;
  escola_id: string;
  data_reposicao: string | null;
  status: 'pendente' | 'realizada' | 'cancelada';
  motivo: string | null;
  created_at: string;
  data_falta: string | null;
  step_faltou: number | null;
  horario_reposicao: string | null;
  professor_reposicao_id: string | null;
  tipo_cobranca: 'gratuita' | 'justificada' | 'paga';
  valor: number | null;
  data_vencimento: string | null;
  receita_id: string | null;
  livro_id: string | null;
  observacoes: string | null;
  presente: boolean | null;
}

const monthYearFromDate = (d: string) => {
  const dt = new Date(d + 'T12:00:00');
  return { mes: dt.getMonth() + 1, ano: dt.getFullYear() };
};

export const useReposicoes = () => {
  const [reposicoes, setReposicoes] = useState<Reposicao[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { escolaIds, user } = useAuth();

  const fetchReposicoes = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('reposicoes').select('*').order('created_at', { ascending: false });
    if (escolaIds.length > 0) query = query.in('escola_id', escolaIds);
    const { data } = await query;
    if (data) setReposicoes(data as Reposicao[]);
    setLoading(false);
  }, [escolaIds]);

  useEffect(() => { fetchReposicoes(); }, [fetchReposicoes]);

  const createReceitaForReposicao = async (rep: {
    escola_id: string; aluno_id: string; valor: number; data_vencimento: string;
  }): Promise<string | null> => {
    const { mes, ano } = monthYearFromDate(rep.data_vencimento);
    const { data, error } = await supabase.from('receitas').insert({
      escola_id: rep.escola_id,
      aluno_id: rep.aluno_id,
      tipo: 'reposicao',
      valor: rep.valor,
      data_vencimento: rep.data_vencimento,
      pago: false,
      mes_referencia: mes,
      ano_referencia: ano,
      observacoes: 'Reposição de aula',
    } as any).select('id').single();
    if (error) {
      toast({ title: 'Aviso', description: 'Reposição salva mas a receita não foi gerada: ' + error.message, variant: 'destructive' });
      return null;
    }
    // Log creation
    await supabase.from('financeiro_historico').insert({
      tipo: 'receita',
      lancamento_id: data.id,
      escola_id: rep.escola_id,
      acao: 'criacao',
      valor: rep.valor,
      created_by: user?.id,
    } as any);
    return data.id;
  };

  const createReposicao = async (data: Partial<Reposicao>) => {
    const payload: any = { ...data };
    // Don't pass receita_id on create
    delete payload.receita_id;

    const { data: inserted, error } = await supabase.from('reposicoes').insert(payload).select('*').single();
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }

    // Generate receita if paga
    if (
      payload.tipo_cobranca === 'paga' &&
      payload.valor && Number(payload.valor) > 0 &&
      payload.data_vencimento &&
      payload.aluno_id && payload.escola_id
    ) {
      const receitaId = await createReceitaForReposicao({
        escola_id: payload.escola_id,
        aluno_id: payload.aluno_id,
        valor: Number(payload.valor),
        data_vencimento: payload.data_vencimento,
      });
      if (receitaId) {
        await supabase.from('reposicoes').update({ receita_id: receitaId } as any).eq('id', (inserted as any).id);
      }
    }

    toast({ title: 'Reposição registrada' });
    fetchReposicoes();
    return { error: null };
  };

  const updateReposicao = async (id: string, data: Partial<Reposicao>) => {
    const original = reposicoes.find(r => r.id === id);
    const { error } = await supabase.from('reposicoes').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }

    // Sync receita if any cobrança-related fields changed
    if (original) {
      const newTipo = (data.tipo_cobranca ?? original.tipo_cobranca) as Reposicao['tipo_cobranca'];
      const newValor = data.valor !== undefined ? data.valor : original.valor;
      const newVenc = data.data_vencimento !== undefined ? data.data_vencimento : original.data_vencimento;

      const cobrancaTouched = (
        data.tipo_cobranca !== undefined ||
        data.valor !== undefined ||
        data.data_vencimento !== undefined
      );

      if (cobrancaTouched) {
        if (newTipo === 'paga' && newValor && Number(newValor) > 0 && newVenc) {
          if (!original.receita_id) {
            // Create new receita
            const receitaId = await createReceitaForReposicao({
              escola_id: original.escola_id,
              aluno_id: original.aluno_id,
              valor: Number(newValor),
              data_vencimento: newVenc,
            });
            if (receitaId) {
              await supabase.from('reposicoes').update({ receita_id: receitaId } as any).eq('id', id);
            }
          } else {
            // Update existing receita
            const { mes, ano } = monthYearFromDate(newVenc);
            await supabase.from('receitas').update({
              valor: Number(newValor),
              data_vencimento: newVenc,
              mes_referencia: mes,
              ano_referencia: ano,
              cancelado: false,
            } as any).eq('id', original.receita_id);
          }
        } else if (original.receita_id) {
          // Switched away from paga → cancel receita
          await supabase.from('receitas').update({ cancelado: true } as any).eq('id', original.receita_id);
          await supabase.from('reposicoes').update({ receita_id: null } as any).eq('id', id);
        }
      }
    }

    fetchReposicoes();
    return { error: null };
  };

  const deleteReposicao = async (id: string) => {
    const original = reposicoes.find(r => r.id === id);
    if (original?.receita_id) {
      await supabase.from('receitas').update({ cancelado: true } as any).eq('id', original.receita_id);
    }
    const { error } = await supabase.from('reposicoes').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    toast({ title: 'Reposição excluída' }); fetchReposicoes(); return { error: null };
  };

  return { reposicoes, loading, fetchReposicoes, createReposicao, updateReposicao, deleteReposicao };
};
