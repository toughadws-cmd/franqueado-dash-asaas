import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export interface Treinamento {
  id: string;
  titulo: string;
  descricao: string | null;
  setor: string;
  data_treinamento: string;
  horario: string;
  duracao_minutos: number;
  created_by: string;
  created_at: string;
}

export interface TreinamentoPresenca {
  id: string;
  treinamento_id: string;
  user_id: string;
  escola_id: string;
  created_by: string | null;
  created_at: string;
}

export interface TreinamentoConfirmacao {
  id: string;
  treinamento_id: string;
  user_id: string;
  confirmado: boolean;
  created_at: string;
}

export interface CreateTreinamentoData {
  titulo: string;
  descricao?: string;
  setor: string;
  data_treinamento: string;
  horario: string;
  duracao_minutos?: number;
  tipo?: string;
  escola_ids?: string[];
}

const SETOR_ROLES: Record<string, string[]> = {
  comercial: ['consultor'],
  pedagogico: ['professor', 'coordenador_pedagogico'],
  gestao: ['adm'],
  administrativo: ['adm', 'franqueado'],
  marketing: ['franqueado', 'consultor', 'adm', 'professor', 'coordenador_pedagogico'],
};

export function useTreinamentos() {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const [treinamentos, setTreinamentos] = useState<Treinamento[]>([]);
  const [presencas, setPresencas] = useState<TreinamentoPresenca[]>([]);
  const [confirmacoes, setConfirmacoes] = useState<TreinamentoConfirmacao[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTreinamentos = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('treinamentos')
      .select('*')
      .order('data_treinamento', { ascending: false }) as any;
    if (data) setTreinamentos(data);
    setLoading(false);
  }, []);

  const fetchPresencas = useCallback(async (treinamentoId?: string) => {
    let query = supabase.from('treinamento_presencas').select('*') as any;
    if (treinamentoId) query = query.eq('treinamento_id', treinamentoId);
    const { data } = await query;
    if (data) setPresencas(data);
  }, []);

  const fetchConfirmacoes = useCallback(async (treinamentoId?: string) => {
    let query = supabase.from('treinamento_confirmacoes').select('*') as any;
    if (treinamentoId) query = query.eq('treinamento_id', treinamentoId);
    const { data } = await query;
    if (data) setConfirmacoes(data);
  }, []);

  useEffect(() => {
    fetchTreinamentos();
  }, [fetchTreinamentos]);

  const createTreinamento = async (data: CreateTreinamentoData) => {
    if (!user) return false;
    const { error } = await supabase.from('treinamentos').insert({
      ...data,
      created_by: user.id,
    } as any);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return false;
    }
    toast({ title: 'Treinamento criado com sucesso' });
    await fetchTreinamentos();
    return true;
  };

  const deleteTreinamento = async (id: string) => {
    const { error } = await supabase.from('treinamentos').delete().eq('id', id) as any;
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return false;
    }
    await fetchTreinamentos();
    return true;
  };

  const savePresencas = async (treinamentoId: string, userEscolas: { user_id: string; escola_id: string }[]) => {
    if (!user) return false;

    // Deduplicate by user_id to avoid unique constraint violation
    const uniqueMap = new Map<string, { user_id: string; escola_id: string }>();
    for (const ue of userEscolas) {
      if (!uniqueMap.has(ue.user_id)) uniqueMap.set(ue.user_id, ue);
    }
    const unique = Array.from(uniqueMap.values());

    // Upsert selected presencas
    if (unique.length > 0) {
      const rows = unique.map(ue => ({
        treinamento_id: treinamentoId,
        user_id: ue.user_id,
        escola_id: ue.escola_id,
        created_by: user.id,
      }));
      const { error } = await supabase.from('treinamento_presencas')
        .upsert(rows as any, { onConflict: 'treinamento_id,user_id' }) as any;
      if (error) {
        toast({ title: 'Erro', description: error.message, variant: 'destructive' });
        return false;
      }
    }

    // Remove deselected presencas
    const selectedIds = unique.map(u => u.user_id);
    if (selectedIds.length > 0) {
      await supabase.from('treinamento_presencas')
        .delete()
        .eq('treinamento_id', treinamentoId)
        .not('user_id', 'in', `(${selectedIds.join(',')})`) as any;
    } else {
      await supabase.from('treinamento_presencas')
        .delete()
        .eq('treinamento_id', treinamentoId) as any;
    }

    // Delete old treinamento points for this treinamento (handles re-saves)
    await supabase
      .from('franqueado_pontos_log')
      .delete()
      .eq('matricula_id', treinamentoId)
      .eq('tipo', 'treinamento') as any;

    // Award points: +5 per individual attendee, grouped by escola
    const escolasPresentes = [...new Set(unique.map(ue => ue.escola_id))];
    
    // Get treinamento title for notification
    const treinamentoData = treinamentos.find(t => t.id === treinamentoId);
    const treinamentoTitulo = treinamentoData?.titulo || 'Treinamento';

    // Get attendee names for notification
    const { data: allProfiles } = await supabase
      .from('profiles')
      .select('user_id, nome') as any;
    const profileMap = new Map((allProfiles || []).map((p: any) => [p.user_id, p.nome]));

    for (const escolaId of escolasPresentes) {
      const attendeesThisEscola = unique.filter(ue => ue.escola_id === escolaId);
      const totalPontos = attendeesThisEscola.length * 5;

      // Find franqueado of this escola
      const { data: franqueadoRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'franqueado') as any;

      if (franqueadoRoles) {
        const franqueadoIds = franqueadoRoles.map((r: any) => r.user_id);
        const { data: escolaUsers } = await supabase
          .from('usuario_escolas')
          .select('user_id')
          .eq('escola_id', escolaId)
          .in('user_id', franqueadoIds) as any;

        if (escolaUsers && escolaUsers.length > 0) {
          const franqueadoId = escolaUsers[0].user_id;
          const now = new Date();

          // Insert points log
          const { data: logEntry } = await supabase.from('franqueado_pontos_log').insert({
            user_id: franqueadoId,
            escola_id: escolaId,
            matricula_id: treinamentoId,
            pontos: totalPontos,
            tipo: 'treinamento',
            semestre: now.getMonth() < 6 ? 1 : 2,
            ano: now.getFullYear(),
          } as any).select('id').single() as any;

          // Insert notification for celebration popup
          if (logEntry) {
            const attendeeNames = attendeesThisEscola
              .map(a => profileMap.get(a.user_id) || 'Colaborador')
              .join(', ');

            await supabase.from('pontos_doacoes').insert({
              pontos_log_id: logEntry.id,
              user_id: franqueadoId,
              pontos: totalPontos,
              titulo: `Presença no treinamento "${treinamentoTitulo}" — Colaboradores: ${attendeeNames}`,
              vista: false,
            } as any);
          }
        }
      }
    }

    toast({ title: 'Presenças salvas com sucesso' });
    await fetchPresencas(treinamentoId);
    return true;
  };

  const confirmPresenca = async (treinamentoId: string, confirmado: boolean) => {
    if (!user) return false;
    const { error } = await supabase.from('treinamento_confirmacoes').upsert({
      treinamento_id: treinamentoId,
      user_id: user.id,
      confirmado,
    } as any, { onConflict: 'treinamento_id,user_id' }) as any;
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return false;
    }
    return true;
  };

  const getSetorRoles = (setor: string) => SETOR_ROLES[setor] || [];

  return {
    treinamentos,
    presencas,
    confirmacoes,
    loading,
    fetchTreinamentos,
    fetchPresencas,
    fetchConfirmacoes,
    createTreinamento,
    deleteTreinamento,
    savePresencas,
    confirmPresenca,
    getSetorRoles,
  };
}
