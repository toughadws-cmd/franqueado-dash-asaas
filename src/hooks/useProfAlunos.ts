import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface ProfAluno {
  id: string;
  escola_id: string;
  curso_id: string;
  nome: string;
  cpf: string | null;
  telefone: string | null;
  email: string | null;
  status: string;
  data_ingresso: string;
  data_inicio: string | null;
  data_nascimento: string | null;
  endereco: string | null;
  responsavel_nome: string | null;
  responsavel_cpf: string | null;
  responsavel_telefone: string | null;
  desconto_percentual: number;
  plano_pagamento: string;
  observacoes: string | null;
}

interface CreateAlunoInput {
  escola_id: string;
  curso_id: string;
  nome: string;
  cpf?: string;
  telefone?: string;
  email?: string;
  data_inicio: string;
  data_nascimento?: string;
  endereco?: string;
  responsavel_nome?: string;
  responsavel_cpf?: string;
  responsavel_telefone?: string;
  desconto_percentual?: number;
  plano_pagamento: 'avista' | 'parcelado';
  observacoes?: string;
  status?: string;
}

export function useProfAlunos(escolaId?: string | null) {
  const { isAdmin, escolaIds } = useAuth();
  const qc = useQueryClient();

  const { data: alunos = [], isLoading } = useQuery({
    queryKey: ['prof_alunos', escolaId, escolaIds],
    queryFn: async () => {
      let q = supabase.from('prof_alunos' as any).select('*').order('nome');
      if (escolaId) q = q.eq('escola_id', escolaId);
      else if (!isAdmin && escolaIds.length) q = q.in('escola_id', escolaIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data as any) as ProfAluno[];
    },
  });

  const generateParcelas = async (alunoId: string, escolaId: string, cursoId: string, dataInicio: string, plano: 'avista' | 'parcelado', desconto: number, alunoNome: string) => {
    const { data: curso } = await supabase
      .from('prof_cursos' as any)
      .select('valor_mensalidade, valor_matricula, parcelas_padrao, dia_vencimento, nome')
      .eq('id', cursoId)
      .single();
    if (!curso) return;

    const c = curso as any;
    const fator = (100 - (desconto || 0)) / 100;
    const lancamentos: any[] = [];
    const start = new Date(dataInicio + 'T00:00:00');

    if ((c.valor_matricula || 0) > 0) {
      lancamentos.push({
        escola_id: escolaId,
        aluno_id: alunoId,
        tipo: 'matricula',
        descricao: `Matrícula - ${alunoNome} (${c.nome})`,
        valor: Number((c.valor_matricula * fator).toFixed(2)),
        data_vencimento: dataInicio,
        mes_referencia: start.getMonth() + 1,
        ano_referencia: start.getFullYear(),
      });
    }

    const totalParcelas = plano === 'avista' ? 1 : (c.parcelas_padrao || 12);
    const valorMensal = plano === 'avista'
      ? (c.valor_mensalidade || 0) * totalParcelas
      : (c.valor_mensalidade || 0);

    for (let i = 0; i < totalParcelas; i++) {
      const venc = new Date(start.getFullYear(), start.getMonth() + i, c.dia_vencimento || 10);
      lancamentos.push({
        escola_id: escolaId,
        aluno_id: alunoId,
        tipo: plano === 'avista' ? 'avista' : 'mensalidade',
        descricao: plano === 'avista'
          ? `Pagamento à vista - ${alunoNome} (${c.nome})`
          : `Mensalidade ${i + 1}/${totalParcelas} - ${alunoNome}`,
        valor: Number((valorMensal * fator).toFixed(2)),
        data_vencimento: venc.toISOString().slice(0, 10),
        parcela_atual: i + 1,
        total_parcelas: totalParcelas,
        mes_referencia: venc.getMonth() + 1,
        ano_referencia: venc.getFullYear(),
      });
    }

    if (lancamentos.length) {
      const { error } = await supabase.from('prof_receitas' as any).insert(lancamentos as any);
      if (error) throw error;
    }
  };

  const createAluno = useMutation({
    mutationFn: async (input: CreateAlunoInput) => {
      const { data, error } = await supabase
        .from('prof_alunos' as any)
        .insert(input as any)
        .select()
        .single();
      if (error) throw error;
      const aluno = data as any;
      await generateParcelas(
        aluno.id,
        aluno.escola_id,
        aluno.curso_id,
        aluno.data_inicio || aluno.data_ingresso,
        input.plano_pagamento,
        input.desconto_percentual || 0,
        aluno.nome,
      );
      return aluno;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_alunos'] });
      qc.invalidateQueries({ queryKey: ['prof_receitas'] });
      toast.success('Aluno cadastrado e parcelas geradas');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateAluno = useMutation({
    mutationFn: async ({ id, ...rest }: Partial<ProfAluno> & { id: string }) => {
      const { error } = await supabase.from('prof_alunos' as any).update(rest).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_alunos'] });
      toast.success('Aluno atualizado');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteAluno = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prof_alunos' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_alunos'] });
      qc.invalidateQueries({ queryKey: ['prof_receitas'] });
      toast.success('Aluno removido');
    },
    onError: (e: any) => toast.error(e.message),
  });

  return { alunos, isLoading, createAluno, updateAluno, deleteAluno };
}
