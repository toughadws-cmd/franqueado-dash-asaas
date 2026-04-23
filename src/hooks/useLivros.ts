import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Livro {
  id: string;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  preco_custo: number | null;
  created_at: string;
  updated_at: string;
}

export const useLivros = () => {
  const [livros, setLivros] = useState<Livro[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchLivros = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('livros')
        .select('*')
        .order('nome', { ascending: true });

      if (error) throw error;
      setLivros(data || []);
    } catch (error) {
      console.error('Error fetching livros:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar os livros.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const createLivro = async (nome: string, descricao?: string) => {
    try {
      const { error } = await supabase.from('livros').insert({ nome, descricao });
      if (error) throw error;
      toast({ title: 'Sucesso', description: 'Livro criado!' });
      await fetchLivros();
      return { error: null };
    } catch (error) {
      console.error('Error creating livro:', error);
      toast({ title: 'Erro', description: 'Não foi possível criar o livro.', variant: 'destructive' });
      return { error };
    }
  };

  const updateLivro = async (id: string, data: Partial<Pick<Livro, 'nome' | 'descricao' | 'ativo' | 'preco_custo'>>) => {
    try {
      const { error } = await supabase.from('livros').update(data).eq('id', id);
      if (error) throw error;
      toast({ title: 'Sucesso', description: 'Livro atualizado!' });
      await fetchLivros();
      return { error: null };
    } catch (error) {
      console.error('Error updating livro:', error);
      toast({ title: 'Erro', description: 'Não foi possível atualizar o livro.', variant: 'destructive' });
      return { error };
    }
  };

  const deleteLivro = async (id: string) => {
    try {
      const { error } = await supabase.from('livros').delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Sucesso', description: 'Livro removido!' });
      await fetchLivros();
      return { error: null };
    } catch (error) {
      console.error('Error deleting livro:', error);
      toast({ title: 'Erro', description: 'Não foi possível remover o livro.', variant: 'destructive' });
      return { error };
    }
  };

  useEffect(() => {
    fetchLivros();

    const channel = supabase
      .channel('livros-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'livros' },
        () => fetchLivros()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { livros, loading, fetchLivros, createLivro, updateLivro, deleteLivro };
};
