import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface Empresa {
  id: string;
  nome: string;
  cnpj: string | null;
  email: string | null;
  telefone: string | null;
  endereco: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface SistemaFiveContextType {
  empresas: Empresa[];
  empresaSelecionada: Empresa | null;
  setEmpresaSelecionadaId: (id: string) => void;
  loading: boolean;
  refreshEmpresas: () => Promise<void>;
}

const SistemaFiveContext = createContext<SistemaFiveContextType | undefined>(undefined);

export const useSistemaFive = () => {
  const ctx = useContext(SistemaFiveContext);
  if (!ctx) throw new Error('useSistemaFive must be used within SistemaFiveProvider');
  return ctx;
};

export const SistemaFiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaSelecionadaId, setEmpresaSelecionadaId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const fetchEmpresas = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('sf_empresas')
      .select('*')
      .order('nome');
    if (data) {
      setEmpresas(data as Empresa[]);
      if (!empresaSelecionadaId && data.length > 0) {
        setEmpresaSelecionadaId(data[0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => { fetchEmpresas(); }, [user]);

  const empresaSelecionada = empresas.find(e => e.id === empresaSelecionadaId) || null;

  return (
    <SistemaFiveContext.Provider value={{
      empresas,
      empresaSelecionada,
      setEmpresaSelecionadaId,
      loading,
      refreshEmpresas: fetchEmpresas,
    }}>
      {children}
    </SistemaFiveContext.Provider>
  );
};
