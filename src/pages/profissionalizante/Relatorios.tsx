import { useState, useMemo } from 'react';
import { ProfissionalizanteLayout } from '@/components/layout/ProfissionalizanteLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, DollarSign, BookOpen, TrendingUp } from 'lucide-react';
import { useProfTurmas } from '@/hooks/useProfTurmas';
import { useProfCursos } from '@/hooks/useProfCursos';
import { useProfAlunos } from '@/hooks/useProfAlunos';
import { useProfReceitas } from '@/hooks/useProfReceitas';
import { useEscolas } from '@/hooks/useEscolas';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

const fmt = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function ProfRelatorios() {
  const { isAdmin, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const [escolaFiltro, setEscolaFiltro] = useState<string>(isAdmin ? '' : (escolaIds[0] || ''));
  const escolaId = escolaFiltro || null;

  const { turmas, turmaAlunos, aulas } = useProfTurmas(escolaId);
  const { cursos } = useProfCursos(escolaId);
  const { alunos } = useProfAlunos(escolaId);
  const { receitas } = useProfReceitas(escolaId);

  // Presenças globais para frequência
  const { data: presencas = [] } = useQuery({
    queryKey: ['prof_presencas_all', turmas.map(t => t.id)],
    queryFn: async () => {
      if (!turmas.length) return [];
      const { data, error } = await supabase
        .from('prof_presencas' as any)
        .select('*')
        .in('turma_id', turmas.map(t => t.id));
      if (error) throw error;
      return data as any[];
    },
    enabled: turmas.length > 0,
  });

  // KPIs
  const alunosAtivos = alunos.filter(a => a.status === 'ativo').length;
  const totalArrecadado = receitas.filter(r => r.pago).reduce((s, r) => s + Number(r.valor_pago || 0), 0);
  const totalPendente = receitas.filter(r => !r.pago && !r.cancelado).reduce((s, r) => s + Number(r.valor || 0), 0);

  // Frequência por aluno
  const frequenciaPorAluno = useMemo(() => {
    return alunos.map(a => {
      const ps = presencas.filter(p => p.aluno_id === a.id);
      const total = ps.length;
      const presentes = ps.filter(p => p.status === 'presente').length;
      const pct = total > 0 ? Math.round((presentes / total) * 100) : 0;
      return { aluno: a, total, presentes, pct };
    }).sort((x, y) => y.pct - x.pct);
  }, [alunos, presencas]);

  // Alunos por curso
  const alunosPorCurso = useMemo(() => {
    return cursos.map(c => ({
      curso: c,
      ativos: alunos.filter(a => a.curso_id === c.id && a.status === 'ativo').length,
      total: alunos.filter(a => a.curso_id === c.id).length,
    })).sort((a, b) => b.ativos - a.ativos);
  }, [cursos, alunos]);

  // Financeiro por aluno
  const financeiroPorAluno = useMemo(() => {
    return alunos.map(a => {
      const rs = receitas.filter(r => r.aluno_id === a.id);
      const pago = rs.filter(r => r.pago).reduce((s, r) => s + Number(r.valor_pago || 0), 0);
      const pendente = rs.filter(r => !r.pago && !r.cancelado).reduce((s, r) => s + Number(r.valor || 0), 0);
      const vencido = rs.filter(r => !r.pago && !r.cancelado && r.data_vencimento < new Date().toISOString().slice(0, 10))
        .reduce((s, r) => s + Number(r.valor || 0), 0);
      return { aluno: a, pago, pendente, vencido };
    }).sort((x, y) => y.vencido - x.vencido);
  }, [alunos, receitas]);

  return (
    <ProfissionalizanteLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Relatórios</h1>
            <p className="text-sm text-muted-foreground">Frequência, financeiro e alunos por curso</p>
          </div>
          {isAdmin && (
            <Select value={escolaFiltro || 'all'} onValueChange={(v) => setEscolaFiltro(v === 'all' ? '' : v)}>
              <SelectTrigger className="w-[200px]"><SelectValue placeholder="Escola" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as escolas</SelectItem>
                {escolas.map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
          <KpiCard icon={Users} label="Alunos ativos" value={String(alunosAtivos)} />
          <KpiCard icon={BookOpen} label="Cursos" value={String(cursos.length)} />
          <KpiCard icon={DollarSign} label="Recebido" value={fmt(totalArrecadado)} />
          <KpiCard icon={TrendingUp} label="A receber" value={fmt(totalPendente)} />
        </div>

        <Tabs defaultValue="frequencia">
          <TabsList>
            <TabsTrigger value="frequencia">Frequência</TabsTrigger>
            <TabsTrigger value="cursos">Alunos por curso</TabsTrigger>
            <TabsTrigger value="financeiro">Financeiro por aluno</TabsTrigger>
          </TabsList>

          <TabsContent value="frequencia">
            <Card>
              <CardHeader><CardTitle>Frequência por aluno</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Aluno</TableHead>
                      <TableHead>Curso</TableHead>
                      <TableHead className="text-right">Aulas</TableHead>
                      <TableHead className="text-right">Presenças</TableHead>
                      <TableHead className="text-right">Frequência</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {frequenciaPorAluno.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Sem dados.</TableCell></TableRow>}
                    {frequenciaPorAluno.map(({ aluno, total, presentes, pct }) => (
                      <TableRow key={aluno.id}>
                        <TableCell className="font-medium">{aluno.nome}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{cursos.find(c => c.id === aluno.curso_id)?.nome || '—'}</TableCell>
                        <TableCell className="text-right">{total}</TableCell>
                        <TableCell className="text-right">{presentes}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={pct >= 75 ? 'default' : pct >= 50 ? 'secondary' : 'destructive'}>{pct}%</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cursos">
            <Card>
              <CardHeader><CardTitle>Alunos por curso</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Curso</TableHead>
                      <TableHead className="text-right">Ativos</TableHead>
                      <TableHead className="text-right">Total histórico</TableHead>
                      <TableHead className="text-right">Mensalidade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {alunosPorCurso.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">Sem cursos cadastrados.</TableCell></TableRow>}
                    {alunosPorCurso.map(({ curso, ativos, total }) => (
                      <TableRow key={curso.id}>
                        <TableCell className="font-medium">{curso.nome}</TableCell>
                        <TableCell className="text-right">{ativos}</TableCell>
                        <TableCell className="text-right">{total}</TableCell>
                        <TableCell className="text-right">{fmt(Number(curso.valor_mensalidade || 0))}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="financeiro">
            <Card>
              <CardHeader><CardTitle>Financeiro por aluno</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Aluno</TableHead>
                      <TableHead className="text-right">Pago</TableHead>
                      <TableHead className="text-right">Pendente</TableHead>
                      <TableHead className="text-right">Vencido</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {financeiroPorAluno.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">Sem dados.</TableCell></TableRow>}
                    {financeiroPorAluno.map(({ aluno, pago, pendente, vencido }) => (
                      <TableRow key={aluno.id}>
                        <TableCell className="font-medium">{aluno.nome}</TableCell>
                        <TableCell className="text-right text-primary">{fmt(pago)}</TableCell>
                        <TableCell className="text-right">{fmt(pendente)}</TableCell>
                        <TableCell className="text-right text-destructive">{fmt(vencido)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </ProfissionalizanteLayout>
  );
}

function KpiCard({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-2"><Icon className="h-5 w-5 text-primary" /></div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-lg font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
