import React, { createContext, useContext, useState, useCallback } from 'react';

type AppRole = 'admin' | 'franqueado' | 'consultor' | 'professor' | 'adm' | 'coordenador_pedagogico';

interface ImpersonationState {
  impersonatedRole: AppRole | null;
  impersonatedEscolaId: string | null;
  isImpersonating: boolean;
  startImpersonation: (role: AppRole, escolaId: string) => void;
  stopImpersonation: () => void;
}

const ImpersonationContext = createContext<ImpersonationState>({
  impersonatedRole: null,
  impersonatedEscolaId: null,
  isImpersonating: false,
  startImpersonation: () => {},
  stopImpersonation: () => {},
});

export const useImpersonation = () => useContext(ImpersonationContext);

export const ImpersonationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [impersonatedRole, setImpersonatedRole] = useState<AppRole | null>(null);
  const [impersonatedEscolaId, setImpersonatedEscolaId] = useState<string | null>(null);

  const isImpersonating = impersonatedRole !== null && impersonatedEscolaId !== null;

  const startImpersonation = useCallback((role: AppRole, escolaId: string) => {
    setImpersonatedRole(role);
    setImpersonatedEscolaId(escolaId);
  }, []);

  const stopImpersonation = useCallback(() => {
    setImpersonatedRole(null);
    setImpersonatedEscolaId(null);
  }, []);

  return (
    <ImpersonationContext.Provider value={{ impersonatedRole, impersonatedEscolaId, isImpersonating, startImpersonation, stopImpersonation }}>
      {children}
    </ImpersonationContext.Provider>
  );
};
