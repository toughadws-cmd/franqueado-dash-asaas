import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export interface LojaProduto {
  id: string;
  nome: string;
  descricao: string | null;
  imagem_url: string | null;
  pontos_custo: number;
  estoque: number | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface LojaResgate {
  id: string;
  user_id: string;
  produto_id: string;
  pontos_gastos: number;
  status: 'pendente' | 'enviado' | 'cancelado';
  created_at: string;
  updated_at: string;
  produto_nome?: string;
  user_nome?: string;
}

export function useLojaProdutos() {
  const [produtos, setProdutos] = useState<LojaProduto[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchProdutos = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('loja_produtos')
      .select('*')
      .order('created_at', { ascending: false }) as any;
    if (data) setProdutos(data);
    if (error) console.error('Error fetching produtos:', error);
    setLoading(false);
  }, []);

  const createProduto = async (produto: {
    nome: string;
    descricao?: string;
    imagem_url?: string;
    pontos_custo: number;
    estoque?: number;
  }) => {
    const { error } = await supabase.from('loja_produtos').insert(produto as any);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível criar o produto.', variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Sucesso', description: 'Produto criado!' });
    await fetchProdutos();
    return { error: null };
  };

  const updateProduto = async (id: string, updates: Partial<LojaProduto>) => {
    const { error } = await supabase.from('loja_produtos').update(updates as any).eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível atualizar.', variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Sucesso', description: 'Produto atualizado!' });
    await fetchProdutos();
    return { error: null };
  };

  const deleteProduto = async (id: string) => {
    const { error } = await supabase.from('loja_produtos').delete().eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível excluir.', variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Sucesso', description: 'Produto removido!' });
    await fetchProdutos();
    return { error: null };
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${crypto.randomUUID()}.${fileExt}`;
    const { error } = await supabase.storage.from('produtos').upload(fileName, file);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível enviar a imagem.', variant: 'destructive' });
      return null;
    }
    const { data } = supabase.storage.from('produtos').getPublicUrl(fileName);
    return data.publicUrl;
  };

  useEffect(() => {
    fetchProdutos();
  }, [fetchProdutos]);

  return { produtos, loading, fetchProdutos, createProduto, updateProduto, deleteProduto, uploadImage };
}

export function useLojaResgates() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [resgates, setResgates] = useState<LojaResgate[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchResgates = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('loja_resgates')
      .select('*')
      .order('created_at', { ascending: false }) as any;

    if (data) {
      // Enrich with product names
      const produtoIds = [...new Set(data.map((r: any) => r.produto_id))];
      const { data: produtos } = await supabase
        .from('loja_produtos')
        .select('id, nome') as any;
      const prodMap = new Map((produtos || []).map((p: any) => [p.id, p.nome]));

      // Enrich with user names
      const userIds = [...new Set(data.map((r: any) => r.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, nome')
        .in('user_id', userIds as string[]);
      const userMap = new Map((profiles || []).map((p) => [p.user_id, p.nome]));

      setResgates(data.map((r: any) => ({
        ...r,
        produto_nome: prodMap.get(r.produto_id) || 'Produto removido',
        user_nome: userMap.get(r.user_id) || 'Desconhecido',
      })));
    }
    setLoading(false);
  }, []);

  const resgatarProduto = async (produtoId: string, pontosCusto: number) => {
    if (!user) return { error: new Error('Not authenticated') };

    // Insert resgate
    const { error } = await supabase.from('loja_resgates').insert({
      user_id: user.id,
      produto_id: produtoId,
      pontos_gastos: pontosCusto,
    } as any);

    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível resgatar o produto.', variant: 'destructive' });
      return { error };
    }

    // Also log in pontos_log as 'resgate' (negative points)
    const now = new Date();
    const semestre = now.getMonth() < 6 ? 1 : 2;
    await supabase.from('franqueado_pontos_log').insert({
      user_id: user.id,
      pontos: -pontosCusto,
      tipo: 'resgate',
      semestre,
      ano: now.getFullYear(),
    } as any);

    toast({ title: 'Resgatado!', description: 'Produto resgatado com sucesso. Aguarde o envio!' });
    await fetchResgates();
    return { error: null };
  };

  const updateResgateStatus = async (id: string, status: 'enviado' | 'cancelado') => {
    const { error } = await supabase
      .from('loja_resgates')
      .update({ status } as any)
      .eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível atualizar.', variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Sucesso', description: `Resgate marcado como ${status}.` });
    await fetchResgates();
    return { error: null };
  };

  useEffect(() => {
    fetchResgates();
  }, [fetchResgates]);

  return { resgates, loading, fetchResgates, resgatarProduto, updateResgateStatus };
}
