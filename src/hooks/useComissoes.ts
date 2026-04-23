import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface ComissaoConfig {
  id: string;
  escola_id: string;
  consultor_id: string;
  valor_comissao: number;
  tipo_comissao: 'valor_fixo' | 'taxa_matricula';
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ComissaoPagamento {
  id: string;
  escola_id: string;
  consultor_id: string;
  mes: number;
  ano: number;
  valor_total: number;
  pago: boolean;
  data_pagamento: string | null;
  created_by: string;
  created_at: string;
}

export interface ComissaoMatricula {
  id: string;
  nome_aluno: string | null;
  data_matricula: string;
  escola_id: string;
  consultor_id: string | null;
  preco_final: number | null;
  taxa_matricula: number | null;
  valor_comissao: number;
  escola_nome?: string;
  livro_nome?: string;
}

export interface ConsultorComissaoResumo {
  consultor_id: string;
  consultor_nome: string;
  consultor_avatar: string | null;
  valor_comissao_unitario: number;
  tipo_comissao: 'valor_fixo' | 'taxa_matricula';
  qtd_matriculas: number;
  total_comissao: number;
  matriculas: ComissaoMatricula[];
}

export function useComissoes(escolaIds: string[]) {
  const [configs, setConfigs] = useState<ComissaoConfig[]>([]);
  const [pagamentos, setPagamentos] = useState<ComissaoPagamento[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchConfigs = useCallback(async () => {
    if (!escolaIds.length) { setConfigs([]); return; }
    const { data, error } = await supabase
      .from('comissao_config')
      .select('*')
      .in('escola_id', escolaIds);
    if (error) console.error('Error fetching comissao_config:', error);
    else setConfigs((data as ComissaoConfig[]) || []);
  }, [escolaIds]);

  const fetchPagamentos = useCallback(async () => {
    if (!escolaIds.length) { setPagamentos([]); return; }
    const { data, error } = await supabase
      .from('comissao_pagamentos')
      .select('*')
      .in('escola_id', escolaIds)
      .order('ano', { ascending: false })
      .order('mes', { ascending: false });
    if (error) console.error('Error fetching comissao_pagamentos:', error);
    else setPagamentos((data as ComissaoPagamento[]) || []);
  }, [escolaIds]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchConfigs(), fetchPagamentos()]);
    setLoading(false);
  }, [fetchConfigs, fetchPagamentos]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const upsertConfig = async (escolaId: string, consultorId: string, valorComissao: number, createdBy: string, tipoComissao: 'valor_fixo' | 'taxa_matricula' = 'valor_fixo') => {
    const { error } = await supabase
      .from('comissao_config')
      .upsert(
        { escola_id: escolaId, consultor_id: consultorId, valor_comissao: valorComissao, created_by: createdBy, tipo_comissao: tipoComissao },
        { onConflict: 'escola_id,consultor_id' }
      );
    if (error) {
      toast({ title: 'Erro ao salvar comissão', description: error.message, variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Comissão salva com sucesso' });
    await fetchConfigs();
    return { error: null };
  };

  const registrarPagamento = async (escolaId: string, consultorId: string, mes: number, ano: number, valorTotal: number, createdBy: string) => {
    const { error } = await supabase
      .from('comissao_pagamentos')
      .insert({ escola_id: escolaId, consultor_id: consultorId, mes, ano, valor_total: valorTotal, pago: true, data_pagamento: new Date().toISOString().split('T')[0], created_by: createdBy });
    if (error) {
      toast({ title: 'Erro ao registrar pagamento', description: error.message, variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Pagamento registrado' });
    await fetchPagamentos();
    return { error: null };
  };

  const togglePago = async (pagamentoId: string, pago: boolean) => {
    const { error } = await supabase
      .from('comissao_pagamentos')
      .update({ pago, data_pagamento: pago ? new Date().toISOString().split('T')[0] : null })
      .eq('id', pagamentoId);
    if (error) {
      toast({ title: 'Erro ao atualizar', description: error.message, variant: 'destructive' });
    }
    await fetchPagamentos();
  };

  const calcularComissoes = useCallback(async (
    startDate: string,
    endDate: string,
    consultores: { user_id: string; nome: string; avatar_url: string | null }[]
  ): Promise<ConsultorComissaoResumo[]> => {
    if (!escolaIds.length || !consultores.length) return [];

    const { data: matriculas, error } = await supabase
      .from('matriculas')
      .select('id, nome_aluno, data_matricula, escola_id, consultor_id, preco_final, taxa_matricula, escolas(nome), livros(nome)')
      .in('escola_id', escolaIds)
      .gte('data_matricula', startDate)
      .lte('data_matricula', endDate)
      .not('consultor_id', 'is', null);

    if (error) { console.error('Error fetching matriculas for comissoes:', error); return []; }

    // Also fetch matriculas where the registrado_por matches a franqueado (for taxa_matricula mode)
    const franqueadoIds = consultores.map(c => c.user_id);
    const { data: matriculasFranqueado } = await supabase
      .from('matriculas')
      .select('id, nome_aluno, data_matricula, escola_id, consultor_id, preco_final, taxa_matricula, registrado_por, escolas(nome), livros(nome)')
      .in('escola_id', escolaIds)
      .gte('data_matricula', startDate)
      .lte('data_matricula', endDate)
      .in('registrado_por', franqueadoIds);

    const resumos: ConsultorComissaoResumo[] = [];

    for (const consultor of consultores) {
      const config = configs.find(c => c.consultor_id === consultor.user_id);
      const tipoComissao = config?.tipo_comissao || 'valor_fixo';
      const valorUnitario = config?.valor_comissao || 0;

      // For consultor_id based matches (consultores)
      const consultorMatriculas = (matriculas || []).filter((m: any) => m.consultor_id === consultor.user_id);
      
      // For franqueados using taxa_matricula mode, also include matriculas where registrado_por matches
      let allMatriculas = consultorMatriculas;
      if (tipoComissao === 'taxa_matricula') {
        const franqueadoMats = (matriculasFranqueado || []).filter((m: any) => m.registrado_por === consultor.user_id);
        // Merge without duplicates
        const existingIds = new Set(allMatriculas.map((m: any) => m.id));
        for (const m of franqueadoMats) {
          if (!existingIds.has(m.id)) {
            allMatriculas.push(m);
          }
        }
      }

      const totalComissao = tipoComissao === 'taxa_matricula'
        ? allMatriculas.reduce((sum: number, m: any) => sum + (m.taxa_matricula || 0), 0)
        : allMatriculas.length * valorUnitario;

      resumos.push({
        consultor_id: consultor.user_id,
        consultor_nome: consultor.nome,
        consultor_avatar: consultor.avatar_url,
        valor_comissao_unitario: valorUnitario,
        tipo_comissao: tipoComissao,
        qtd_matriculas: allMatriculas.length,
        total_comissao: totalComissao,
        matriculas: allMatriculas.map((m: any) => ({
          id: m.id,
          nome_aluno: m.nome_aluno,
          data_matricula: m.data_matricula,
          escola_id: m.escola_id,
          consultor_id: m.consultor_id,
          preco_final: m.preco_final,
          taxa_matricula: m.taxa_matricula,
          valor_comissao: tipoComissao === 'taxa_matricula' ? (m.taxa_matricula || 0) : valorUnitario,
          escola_nome: m.escolas?.nome,
          livro_nome: m.livros?.nome,
        })),
      });
    }

    return resumos.filter(r => r.qtd_matriculas > 0 || configs.some(c => c.consultor_id === r.consultor_id));
  }, [escolaIds, configs]);

  return {
    configs,
    pagamentos,
    loading,
    upsertConfig,
    registrarPagamento,
    togglePago,
    calcularComissoes,
    refetch: fetchAll,
  };
}
