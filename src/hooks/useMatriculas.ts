import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { DescontoInfo, DescontoTipo } from '@/components/matriculas/DiscountPopover';

export interface Matricula {
  id: string;
  escola_id: string;
  registrado_por: string;
  data_matricula: string;
  created_at: string;
  livro_id: string | null;
  consultor_id: string | null;
  desconto_tipo: DescontoTipo | null;
  desconto_valor: number | null;
  preco_original: number | null;
  preco_final: number | null;
  taxa_matricula: number | null;
  mensalidade: number | null;
  nome_aluno: string | null;
  cpf_aluno: string | null;
  data_nascimento_aluno: string | null;
  nome_responsavel: string | null;
  is_placeholder: boolean;
  escola_nome?: string;
  registrador_nome?: string;
  livro_nome?: string;
  consultor_nome?: string;
}

export interface LivroMatricula {
  livroId: string;
  quantidade: number;
  desconto?: DescontoInfo;
}

export interface MatriculaStats {
  total: number;
  thisMonth: number;
  thisWeek: number;
  today: number;
  byEscola: { escola_id: string; escola_nome: string; count: number }[];
  byMonth: { month: string; count: number }[];
  byConsultor: { user_id: string; consultor_nome: string; count: number }[];
  byLivro: { livro_id: string; livro_nome: string; count: number }[];
}

const formatDateToLocalString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const useMatriculas = (escolaId?: string, escolaIds?: string[]) => {
  const [matriculas, setMatriculas] = useState<Matricula[]>([]);
  const [stats, setStats] = useState<MatriculaStats>({
    total: 0, thisMonth: 0, thisWeek: 0, today: 0,
    byEscola: [], byMonth: [], byConsultor: [], byLivro: [],
  });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();

  const fetchMatriculas = async () => {
    if (escolaIds !== undefined && escolaIds.length === 0) {
      setMatriculas([]);
      setStats({ total: 0, thisMonth: 0, thisWeek: 0, today: 0, byEscola: [], byMonth: [], byConsultor: [], byLivro: [] });
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      let query = supabase.from('matriculas').select('*').order('created_at', { ascending: false });
      if (escolaId) query = query.eq('escola_id', escolaId);
      else if (escolaIds && escolaIds.length > 0) query = query.in('escola_id', escolaIds);

      const { data: matriculasData, error } = await query;
      if (error) throw error;

      // Paralelizar as 3 queries auxiliares (escolas/profiles/livros) — antes eram sequenciais
      const [escolasRes, profilesRes, livrosRes] = await Promise.all([
        supabase.from('escolas').select('id, nome'),
        supabase.from('profiles').select('user_id, nome'),
        supabase.from('livros').select('id, nome'),
      ]);
      const escolasMap = new Map(escolasRes.data?.map(e => [e.id, e.nome]) || []);
      const profilesMap = new Map(profilesRes.data?.map(p => [p.user_id, p.nome]) || []);
      const livrosMap = new Map(livrosRes.data?.map(l => [l.id, l.nome]) || []);

      const formattedData: Matricula[] = (matriculasData || []).map(item => {
        const m = item as any;
        return {
          ...item,
          consultor_id: m.consultor_id || null,
          desconto_tipo: m.desconto_tipo || null,
          desconto_valor: m.desconto_valor || null,
          preco_original: m.preco_original || null,
          preco_final: m.preco_final || null,
          taxa_matricula: m.taxa_matricula || null,
          mensalidade: m.mensalidade || null,
          nome_aluno: m.nome_aluno || null,
          cpf_aluno: m.cpf_aluno || null,
          data_nascimento_aluno: m.data_nascimento_aluno || null,
          nome_responsavel: m.nome_responsavel || null,
          is_placeholder: m.is_placeholder || false,
          escola_nome: escolasMap.get(item.escola_id) || 'Desconhecida',
          registrador_nome: profilesMap.get(item.registrado_por) || 'Desconhecido',
          livro_nome: item.livro_id ? livrosMap.get(item.livro_id) || 'Desconhecido' : undefined,
          consultor_nome: m.consultor_id ? profilesMap.get(m.consultor_id) || 'Desconhecido' : undefined,
        };
      });

      setMatriculas(formattedData);
      calculateStats(formattedData);
    } catch (error) {
      console.error('Error fetching matriculas:', error);
      toast({ title: 'Erro', description: 'Não foi possível carregar as matrículas.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (data: Matricula[]) => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfMonthStr = `${startOfMonth.getFullYear()}-${pad(startOfMonth.getMonth() + 1)}-${pad(startOfMonth.getDate())}`;
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    const startOfWeekStr = `${startOfWeek.getFullYear()}-${pad(startOfWeek.getMonth() + 1)}-${pad(startOfWeek.getDate())}`;

    const thisMonth = data.filter(m => m.data_matricula >= startOfMonthStr).length;
    const thisWeek = data.filter(m => m.data_matricula >= startOfWeekStr).length;
    const today = data.filter(m => m.data_matricula === todayStr).length;

    const escolaMap = new Map<string, { nome: string; count: number }>();
    data.forEach(m => {
      const current = escolaMap.get(m.escola_id) || { nome: m.escola_nome || 'Desconhecida', count: 0 };
      escolaMap.set(m.escola_id, { ...current, count: current.count + 1 });
    });
    const byEscola = Array.from(escolaMap.entries()).map(([escola_id, { nome, count }]) => ({ escola_id, escola_nome: nome, count }));

    const monthMap = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      monthMap.set(key, 0);
    }
    data.forEach(m => {
      const date = new Date(m.data_matricula);
      const key = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (monthMap.has(key)) monthMap.set(key, (monthMap.get(key) || 0) + 1);
    });
    const byMonth = Array.from(monthMap.entries()).map(([month, count]) => ({ month, count }));

    const consultorMap = new Map<string, { nome: string; count: number }>();
    data.forEach(m => {
      if (!m.consultor_id) return;
      const current = consultorMap.get(m.consultor_id) || { nome: m.consultor_nome || 'Desconhecido', count: 0 };
      consultorMap.set(m.consultor_id, { ...current, count: current.count + 1 });
    });
    const byConsultor = Array.from(consultorMap.entries()).map(([user_id, { nome, count }]) => ({ user_id, consultor_nome: nome, count })).sort((a, b) => b.count - a.count);

    const livroMap = new Map<string, { nome: string; count: number }>();
    data.forEach(m => {
      if (!m.livro_id) return;
      const current = livroMap.get(m.livro_id) || { nome: m.livro_nome || 'Desconhecido', count: 0 };
      livroMap.set(m.livro_id, { ...current, count: current.count + 1 });
    });
    const byLivro = Array.from(livroMap.entries()).map(([livro_id, { nome, count }]) => ({ livro_id, livro_nome: nome, count })).sort((a, b) => b.count - a.count);

    setStats({ total: data.length, thisMonth, thisWeek, today, byEscola, byMonth, byConsultor, byLivro });
  };

  const registrarMatricula = async (escolaId: string, dataMatricula?: Date, livroId?: string) => {
    if (!user) {
      toast({ title: 'Erro', description: 'Você precisa estar logado.', variant: 'destructive' });
      return { error: new Error('Not authenticated') };
    }
    try {
      const { error } = await supabase.from('matriculas').insert({
        escola_id: escolaId,
        registrado_por: user.id,
        data_matricula: dataMatricula ? formatDateToLocalString(dataMatricula) : formatDateToLocalString(new Date()),
        livro_id: livroId || null,
      });
      if (error) throw error;
      toast({ title: 'Sucesso!', description: 'Matrícula registrada!' });
      await fetchMatriculas();
      return { error: null };
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível registrar.', variant: 'destructive' });
      return { error };
    }
  };

  const registrarMatriculaIndividual = async (
    escolaId: string,
    dataMatricula: Date,
    livroId: string,
    precoVenda: number,
    consultorId?: string,
    desconto?: DescontoInfo,
    taxaMatricula?: number,
    mensalidade?: number,
    nomeAluno?: string,
    cpfAluno?: string,
    dataNascimentoAluno?: string,
    nomeResponsavel?: string
  ) => {
    if (!user) {
      toast({ title: 'Erro', description: 'Você precisa estar logado.', variant: 'destructive' });
      return { error: new Error('Not authenticated') };
    }
    const dataStr = formatDateToLocalString(dataMatricula);
    try {
      const { error } = await supabase.from('matriculas').insert({
        escola_id: escolaId,
        registrado_por: user.id,
        data_matricula: dataStr,
        livro_id: livroId,
        consultor_id: consultorId || null,
        desconto_tipo: desconto?.tipo || null,
        desconto_valor: desconto?.valor || null,
        preco_original: desconto?.precoOriginal || precoVenda,
        preco_final: desconto?.precoFinal || precoVenda,
        taxa_matricula: taxaMatricula || null,
        mensalidade: mensalidade || null,
        nome_aluno: nomeAluno || null,
        cpf_aluno: cpfAluno || null,
        data_nascimento_aluno: dataNascimentoAluno || null,
        nome_responsavel: nomeResponsavel || null,
      } as any);
      if (error) throw error;
      toast({ title: 'Sucesso!', description: 'Matrícula registrada!' });
      await fetchMatriculas();
      return { error: null };
    } catch (error: any) {
      if (error?.code === '23505' && error?.message?.includes('cpf_aluno')) {
        toast({ title: 'Erro', description: 'CPF já cadastrado em outra matrícula.', variant: 'destructive' });
      } else {
        toast({ title: 'Erro', description: 'Não foi possível registrar a matrícula.', variant: 'destructive' });
      }
      return { error };
    }
  };

  const registrarMatriculasEmLote = async (
    escolaId: string, dataMatricula: Date, livrosData: LivroMatricula[], consultorId?: string
  ) => {
    if (!user) {
      toast({ title: 'Erro', description: 'Você precisa estar logado.', variant: 'destructive' });
      return { error: new Error('Not authenticated') };
    }
    const dataStr = formatDateToLocalString(dataMatricula);
    const livrosComQuantidade = livrosData.filter(l => l.quantidade > 0);
    if (livrosComQuantidade.length === 0) {
      toast({ title: 'Atenção', description: 'Informe pelo menos uma matrícula.', variant: 'destructive' });
      return { error: new Error('No enrollments specified') };
    }
    const insercoes = livrosComQuantidade.flatMap(({ livroId, quantidade, desconto }) =>
      Array.from({ length: quantidade }, () => ({
        escola_id: escolaId, registrado_por: user.id, data_matricula: dataStr, livro_id: livroId,
        consultor_id: consultorId || null, desconto_tipo: desconto?.tipo || null, desconto_valor: desconto?.valor || null,
        preco_original: desconto?.precoOriginal || null, preco_final: desconto?.precoFinal || null,
        taxa_matricula: null, mensalidade: null,
      }))
    );
    try {
      const { error } = await supabase.from('matriculas').insert(insercoes);
      if (error) throw error;
      toast({ title: 'Sucesso!', description: `${insercoes.length} matrícula${insercoes.length > 1 ? 's' : ''} registrada${insercoes.length > 1 ? 's' : ''}!` });
      await fetchMatriculas();
      return { error: null };
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível registrar as matrículas.', variant: 'destructive' });
      return { error };
    }
  };

  const registrarMatriculasEmMassa = async (
    escolaId: string, dataMatricula: Date, consultorId: string,
    matriculas: { livroId: string; precoVenda: number; desconto?: DescontoInfo; }[],
    taxaMatricula?: number, mensalidade?: number
  ) => {
    if (!user) {
      toast({ title: 'Erro', description: 'Você precisa estar logado.', variant: 'destructive' });
      return { error: new Error('Not authenticated') };
    }
    if (matriculas.length === 0) {
      toast({ title: 'Atenção', description: 'Informe pelo menos uma matrícula.', variant: 'destructive' });
      return { error: new Error('No enrollments specified') };
    }
    if (matriculas.length > 50) {
      toast({ title: 'Atenção', description: 'Máximo de 50 matrículas por vez.', variant: 'destructive' });
      return { error: new Error('Too many enrollments') };
    }
    const dataStr = formatDateToLocalString(dataMatricula);
    const insercoes = matriculas.map(m => ({
      escola_id: escolaId, registrado_por: user.id, data_matricula: dataStr, livro_id: m.livroId,
      consultor_id: consultorId, preco_original: m.desconto?.precoOriginal || m.precoVenda,
      preco_final: m.desconto?.precoFinal || m.precoVenda, desconto_tipo: m.desconto?.tipo || null,
      desconto_valor: m.desconto?.valor || null, taxa_matricula: taxaMatricula || null, mensalidade: mensalidade || null,
    }));
    try {
      const { error } = await supabase.from('matriculas').insert(insercoes);
      if (error) throw error;
      toast({ title: 'Sucesso!', description: `${insercoes.length} matrícula${insercoes.length > 1 ? 's' : ''} registrada${insercoes.length > 1 ? 's' : ''}!` });
      await fetchMatriculas();
      return { error: null };
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível registrar as matrículas.', variant: 'destructive' });
      return { error };
    }
  };

  const deleteMatricula = async (id: string) => {
    try {
      const { error } = await supabase.from('matriculas').delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Sucesso', description: 'Matrícula removida!' });
      await fetchMatriculas();
      return { error: null };
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível remover.', variant: 'destructive' });
      return { error };
    }
  };

  const updateMatriculaLivro = async (id: string, livroId: string) => {
    try {
      const { error } = await supabase.from('matriculas').update({ livro_id: livroId || null }).eq('id', id);
      if (error) throw error;
      toast({ title: 'Sucesso', description: 'Livro atualizado!' });
      await fetchMatriculas();
      return { error: null };
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível atualizar o livro.', variant: 'destructive' });
      return { error };
    }
  };

  const updateMatricula = async (id: string, updates: {
    escola_id?: string; livro_id?: string | null; data_matricula?: string; consultor_id?: string | null;
    preco_original?: number | null; preco_final?: number | null; desconto_tipo?: DescontoTipo | null;
    desconto_valor?: number | null; taxa_matricula?: number | null; mensalidade?: number | null;
    nome_aluno?: string | null; cpf_aluno?: string | null; data_nascimento_aluno?: string | null;
    nome_responsavel?: string | null;
  }) => {
    try {
      const { error } = await supabase.from('matriculas').update(updates as any).eq('id', id);
      if (error) throw error;
      toast({ title: 'Sucesso', description: 'Matrícula atualizada!' });
      await fetchMatriculas();
      return { error: null };
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível atualizar a matrícula.', variant: 'destructive' });
      return { error };
    }
  };

  const registrarPlaceholders = async (escolaId: string, quantidade: number) => {
    if (!user) {
      toast({ title: 'Erro', description: 'Você precisa estar logado.', variant: 'destructive' });
      return { error: new Error('Not authenticated') };
    }
    if (quantidade < 1 || quantidade > 100) {
      toast({ title: 'Atenção', description: 'Quantidade deve ser entre 1 e 100.', variant: 'destructive' });
      return { error: new Error('Invalid quantity') };
    }
    const dataStr = formatDateToLocalString(new Date());
    const insercoes = Array.from({ length: quantidade }, () => ({
      escola_id: escolaId,
      registrado_por: user.id,
      data_matricula: dataStr,
      is_placeholder: true,
    }));
    try {
      const { error } = await supabase.from('matriculas').insert(insercoes as any);
      if (error) throw error;
      toast({ title: 'Sucesso!', description: `${quantidade} matrícula${quantidade > 1 ? 's' : ''} placeholder${quantidade > 1 ? 's' : ''} registrada${quantidade > 1 ? 's' : ''}!` });
      await fetchMatriculas();
      return { error: null };
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível registrar os placeholders.', variant: 'destructive' });
      return { error };
    }
  };

  const preencherPlaceholder = async (id: string, dados: {
    livro_id: string;
    consultor_id: string;
    preco_original: number;
    preco_final: number;
    desconto_tipo?: string | null;
    desconto_valor?: number | null;
    taxa_matricula?: number | null;
    mensalidade?: number | null;
    nome_aluno?: string | null;
    cpf_aluno?: string | null;
    data_nascimento_aluno?: string | null;
    data_matricula?: string;
  }) => {
    try {
      const { error } = await supabase.from('matriculas').update({
        ...dados,
        is_placeholder: false,
      } as any).eq('id', id);
      if (error) throw error;
      toast({ title: 'Sucesso!', description: 'Matrícula preenchida com sucesso!' });
      await fetchMatriculas();
      return { error: null };
    } catch (error: any) {
      if (error?.code === '23505' && error?.message?.includes('cpf_aluno')) {
        toast({ title: 'Erro', description: 'CPF já cadastrado em outra matrícula.', variant: 'destructive' });
      } else {
        toast({ title: 'Erro', description: 'Não foi possível preencher a matrícula.', variant: 'destructive' });
      }
      return { error };
    }
  };

  useEffect(() => {
    fetchMatriculas();
    const channelName = `matriculas-realtime-${escolaId || escolaIds?.join('-') || 'all'}-${Math.random().toString(36).substr(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matriculas' }, () => fetchMatriculas())
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setTimeout(() => fetchMatriculas(), 2000);
        }
      });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchMatriculas();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      supabase.removeChannel(channel);
    };
  }, [escolaId, escolaIds?.join(',')]);

  return { matriculas, stats, loading, fetchMatriculas, registrarMatricula, registrarMatriculaIndividual, registrarMatriculasEmLote, registrarMatriculasEmMassa, deleteMatricula, updateMatriculaLivro, updateMatricula, registrarPlaceholders, preencherPlaceholder };
};
