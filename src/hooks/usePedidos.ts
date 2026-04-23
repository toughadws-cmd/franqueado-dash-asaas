import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export interface PedidoProduto {
  id: string;
  nome: string;
  descricao: string | null;
  imagem_url: string | null;
  preco: number;
  estoque: number | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Pedido {
  id: string;
  user_id: string;
  escola_id: string | null;
  produto_id: string;
  quantidade: number;
  preco_unitario: number;
  preco_total: number;
  status: 'pendente' | 'aprovado' | 'enviado' | 'entregue' | 'cancelado';
  observacoes: string | null;
  created_at: string;
  updated_at: string;
  produto_nome?: string;
  produto_imagem?: string | null;
  user_nome?: string;
  escola_nome?: string;
}

export function usePedidosProdutos() {
  const [produtos, setProdutos] = useState<PedidoProduto[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchProdutos = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('pedidos_produtos')
      .select('*')
      .order('created_at', { ascending: false }) as any;
    if (data) setProdutos(data);
    if (error) console.error('Error fetching pedidos_produtos:', error);
    setLoading(false);
  }, []);

  const createProduto = async (produto: {
    nome: string;
    descricao?: string;
    imagem_url?: string;
    preco: number;
    estoque?: number;
  }) => {
    const { error } = await supabase.from('pedidos_produtos').insert(produto as any);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível criar o produto.', variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Sucesso', description: 'Produto criado!' });
    await fetchProdutos();
    return { error: null };
  };

  const updateProduto = async (id: string, updates: Partial<PedidoProduto>) => {
    const { error } = await supabase.from('pedidos_produtos').update(updates as any).eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível atualizar.', variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Sucesso', description: 'Produto atualizado!' });
    await fetchProdutos();
    return { error: null };
  };

  const deleteProduto = async (id: string) => {
    const { error } = await supabase.from('pedidos_produtos').delete().eq('id', id);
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
    const fileName = `pedidos/${crypto.randomUUID()}.${fileExt}`;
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

export function usePedidos() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPedidos = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('pedidos')
      .select('*')
      .order('created_at', { ascending: false }) as any;

    if (data) {
      // Enrich with product info
      const produtoIds = [...new Set(data.map((r: any) => r.produto_id))];
      const { data: produtos } = await supabase
        .from('pedidos_produtos')
        .select('id, nome, imagem_url') as any;
      const prodMap = new Map((produtos || []).map((p: any) => [p.id, p]));

      // Enrich with user names
      const userIds = [...new Set(data.map((r: any) => r.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, nome')
        .in('user_id', userIds as string[]);
      const userMap = new Map((profiles || []).map((p) => [p.user_id, p.nome]));

      // Enrich with escola names
      const escolaIds = [...new Set(data.filter((r: any) => r.escola_id).map((r: any) => r.escola_id))];
      let escolaMap = new Map<string, string>();
      if (escolaIds.length > 0) {
        const { data: escolas } = await supabase
          .from('escolas')
          .select('id, nome')
          .in('id', escolaIds as string[]);
        escolaMap = new Map((escolas || []).map((e) => [e.id, e.nome]));
      }

      setPedidos(data.map((r: any) => {
        const prod: any = prodMap.get(r.produto_id);
        return {
          ...r,
          produto_nome: prod?.nome || 'Produto removido',
          produto_imagem: prod?.imagem_url || null,
          user_nome: userMap.get(r.user_id) || 'Desconhecido',
          escola_nome: r.escola_id ? escolaMap.get(r.escola_id) || '' : '',
        };
      }));
    }
    setLoading(false);
  }, []);

  const criarPedido = async (produtoId: string, precoUnitario: number, quantidade: number, observacoes?: string) => {
    if (!user) return { error: new Error('Not authenticated') };

    const escolaId = profile?.escola_id || null;

    const { error } = await supabase.from('pedidos').insert({
      user_id: user.id,
      produto_id: produtoId,
      quantidade,
      preco_unitario: precoUnitario,
      preco_total: precoUnitario * quantidade,
      escola_id: escolaId,
      observacoes: observacoes || null,
    } as any);

    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível registrar o pedido.', variant: 'destructive' });
      return { error };
    }

    toast({ title: 'Pedido registrado!', description: 'Seu pedido foi enviado com sucesso.' });
    await fetchPedidos();
    return { error: null };
  };

  const updatePedidoStatus = async (id: string, status: Pedido['status']) => {
    const { error } = await supabase
      .from('pedidos')
      .update({ status } as any)
      .eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: 'Não foi possível atualizar.', variant: 'destructive' });
      return { error };
    }
    toast({ title: 'Sucesso', description: `Pedido marcado como ${status}.` });
    await fetchPedidos();
    return { error: null };
  };

  useEffect(() => {
    fetchPedidos();
  }, [fetchPedidos]);

  return { pedidos, loading, fetchPedidos, criarPedido, updatePedidoStatus };
}
