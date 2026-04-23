import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface UsuarioEscola {
  id: string;
  user_id: string;
  escola_id: string;
  created_at: string;
}

export const useUsuarioEscolas = (userId?: string) => {
  const [escolaIds, setEscolaIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchUsuarioEscolas = async () => {
    if (!userId) {
      setEscolaIds([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('usuario_escolas')
        .select('escola_id')
        .eq('user_id', userId);

      if (error) throw error;
      setEscolaIds(data?.map(ue => ue.escola_id) || []);
    } catch (error) {
      console.error('Error fetching usuario_escolas:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateUsuarioEscolas = async (userId: string, newEscolaIds: string[]) => {
    try {
      // Delete existing associations
      const { error: deleteError } = await supabase
        .from('usuario_escolas')
        .delete()
        .eq('user_id', userId);

      if (deleteError) throw deleteError;

      // Insert new associations
      if (newEscolaIds.length > 0) {
        const inserts = newEscolaIds.map(escolaId => ({
          user_id: userId,
          escola_id: escolaId,
        }));

        const { error: insertError } = await supabase
          .from('usuario_escolas')
          .insert(inserts);

        if (insertError) throw insertError;
      }

      toast({
        title: 'Sucesso',
        description: 'Escolas vinculadas atualizadas com sucesso!',
      });

      return { error: null };
    } catch (error) {
      console.error('Error updating usuario_escolas:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível atualizar as escolas vinculadas.',
        variant: 'destructive',
      });
      return { error };
    }
  };

  const getEscolasForUser = async (targetUserId: string): Promise<string[]> => {
    try {
      const { data, error } = await supabase
        .from('usuario_escolas')
        .select('escola_id')
        .eq('user_id', targetUserId);

      if (error) throw error;
      return data?.map(ue => ue.escola_id) || [];
    } catch (error) {
      console.error('Error fetching escolas for user:', error);
      return [];
    }
  };

  useEffect(() => {
    fetchUsuarioEscolas();
  }, [userId]);

  return {
    escolaIds,
    loading,
    fetchUsuarioEscolas,
    updateUsuarioEscolas,
    getEscolasForUser,
  };
};
