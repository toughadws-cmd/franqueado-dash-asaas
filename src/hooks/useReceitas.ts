import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface UseReceitasOptions {
  /** Filtro adicional por escolas (intersecta com escolaIds do usuário). */
  escolaIds?: string[];
  /** Janela de datas em formato yyyy-mm-dd. Default: últimos 12 meses até daqui a 24 meses. */
  from?: string;
  to?: string;
}

export function useReceitas(options: UseReceitasOptions = {}) {
  const { escolaIds: userEscolaIds, isAdmin, user } = useAuth();
  const queryClient = useQueryClient();

  // Default: pegar últimos 12 meses + 24 meses futuros (parcelas previstas)
  const today = new Date();
  const defaultFrom = new Date(today.getFullYear() - 1, today.getMonth(), 1).toISOString().split('T')[0];
  const defaultTo = new Date(today.getFullYear() + 2, today.getMonth(), 1).toISOString().split('T')[0];
  const from = options.from ?? defaultFrom;
  const to = options.to ?? defaultTo;

  // Intersect: opção do consumidor restringe ainda mais o escopo do usuário
  const effectiveEscolaIds = options.escolaIds
    ? (isAdmin ? options.escolaIds : (userEscolaIds || []).filter(id => options.escolaIds!.includes(id)))
    : userEscolaIds;

  const { data: receitas = [], isLoading } = useQuery({
    queryKey: ['receitas', effectiveEscolaIds, isAdmin, from, to],
    queryFn: async () => {
      if (!isAdmin && !effectiveEscolaIds?.length) return [];
      const allData: any[] = [];
      let pageFrom = 0;
      const PAGE_SIZE = 1000;
      while (true) {
        let q = supabase
          .from('receitas')
          .select('*, alunos(id, nome, cpf, email, telefone, responsavel_nome, responsavel_cpf, responsavel_telefone, responsavel_email), ped_livros(nome)')
          .eq('cancelado', false)
          .gte('data_vencimento', from)
          .lte('data_vencimento', to)
          .order('data_vencimento', { ascending: false })
          .range(pageFrom, pageFrom + PAGE_SIZE - 1);
        if (effectiveEscolaIds?.length) {
          q = q.in('escola_id', effectiveEscolaIds);
        }
        const { data, error } = await q;
        if (error) throw error;
        allData.push(...(data || []));
        if (!data || data.length < PAGE_SIZE) break;
        pageFrom += PAGE_SIZE;
      }
      return allData;
    },
    enabled: isAdmin || !!effectiveEscolaIds?.length,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const createReceita = useMutation({
    mutationFn: async (receita: {
      escola_id: string;
      aluno_id?: string;
      tipo: string;
      nome_tipo_custom?: string;
      valor: number;
      data_vencimento: string;
      data_pagamento?: string;
      pago?: boolean;
      mes_referencia: number;
      ano_referencia: number;
      observacoes?: string;
      livro_id?: string;
      total_parcelas?: number;
    }) => {
      const { data, error } = await supabase.from('receitas').insert(receita as any).select().single();
      if (error) throw error;
      // Log creation
      await supabase.from('financeiro_historico').insert({
        tipo: 'receita',
        lancamento_id: data.id,
        escola_id: receita.escola_id,
        acao: 'criacao',
        valor: receita.valor,
        created_by: user?.id,
      } as any);
      // Auto-create entregas_livro for material receitas
      if (receita.tipo === 'material' && receita.aluno_id) {
        let resolvedLivroId = receita.livro_id;
        if (!resolvedLivroId && receita.aluno_id) {
          const { data: ta } = await supabase
            .from('turma_alunos').select('turma_id')
            .eq('aluno_id', receita.aluno_id).eq('status', 'ativo').limit(1);
          if (ta?.length) {
            const { data: turma } = await supabase
              .from('turmas').select('livro_id')
              .eq('id', (ta[0] as any).turma_id).single();
            if ((turma as any)?.livro_id) resolvedLivroId = (turma as any).livro_id;
          }
        }
        const livroNome = resolvedLivroId
          ? (await supabase.from('ped_livros').select('nome').eq('id', resolvedLivroId).single()).data?.nome || 'Material Didático'
          : 'Material Didático';
        // Check if entregas_livro already exists for this aluno+livro
        const { data: existing } = await supabase.from('entregas_livro')
          .select('id')
          .eq('aluno_id', receita.aluno_id)
          .eq('escola_id', receita.escola_id);
        // Only insert if no matching entry (avoid duplicates from generateReceitas)
        const hasMatch = (existing || []).some((e: any) => e.id);
        if (!hasMatch || (receita as any).parcela_atual === 1) {
          // Only create on first parcela or when no existing entry
          if (!hasMatch) {
            await supabase.from('entregas_livro').insert({
              escola_id: receita.escola_id,
              aluno_id: receita.aluno_id,
              livro_id: resolvedLivroId || null,
              livro_nome: livroNome,
              valor_pago: receita.valor * (receita.total_parcelas || 1),
              entregue: false,
            } as any);
          }
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receitas'] });
      toast.success('Receita cadastrada!');
    },
    onError: () => toast.error('Erro ao cadastrar receita'),
  });

  const updateReceita = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: any }) => {
      // Find original to detect changes for logging
      const original = receitas.find(r => r.id === id);
      const { error } = await supabase.from('receitas').update(updates).eq('id', id);
      if (error) throw error;

      // Log renegociação when valor or vencimento changes
      if (original && (
        (updates.valor !== undefined && Number(updates.valor) !== Number(original.valor)) ||
        (updates.data_vencimento !== undefined && updates.data_vencimento !== original.data_vencimento)
      )) {
        await supabase.from('financeiro_historico').insert({
          tipo: 'receita',
          lancamento_id: id,
          escola_id: original.escola_id,
          acao: 'renegociacao',
          valor: updates.valor !== undefined ? Number(updates.valor) : Number(original.valor),
          observacoes: `Alteração: ${updates.valor !== undefined && Number(updates.valor) !== Number(original.valor) ? `valor ${Number(original.valor)} → ${Number(updates.valor)}` : ''}${updates.data_vencimento !== undefined && updates.data_vencimento !== original.data_vencimento ? ` vencimento ${original.data_vencimento} → ${updates.data_vencimento}` : ''}`.trim(),
          created_by: user?.id,
        } as any);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receitas'] });
      queryClient.invalidateQueries({ queryKey: ['financeiro_historico'] });
      toast.success('Receita atualizada!');
    },
    onError: () => toast.error('Erro ao atualizar receita'),
  });

  const deleteReceita = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('receitas').update({ cancelado: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receitas'] });
      toast.success('Receita cancelada!');
    },
    onError: () => toast.error('Erro ao cancelar receita'),
  });

  const registrarRecebimento = useMutation({
    mutationFn: async ({ id, valor, forma_pagamento, observacoes, data_pagamento, juros }: {
      id: string; valor: number; forma_pagamento: string; observacoes?: string; data_pagamento?: string; juros?: number;
    }) => {
      const receita = receitas.find(r => r.id === id);
      if (!receita) throw new Error('Receita não encontrada');
      
      const novoValorPago = Number(receita.valor_pago || 0) + valor;
      const totalValor = Number(receita.valor);
      const quitado = novoValorPago >= totalValor;
      const dataPag = data_pagamento || new Date().toISOString().split('T')[0];
      const jurosAcum = Number(receita.juros || 0) + (Number(juros) || 0);

      const updates: any = {
        valor_pago: novoValorPago,
        forma_pagamento,
        pago: quitado,
        data_pagamento: quitado ? dataPag : receita.data_pagamento,
      };
      if (juros && juros > 0) updates.juros = jurosAcum;

      const { error } = await supabase.from('receitas').update(updates).eq('id', id);
      if (error) throw error;

      await supabase.from('financeiro_historico').insert({
        tipo: 'receita',
        lancamento_id: id,
        escola_id: receita.escola_id,
        acao: 'recebimento',
        valor,
        forma_pagamento,
        observacoes: [observacoes, juros && juros > 0 ? `Acréscimo por atraso: R$ ${juros.toFixed(2)}` : ''].filter(Boolean).join(' | ') || null,
        created_by: user?.id,
      } as any);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receitas'] });
      queryClient.invalidateQueries({ queryKey: ['financeiro_historico'] });
      toast.success('Recebimento registrado!');
    },
    onError: () => toast.error('Erro ao registrar recebimento'),
  });

  return { receitas, isLoading, createReceita, updateReceita, deleteReceita, registrarRecebimento };
}
