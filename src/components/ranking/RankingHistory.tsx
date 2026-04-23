import { useEffect, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GraduationCap, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { playCelebrationSound } from '@/lib/sounds';
import { fireCelebrationConfetti } from '@/lib/confetti';

interface MatriculaRecente {
  id: string;
  escola_nome: string;
  data_matricula: string;
  created_at: string;
  isNew?: boolean;
}

export function RankingHistory() {
  const [matriculas, setMatriculas] = useState<MatriculaRecente[]>([]);
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const previousIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true);

  const fetchMatriculas = async () => {
    try {
      // Fetch more records to detect all new enrollments, but display only 20
      const { data: matriculasData, error: matriculasError } = await supabase
        .from('matriculas')
        .select('id, escola_id, data_matricula, created_at')
        .order('created_at', { ascending: false })
        .limit(100);

      if (matriculasError) throw matriculasError;

      const { data: escolasData, error: escolasError } = await supabase
        .from('escolas')
        .select('id, nome')
        .eq('ativa', true);

      if (escolasError) throw escolasError;

      const escolasMap = new Map(escolasData?.map(e => [e.id, e.nome]) || []);

      const matriculasComNome = (matriculasData || []).map(m => {
        const isNew = !isFirstLoadRef.current && !previousIdsRef.current.has(m.id);
        return {
          id: m.id,
          escola_nome: escolasMap.get(m.escola_id) || 'Escola',
          data_matricula: m.data_matricula,
          created_at: m.created_at,
          isNew,
        };
      });

      // Update previous IDs for next comparison
      previousIdsRef.current = new Set(matriculasData?.map(m => m.id) || []);
      isFirstLoadRef.current = false;

      // Only display the 20 most recent, but use all for detection
      setMatriculas(matriculasComNome.slice(0, 20));

      // Play sound, show celebration and remove isNew flag after animation completes
      const newItems = matriculasComNome.filter(m => m.isNew);
      if (newItems.length > 0) {
        if (soundEnabled) {
          playCelebrationSound();
        }
        fireCelebrationConfetti();
        
        setTimeout(() => {
          setMatriculas(prev => prev.map(m => ({ ...m, isNew: false })));
        }, 3000);
      }
    } catch (err) {
      console.error('Erro ao buscar histórico:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatriculas();

    const channel = supabase
      .channel('ranking-history-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matriculas',
        },
        (payload) => {
          console.log('História: Nova atualização recebida', payload);
          fetchMatriculas();
        }
      )
      .subscribe((status) => {
        console.log('História realtime status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const formatTimeAgo = (dateString: string) => {
    try {
      return formatDistanceToNow(parseISO(dateString), { 
        addSuffix: true, 
        locale: ptBR 
      });
    } catch {
      return '';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-primary" />
            Matrículas Recentes
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px] px-4 pb-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
            </div>
          ) : matriculas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <GraduationCap className="h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm">Nenhuma matrícula registrada</p>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              <div className="space-y-2">
                {matriculas.map((matricula, index) => (
                  <motion.div
                    key={matricula.id}
                    initial={{ opacity: 0, x: -20, height: 0 }}
                    animate={{ 
                      opacity: 1, 
                      x: 0, 
                      height: 'auto',
                    }}
                    exit={{ opacity: 0, x: 20, height: 0 }}
                    transition={{ 
                      duration: 0.3, 
                      delay: index * 0.03,
                      ease: [0.25, 0.46, 0.45, 0.94]
                    }}
                    layout
                  >
                    <motion.div 
                      className={`flex items-center gap-3 p-3 rounded-lg transition-colors relative overflow-hidden ${
                        matricula.isNew 
                          ? 'bg-primary/20 ring-2 ring-primary/50' 
                          : 'bg-muted/50 hover:bg-muted'
                      }`}
                      animate={matricula.isNew ? {
                        boxShadow: [
                          '0 0 0 0 hsl(var(--primary) / 0)',
                          '0 0 20px 4px hsl(var(--primary) / 0.4)',
                          '0 0 0 0 hsl(var(--primary) / 0)',
                        ],
                      } : {}}
                      transition={matricula.isNew ? {
                        duration: 1.5,
                        repeat: 2,
                        ease: 'easeInOut',
                      } : {}}
                    >
                      {matricula.isNew && (
                        <motion.div
                          className="absolute inset-0 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent"
                          initial={{ x: '-100%' }}
                          animate={{ x: '200%' }}
                          transition={{
                            duration: 1,
                            repeat: 2,
                            ease: 'easeInOut',
                          }}
                        />
                      )}
                      <motion.div 
                        className={`flex h-8 w-8 items-center justify-center rounded-full ${
                          matricula.isNew ? 'bg-primary text-primary-foreground' : 'bg-primary/10'
                        }`}
                        animate={matricula.isNew ? {
                          scale: [1, 1.2, 1],
                        } : {}}
                        transition={matricula.isNew ? {
                          duration: 0.6,
                          repeat: 3,
                          ease: 'easeInOut',
                        } : {}}
                      >
                        <GraduationCap className={`h-4 w-4 ${matricula.isNew ? '' : 'text-primary'}`} />
                      </motion.div>
                      <div className="flex-1 min-w-0 relative z-10">
                        <p className="text-sm font-medium truncate">
                          {matricula.isNew && (
                            <motion.span
                              className="inline-block mr-1 px-1.5 py-0.5 text-xs font-bold bg-primary text-primary-foreground rounded"
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                            >
                              NOVA
                            </motion.span>
                          )}
                          Matrícula em <span className="text-primary font-semibold">{matricula.escola_nome}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatTimeAgo(matricula.created_at)}
                        </p>
                      </div>
                    </motion.div>
                  </motion.div>
                ))}
              </div>
            </AnimatePresence>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
