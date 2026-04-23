import { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import type { Treinamento, TreinamentoPresenca } from '@/hooks/useTreinamentos';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const SETORES = [
  { value: 'all', label: 'Todos os setores' },
  { value: 'comercial', label: 'Comercial' },
  { value: 'pedagogico', label: 'Pedagógico' },
  { value: 'administrativo', label: 'Administrativo' },
  { value: 'gestao', label: 'Gestão' },
  { value: 'marketing', label: 'Marketing' },
];

interface TreinamentoRankingProps {
  presencas: TreinamentoPresenca[];
  treinamentos: Treinamento[];
}

export function TreinamentoRanking({ presencas: initialPresencas, treinamentos }: TreinamentoRankingProps) {
  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [ano, setAno] = useState(now.getFullYear());
  const [setor, setSetor] = useState('all');
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [allPresencas, setAllPresencas] = useState<TreinamentoPresenca[]>([]);
  const [escolas, setEscolas] = useState<{ id: string; nome: string }[]>([]);
  const [loadingPresencas, setLoadingPresencas] = useState(true);

  useEffect(() => {
    (async () => {
      setLoadingPresencas(true);
      const { data } = await supabase.from('treinamento_presencas').select('*') as any;
      if (data) setAllPresencas(data);
      const { data: escolasData } = await supabase.from('escolas').select('id, nome').eq('ativa', true).order('nome');
      if (escolasData) setEscolas(escolasData);
      setLoadingPresencas(false);
    })();
  }, []);

  const ranking = useMemo(() => {
    // Filter treinamentos by period and setor
    const filteredTreinamentos = treinamentos.filter(t => {
      const d = new Date(t.data_treinamento);
      if (d.getFullYear() !== ano) return false;
      if (mes !== 0 && d.getMonth() + 1 !== mes) return false;
      if (setor !== 'all' && t.setor !== setor) return false;
      return true;
    });

    const treinamentoIds = new Set(filteredTreinamentos.map(t => t.id));

    // Filter presencas
    const filteredPresencas = allPresencas.filter(p => treinamentoIds.has(p.treinamento_id));

    // Count per escola
    const escolaMap = new Map<string, number>();
    filteredPresencas.forEach(p => {
      if (escolaFilter !== 'all') {
        const escola = escolas.find(e => e.id === p.escola_id);
        if (!escola || escola.id !== escolaFilter) return;
      }
      escolaMap.set(p.escola_id, (escolaMap.get(p.escola_id) || 0) + 1);
    });

    // Build ranking
    const result = Array.from(escolaMap.entries())
      .map(([escolaId, count]) => ({
        escolaId,
        escolaNome: escolas.find(e => e.id === escolaId)?.nome || 'Escola',
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return result;
  }, [treinamentos, allPresencas, escolas, mes, ano, setor, escolaFilter]);

  const maxCount = ranking.length > 0 ? ranking[0].count : 1;
  const anos = [now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Trophy className="h-5 w-5 text-primary" />
            Ranking de Participação em Treinamentos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3 mb-4">
            <Select value={String(mes)} onValueChange={v => setMes(Number(v))}>
              <SelectTrigger className="h-9 w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Ano todo</SelectItem>
                {MESES.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={String(ano)} onValueChange={v => setAno(Number(v))}>
              <SelectTrigger className="h-9 w-[100px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {anos.map(a => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={setor} onValueChange={setSetor}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SETORES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={escolaFilter} onValueChange={setEscolaFilter}>
              <SelectTrigger className="h-9 w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as escolas</SelectItem>
                {escolas.map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {loadingPresencas ? (
            <div className="flex justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
          ) : ranking.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Nenhuma participação encontrada no período</p>
          ) : (
            <div className="space-y-2">
              {ranking.map((item, i) => (
                <div key={item.escolaId} className="flex items-center gap-3">
                  <span className="w-6 text-right text-sm font-bold text-muted-foreground">{i + 1}º</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-foreground">{item.escolaNome}</span>
                      <Badge variant="secondary" className="text-xs">{item.count} presenças</Badge>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${(item.count / maxCount) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
