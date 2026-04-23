import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GraduationCap, Bell } from 'lucide-react';
import { format, addDays, isEqual } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const SETOR_ROLES: Record<string, string[]> = {
  comercial: ['consultor'],
  pedagogico: ['professor', 'coordenador_pedagogico'],
  gestao: ['adm'],
  administrativo: ['adm', 'franqueado'],
  marketing: ['franqueado', 'consultor', 'adm', 'professor', 'coordenador_pedagogico'],
};

const SETOR_LABELS: Record<string, string> = {
  comercial: 'Comercial',
  pedagogico: 'Pedagógico',
  administrativo: 'Administrativo',
  gestao: 'Gestão',
  marketing: 'Marketing',
};

interface PendingTreinamento {
  id: string;
  titulo: string;
  setor: string;
  data_treinamento: string;
  horario: string;
  type: 'confirm' | 'reminder';
}

export function TreinamentoNotification() {
  const { user, roles, loading, dataLoaded } = useAuth();
  const [pending, setPending] = useState<PendingTreinamento[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user || loading || !dataLoaded || roles.length === 0) return;

    const checkNotifications = async () => {
      const today = new Date();
      const todayStr = format(today, 'yyyy-MM-dd');
      const tomorrowStr = format(addDays(today, 1), 'yyyy-MM-dd');

      // Find setores for user's roles
      const userSetores = Object.entries(SETOR_ROLES)
        .filter(([_, setorRoles]) => setorRoles.some(r => roles.includes(r as any)))
        .map(([setor]) => setor);

      if (userSetores.length === 0) return;

      // Fetch user's escola ids for filtering specific trainings
      const { data: userEscolas } = await supabase
        .from('usuario_escolas')
        .select('escola_id')
        .eq('user_id', user.id) as any;
      const userEscolaIds = (userEscolas || []).map((ue: any) => ue.escola_id);

      // Fetch future treinamentos for user's setores
      const { data: treinamentos } = await supabase
        .from('treinamentos')
        .select('*')
        .in('setor', userSetores)
        .gte('data_treinamento', todayStr)
        .order('data_treinamento') as any;

      if (!treinamentos || treinamentos.length === 0) return;

      // Filter out specific trainings that don't target user's escolas
      const filteredTreinamentos = treinamentos.filter((t: any) => {
        if (!t.tipo || t.tipo === 'geral') return true;
        if (t.tipo === 'especifico' && t.escola_ids) {
          return t.escola_ids.some((id: string) => userEscolaIds.includes(id));
        }
        return true;
      });

      // Fetch user's existing confirmations
      const { data: confirmacoes } = await supabase
        .from('treinamento_confirmacoes')
        .select('treinamento_id')
        .eq('user_id', user.id) as any;

      const confirmedIds = new Set((confirmacoes || []).map((c: any) => c.treinamento_id));

      const notifications: PendingTreinamento[] = [];

      filteredTreinamentos.forEach((t: any) => {
        // Reminder: training is tomorrow
        if (t.data_treinamento === tomorrowStr) {
          notifications.push({ ...t, type: 'reminder' });
        }
        // Confirmation: not yet confirmed and training is in the future
        else if (!confirmedIds.has(t.id) && t.data_treinamento > todayStr) {
          notifications.push({ ...t, type: 'confirm' });
        }
      });

      if (notifications.length > 0) {
        setPending(notifications);
        setCurrentIndex(0);
        setOpen(true);
      }
    };

    // Small delay to not block initial render
    const timer = setTimeout(checkNotifications, 2000);
    return () => clearTimeout(timer);
  }, [user, roles, loading, dataLoaded]);

  const handleConfirm = async (confirmado: boolean) => {
    const current = pending[currentIndex];
    if (!current || !user) return;

    if (current.type === 'confirm') {
      await supabase.from('treinamento_confirmacoes').upsert({
        treinamento_id: current.id,
        user_id: user.id,
        confirmado,
      } as any, { onConflict: 'treinamento_id,user_id' } as any);
    }

    if (currentIndex < pending.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setOpen(false);
    }
  };

  const handleDismiss = () => {
    if (currentIndex < pending.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setOpen(false);
    }
  };

  if (!open || pending.length === 0) return null;
  const current = pending[currentIndex];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {current.type === 'reminder' ? (
              <><Bell className="h-5 w-5 text-amber-500" /> Lembrete de Treinamento</>
            ) : (
              <><GraduationCap className="h-5 w-5 text-primary" /> Treinamento Agendado</>
            )}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="rounded-lg bg-muted/50 p-4 space-y-2">
            <p className="font-semibold text-foreground">{current.titulo}</p>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">{SETOR_LABELS[current.setor] || current.setor}</Badge>
              <span className="text-xs text-muted-foreground">
                {format(new Date(current.data_treinamento + 'T00:00:00'), "dd/MM/yyyy", { locale: ptBR })} às {current.horario.slice(0, 5)}
              </span>
            </div>
          </div>
          {current.type === 'reminder' ? (
            <p className="text-sm text-muted-foreground">
              Este treinamento acontece <strong>amanhã</strong>. Não se esqueça!
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Você confirma sua participação neste treinamento?
            </p>
          )}
        </div>
        <DialogFooter className="gap-2">
          {current.type === 'confirm' ? (
            <>
              <Button variant="outline" onClick={() => handleConfirm(false)}>Não vou participar</Button>
              <Button onClick={() => handleConfirm(true)}>Confirmar presença</Button>
            </>
          ) : (
            <Button onClick={handleDismiss}>Entendi</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
