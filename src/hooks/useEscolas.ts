import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Escola {
  id: string;
  nome: string;
  endereco: string | null;
  telefone: string | null;
  email: string | null;
  estado: string | null;
  regiao: string | null;
  ativa: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateEscolaData {
  nome: string;
  endereco?: string;
  telefone?: string;
  email?: string;
  estado?: string;
  regiao?: string;
}

export const useEscolas = () => {
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchEscolas = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('escolas')
        .select('*')
        .order('nome');

      if (error) throw error;

      setEscolas(data as Escola[]);
    } catch (error) {
      console.error('Error fetching escolas:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar as escolas.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const createEscola = async (data: CreateEscolaData) => {
    try {
      const { error } = await supabase.from('escolas').insert(data);

      if (error) throw error;

      toast({
        title: 'Sucesso',
        description: 'Escola cadastrada com sucesso!',
      });

      await fetchEscolas();
      return { error: null };
    } catch (error) {
      console.error('Error creating escola:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível cadastrar a escola.',
        variant: 'destructive',
      });
      return { error };
    }
  };

  const updateEscola = async (id: string, data: Partial<CreateEscolaData & { ativa: boolean }>) => {
    try {
      const { error } = await supabase
        .from('escolas')
        .update(data)
        .eq('id', id);

      if (error) throw error;

      toast({
        title: 'Sucesso',
        description: 'Escola atualizada com sucesso!',
      });

      await fetchEscolas();
      return { error: null };
    } catch (error) {
      console.error('Error updating escola:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível atualizar a escola.',
        variant: 'destructive',
      });
      return { error };
    }
  };

  const deleteEscola = async (id: string) => {
    try {
      const { error } = await supabase
        .from('escolas')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: 'Sucesso',
        description: 'Escola removida com sucesso!',
      });

      await fetchEscolas();
      return { error: null };
    } catch (error) {
      console.error('Error deleting escola:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível remover a escola.',
        variant: 'destructive',
      });
      return { error };
    }
  };

  useEffect(() => {
    fetchEscolas();

    const channel = supabase
      .channel('escolas-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'escolas' },
        () => fetchEscolas()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return {
    escolas,
    loading,
    fetchEscolas,
    createEscola,
    updateEscola,
    deleteEscola,
  };
};
