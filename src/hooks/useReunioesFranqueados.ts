import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface Reuniao {
  id: string;
  franqueado_user_id: string;
  escola_id: string | null;
  data_reuniao: string;
  horario: string;
  assunto: string;
  status: 'agendada' | 'realizada' | 'cancelada';
  feedback: string | null;
  nps_token: string;
  nps_nota: number | null;
  nps_respondido_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CreateReuniaoData {
  franqueado_user_id: string;
  escola_id?: string | null;
  data_reuniao: string;
  horario: string;
  assunto: string;
}

export const useReunioesFranqueados = () => {
  const [reunioes, setReunioes] = useState<Reuniao[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReunioes = useCallback(async () => {
    const { data, error } = await supabase
      .from('reunioes_franqueados')
      .select('*')
      .order('data_reuniao', { ascending: true })
      .order('horario', { ascending: true });

    if (error) {
      console.error('Error fetching reunioes:', error);
      return;
    }
    setReunioes((data as unknown as Reuniao[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchReunioes();

    const channel = supabase
      .channel('reunioes-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reunioes_franqueados' }, () => {
        fetchReunioes();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchReunioes]);

  const createReuniao = async (data: CreateReuniaoData, createdBy: string) => {
    const { error } = await supabase
      .from('reunioes_franqueados')
      .insert({
        ...data,
        created_by: createdBy,
      } as any);

    if (error) {
      toast.error('Erro ao agendar reunião');
      console.error(error);
      return false;
    }
    toast.success('Reunião agendada com sucesso!');
    return true;
  };

  const updateReuniao = async (id: string, updates: Partial<Reuniao>) => {
    const { error } = await supabase
      .from('reunioes_franqueados')
      .update(updates as any)
      .eq('id', id);

    if (error) {
      toast.error('Erro ao atualizar reunião');
      console.error(error);
      return false;
    }
    toast.success('Reunião atualizada!');
    return true;
  };

  const deleteReuniao = async (id: string) => {
    const { error } = await supabase
      .from('reunioes_franqueados')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error('Erro ao excluir reunião');
      console.error(error);
      return false;
    }
    toast.success('Reunião excluída!');
    return true;
  };

  return { reunioes, loading, createReuniao, updateReuniao, deleteReuniao, refetch: fetchReunioes };
};
