import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface EscolaModulo {
  id: string;
  escola_id: string;
  modulo: string;
  ativo: boolean;
}

interface UsuarioModulo {
  id: string;
  user_id: string;
  modulo: string;
  ativo: boolean;
}

export const useEscolaModulos = () => {
  const { user, escolaIds, isAdmin, isFranqueado, isApproved } = useAuth();
  const [modulos, setModulos] = useState<EscolaModulo[]>([]);
  const [usuarioModulos, setUsuarioModulos] = useState<UsuarioModulo[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchModulos = async () => {
    try {
      setLoading(true);
      const [escolaRes, userRes] = await Promise.all([
        supabase.from('escola_modulos').select('*'),
        user ? supabase.from('usuario_modulos').select('*').eq('user_id', user.id) : Promise.resolve({ data: [], error: null }),
      ]);

      if (escolaRes.error) throw escolaRes.error;
      setModulos(escolaRes.data || []);
      setUsuarioModulos((userRes.data as any) || []);
    } catch (error) {
      console.error('Error fetching modulos:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchModulos();
    else {
      setModulos([]);
      setUsuarioModulos([]);
      setLoading(false);
    }
  }, [user]);

  const hasModulo = (modulo: string): boolean => {
    if (isAdmin) return true;

    // Franqueados: check escola-level only
    if (isFranqueado) {
      return modulos.some(
        (m) => m.modulo === modulo && m.ativo && escolaIds.includes(m.escola_id)
      );
    }

    // Usuários não aprovados não podem acessar módulos
    if (!isApproved) return false;

    // Collaborators: user-level override takes priority (grant OR deny)
    const userOverride = usuarioModulos.find((m) => m.modulo === modulo);
    if (userOverride) return userOverride.ativo;

    // Fallback: escola-level default
    return modulos.some(
      (m) => m.modulo === modulo && m.ativo && escolaIds.includes(m.escola_id)
    );
  };

  const isModuloAtivo = (escolaId: string, modulo: string): boolean => {
    return modulos.some(
      (m) => m.escola_id === escolaId && m.modulo === modulo && m.ativo
    );
  };

  const toggleModulo = async (escolaId: string, modulo: string, ativo: boolean) => {
    try {
      const existing = modulos.find(
        (m) => m.escola_id === escolaId && m.modulo === modulo
      );

      if (existing) {
        const { error } = await supabase
          .from('escola_modulos')
          .update({ ativo, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('escola_modulos')
          .insert({ escola_id: escolaId, modulo, ativo });
        if (error) throw error;
      }

      await fetchModulos();
    } catch (error) {
      console.error('Error toggling modulo:', error);
      throw error;
    }
  };

  const getUserModuloAtivo = (userId: string, modulo: string): boolean | null => {
    const record = usuarioModulos.find((m) => m.user_id === userId && m.modulo === modulo);
    return record ? record.ativo : null;
  };

  const fetchUserModulos = async (userId: string): Promise<UsuarioModulo[]> => {
    const { data, error } = await supabase
      .from('usuario_modulos')
      .select('*')
      .eq('user_id', userId);
    if (error) throw error;
    return (data as any) || [];
  };

  const setUserModulo = async (userId: string, modulo: string, ativo: boolean) => {
    const { data: existing } = await supabase
      .from('usuario_modulos')
      .select('id')
      .eq('user_id', userId)
      .eq('modulo', modulo)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('usuario_modulos')
        .update({ ativo } as any)
        .eq('id', existing.id);
    } else {
      await supabase
        .from('usuario_modulos')
        .insert({ user_id: userId, modulo, ativo } as any);
    }
  };

  const hasPermissao = (permissao: string): boolean => {
    if (isAdmin || isFranqueado) return true;
    const record = usuarioModulos.find((m) => m.modulo === permissao);
    return record ? record.ativo : false;
  };

  return { modulos, usuarioModulos, loading, hasModulo, hasPermissao, isModuloAtivo, toggleModulo, refetch: fetchModulos, getUserModuloAtivo, fetchUserModulos, setUserModulo };
};
