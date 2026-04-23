import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ModernProgressList } from '@/components/dashboard/ModernProgressList';
import { supabase } from '@/integrations/supabase/client';
import { Monitor } from 'lucide-react';
import { motion } from 'framer-motion';

const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

interface Escola {
  id: string;
  nome: string;
}

interface UsageRankingProps {
  escolas: Escola[];
  mes: number;
  ano: number;
}

export function UsageRanking({ escolas, mes, ano }: UsageRankingProps) {
  const now = new Date();
  const [localMes, setLocalMes] = useState(now.getMonth() + 1);
  const [localAno, setLocalAno] = useState(now.getFullYear());
  const [logs, setLogs] = useState<{ user_id: string | null; created_at: string }[]>([]);
  const [userEscolas, setUserEscolas] = useState<{ user_id: string; escola_id: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      let startDate: string;
      let endDate: string;

      if (localMes === 0) {
        startDate = new Date(localAno, 0, 1).toISOString();
        endDate = new Date(localAno + 1, 0, 1).toISOString();
      } else {
        startDate = new Date(localAno, localMes - 1, 1).toISOString();
        endDate = new Date(localAno, localMes, 1).toISOString();
      }

      const [auditRes, escolasRes] = await Promise.all([
        supabase
          .from('audit_logs')
          .select('user_id, created_at')
          .gte('created_at', startDate)
          .lt('created_at', endDate),
        supabase
          .from('usuario_escolas')
          .select('user_id, escola_id'),
      ]);

      if (!auditRes.error && auditRes.data) {
        setLogs(auditRes.data);
      }
      if (!escolasRes.error && escolasRes.data) {
        setUserEscolas(escolasRes.data);
      }
      setLoading(false);
    };

    fetchData();
  }, [localMes, localAno]);

  const items = useMemo(() => {
    // Build user → escola mapping
    const userToEscola = new Map<string, string>();
    userEscolas.forEach(ue => {
      userToEscola.set(ue.user_id, ue.escola_id);
    });

    const countMap = new Map<string, number>();
    logs.forEach(log => {
      if (log.user_id) {
        const escolaId = userToEscola.get(log.user_id);
        if (escolaId) {
          countMap.set(escolaId, (countMap.get(escolaId) || 0) + 1);
        }
      }
    });

    const escolaMap = new Map(escolas.map(e => [e.id, e.nome]));
    const total = logs.length || 1;

    return Array.from(countMap.entries())
      .map(([escolaId, count]) => ({
        id: escolaId,
        label: escolaMap.get(escolaId) || 'Escola',
        value: count,
        percentage: (count / total) * 100,
        helperText: `${count} aç${count !== 1 ? 'ões' : 'ão'}`,
      }))
      .sort((a, b) => b.value - a.value);
  }, [logs, escolas, userEscolas]);

  const currentYear = now.getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1];

  if (loading) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.4 }}>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Monitor className="h-5 w-5 text-primary" />
              Ranking de Uso do Sistema
            </CardTitle>
            <div className="flex items-center gap-2">
              <Select value={String(localMes)} onValueChange={v => setLocalMes(Number(v))}>
                <SelectTrigger className="w-[140px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Ano todo</SelectItem>
                  {MESES.map((m, i) => (
                    <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={String(localAno)} onValueChange={v => setLocalAno(Number(v))}>
                <SelectTrigger className="w-[90px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ModernProgressList
            items={items}
            valueSuffix=" ações"
            emptyMessage={localMes === 0 ? "Nenhuma ação registrada neste ano" : "Nenhuma ação registrada neste mês"}
          />
        </CardContent>
      </Card>
    </motion.div>
  );
}