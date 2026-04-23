import { useMemo, useState, useEffect } from 'react';
import { ProfissionalizanteLayout } from '@/components/layout/ProfissionalizanteLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useProfAlunos } from '@/hooks/useProfAlunos';
import { useProfCursos } from '@/hooks/useProfCursos';
import { useProfReceitas } from '@/hooks/useProfReceitas';
import { useProfDespesas } from '@/hooks/useProfDespesas';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, DollarSign, AlertCircle, TrendingUp, BookOpen } from 'lucide-react';

export default function ProfDashboard() {
  const { isAdmin, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const [escolaId, setEscolaId] = useState<string | null>(null);

  useEffect(() => {
    if (!escolaId && !isAdmin && escolaIds.length === 1) setEscolaId(escolaIds[0]);
  }, [isAdmin, escolaIds, escolaId]);

  const { alunos } = useProfAlunos(escolaId);
  const { cursos } = useProfCursos(escolaId);
  const { receitas } = useProfReceitas(escolaId);
  const { despesas } = useProfDespesas(escolaId);

  const stats = useMemo(() => {
    const hoje = new Date().toISOString().slice(0, 10);
    const ativos = alunos.filter(a => a.status === 'ativo').length;
    const vencidas = receitas.filter(r => !r.pago && !r.cancelado && r.data_vencimento < hoje);
    const aReceber = receitas.filter(r => !r.pago && !r.cancelado).reduce((s, r) => s + Number(r.valor), 0);
    const recebidoMes = receitas
      .filter(r => r.pago && r.data_pagamento && r.data_pagamento.startsWith(hoje.slice(0, 7)))
      .reduce((s, r) => s + Number(r.valor_pago), 0);
    const despesasMes = despesas
      .filter(d => d.data_vencimento.startsWith(hoje.slice(0, 7)))
      .reduce((s, d) => s + Number(d.valor), 0);
    return {
      ativos,
      cursos: cursos.length,
      vencidasCount: vencidas.length,
      vencidasValor: vencidas.reduce((s, r) => s + Number(r.valor), 0),
      aReceber,
      recebidoMes,
      despesasMes,
      saldo: recebidoMes - despesasMes,
    };
  }, [alunos, cursos, receitas, despesas]);

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <ProfissionalizanteLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Profissionalizante</h1>
            <p className="text-sm text-muted-foreground">Visão geral dos cursos profissionalizantes</p>
          </div>
          {isAdmin && (
            <Select value={escolaId || 'all'} onValueChange={(v) => setEscolaId(v === 'all' ? null : v)}>
              <SelectTrigger className="w-[240px]"><SelectValue placeholder="Todas as escolas" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as escolas</SelectItem>
                {escolas.filter(e => e.ativa).map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Alunos Ativos</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.ativos}</div>
              <p className="text-xs text-muted-foreground">{stats.cursos} cursos cadastrados</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">A Receber</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{fmt(stats.aReceber)}</div>
              <p className="text-xs text-muted-foreground">Total em aberto</p>
            </CardContent>
          </Card>
          <Card className="border-destructive/40">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Vencidas</CardTitle>
              <AlertCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{fmt(stats.vencidasValor)}</div>
              <p className="text-xs text-muted-foreground">{stats.vencidasCount} parcelas</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Saldo do Mês</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stats.saldo >= 0 ? 'text-emerald-500' : 'text-destructive'}`}>{fmt(stats.saldo)}</div>
              <p className="text-xs text-muted-foreground">Recebido - Despesas</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5" /> Cursos</CardTitle>
          </CardHeader>
          <CardContent>
            {cursos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum curso cadastrado ainda.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {cursos.map(c => {
                  const totalAlunos = alunos.filter(a => a.curso_id === c.id && a.status === 'ativo').length;
                  return (
                    <div key={c.id} className="rounded-lg border border-border p-3">
                      <div className="font-medium">{c.nome}</div>
                      <div className="text-xs text-muted-foreground mt-1">{totalAlunos} aluno(s) ativo(s)</div>
                      <div className="text-xs text-muted-foreground">Mensalidade: {fmt(Number(c.valor_mensalidade) || 0)}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfissionalizanteLayout>
  );
}
