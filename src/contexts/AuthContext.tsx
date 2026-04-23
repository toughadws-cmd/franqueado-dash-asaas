import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { useImpersonation } from '@/contexts/ImpersonationContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type AppRole = 'admin' | 'franqueado' | 'consultor' | 'professor' | 'adm' | 'coordenador_pedagogico';

interface Profile {
  id: string;
  user_id: string;
  nome: string;
  email: string;
  escola_id: string | null;
  ativo: boolean;
  aprovado: boolean;
  avatar_url: string | null;
  avatar_prompt_version: number;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: AppRole[];
  escolaIds: string[];
  loading: boolean;
  dataLoaded: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, nome: string, escolaId?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (role: AppRole) => boolean;
  isAdmin: boolean;
  isFranqueado: boolean;
  isConsultor: boolean;
  isProfessor: boolean;
  isAdm: boolean;
  isCoordenadorPedagogico: boolean;
  isSuperAdmin: boolean;
  isApproved: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [escolaIds, setEscolaIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false);
  const { toast } = useToast();

  const fetchUserData = async (userId: string) => {
    setDataLoaded(false);
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (profileError && profileError.code !== 'PGRST116') {
        console.error('Error fetching profile:', profileError);
      }

      if (profileData) {
        setProfile(profileData as Profile);
      }

      const { data: rolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);

      if (rolesError) {
        console.error('Error fetching roles:', rolesError);
      }

      if (rolesData) {
        const newRoles = rolesData.map(r => r.role as AppRole);
        setRoles(prev => {
          const prevStr = JSON.stringify(prev);
          const newStr = JSON.stringify(newRoles);
          return prevStr === newStr ? prev : newRoles;
        });
      }

      const { data: escolasData, error: escolasError } = await supabase
        .from('usuario_escolas')
        .select('escola_id')
        .eq('user_id', userId);

      if (escolasError) {
        console.error('Error fetching user escolas:', escolasError);
      }

      if (escolasData) {
        const newIds = escolasData.map(e => e.escola_id).sort();
        setEscolaIds(prev => {
          const prevStr = JSON.stringify([...prev].sort());
          return prevStr === JSON.stringify(newIds) ? prev : newIds;
        });
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setDataLoaded(true);
    }
  };

  const refreshProfile = async () => {
    if (!user) return;
    await fetchUserData(user.id);
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        // For token refresh, only update session ref if token actually changed
        // This prevents unnecessary re-renders that cause the UI to "flash"
        if (event === 'TOKEN_REFRESHED') {
          setSession(prev => {
            if (prev?.access_token === newSession?.access_token) return prev;
            return newSession;
          });
          // user object hasn't changed on token refresh — skip setUser entirely
          return;
        }

        setSession(newSession);
        setUser(newSession?.user ?? null);

        // Defer Supabase calls with setTimeout
        if (newSession?.user) {
          // Only fetch data on sign-in or initial session, not on token refresh
          if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
            setTimeout(() => {
              fetchUserData(newSession.user.id);
            }, 0);
          }

          // Log login event for usage ranking
          if (event === 'SIGNED_IN') {
            setTimeout(async () => {
              try {
                const { data: userEscolas } = await supabase
                  .from('usuario_escolas')
                  .select('escola_id')
                  .eq('user_id', newSession.user.id);

                if (userEscolas && userEscolas.length > 0) {
                  const logs = userEscolas.map(ue => ({
                    user_id: newSession.user.id,
                    escola_id: ue.escola_id,
                  }));
                  await supabase.from('login_logs').insert(logs);
                }
              } catch (err) {
                console.error('Error logging login:', err);
              }
            }, 0);
          }
        } else {
          setProfile(null);
          setRoles([]);
          setEscolaIds([]);
          setDataLoaded(true);
        }
        
        setLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchUserData(session.user.id);
      }
      
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      
      if (error) {
        return { error };
      }
      
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signUp = async (email: string, password: string, nome: string, escolaId?: string) => {
    try {
      const redirectUrl = `${window.location.origin}/`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            nome,
          }
        }
      });

      if (error) {
        return { error };
      }

      // Create profile after signup
      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .insert({
            user_id: data.user.id,
            nome,
            email,
          });

        if (profileError) {
          console.error('Error creating profile:', profileError);
        }

        // Link user to selected escola
        if (escolaId) {
          const { error: escolaError } = await supabase
            .from('usuario_escolas')
            .insert({
              user_id: data.user.id,
              escola_id: escolaId,
            });

          if (escolaError) {
            console.error('Error linking user to escola:', escolaError);
          }
        }
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    setSession(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
    setEscolaIds([]);
    setDataLoaded(false);
    await supabase.auth.signOut();
  };

  const SUPER_ADMIN_EMAILS = ['gabriel@somosfive.com.br', 'aline@somosfive.com.br', 'nathalia@somosfive.com.br'];
  const realIsSuperAdmin = user?.email ? SUPER_ADMIN_EMAILS.includes(user.email.toLowerCase()) : false;

  // Impersonation overrides
  const { isImpersonating, impersonatedRole, impersonatedEscolaId } = useImpersonation();

  const effectiveRoles = useMemo(() => {
    if (realIsSuperAdmin && isImpersonating && impersonatedRole) {
      return [impersonatedRole];
    }
    return roles;
  }, [realIsSuperAdmin, isImpersonating, impersonatedRole, roles]);

  const effectiveEscolaIds = useMemo(() => {
    if (realIsSuperAdmin && isImpersonating && impersonatedEscolaId) {
      return [impersonatedEscolaId];
    }
    return escolaIds;
  }, [realIsSuperAdmin, isImpersonating, impersonatedEscolaId, escolaIds]);

  const hasRole = (role: AppRole) => effectiveRoles.includes(role);
  const isAdmin = hasRole('admin');
  const isFranqueado = hasRole('franqueado');
  const isConsultor = hasRole('consultor');
  const isProfessor = hasRole('professor');
  const isAdm = hasRole('adm');
  const isCoordenadorPedagogico = hasRole('coordenador_pedagogico');
  const isSuperAdmin = realIsSuperAdmin;
  const isApproved = isAdmin || isFranqueado || (profile?.aprovado ?? false);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        roles: effectiveRoles,
        escolaIds: effectiveEscolaIds,
        loading,
        dataLoaded,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        hasRole,
        isAdmin,
        isFranqueado,
        isConsultor,
        isProfessor,
        isAdm,
        isCoordenadorPedagogico,
        isSuperAdmin,
        isApproved,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
