import { useState, useMemo, useEffect } from 'react';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MultiSelect } from '@/components/ui/multi-select';
import { useNpsAlunos } from '@/hooks/useNpsAlunos';
import { useAlunos } from '@/hooks/useAlunos';
import { useAuth } from '@/contexts/AuthContext';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { useEscolas } from '@/hooks/useEscolas';
import { toast } from 'sonner';
import { Plus, Trash2, Copy, CheckCircle2, Clock, Users } from 'lucide-react';

export default function NpsAlunosAdmin() {
  const { pesquisas, isLoading, createPesquisa, deletePesquisa } = useNpsAlunos();
  const { alunos } = useAlunos();
  const { escolaIds, isAdmin } = useAuth();
  const [selectedAlunoIds, setSelectedAlunoIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [escolaFilter, setEscolaFilter] = useState(() =>
    escolaIds?.length ? escolaIds[0] : 'all'
  );
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { escolas } = useEscolas();

  useEffect(() => {
    if (escolaFilter === 'all' && escolas.length > 0) {
      const ativas = escolas.filter(e => e.ativa);
      if (ativas.length > 0) setEscolaFilter(ativas[0].id);
    }
  }, [escolas]);

  const alunosAtivos = useMemo(() => filterByEscola(alunos).filter(a => a.status === 'ativo'), [alunos, filterByEscola]);

  const pendingAlunoIds = useMemo(() => new Set(pesquisas.filter(p => !p.respondido_at).map(p => p.aluno_id)), [pesquisas]);

  const alunoOptions = useMemo(() =>
    alunosAtivos.map(a => ({ value: a.id, label: a.nome })),
  [alunosAtivos]);

  const handleSelectAll = () => {
    const available = alunosAtivos.filter(a => !pendingAlunoIds.has(a.id)).map(a => a.id);
    setSelectedAlunoIds(available);
  };

  const handleCreate = async () => {
    if (!selectedAlunoIds.length || !escolaIds?.length) {
      toast.error('Selecione ao menos um aluno');
      return;
    }
    setCreating(true);
    let count = 0;
    for (const alunoId of selectedAlunoIds) {
      try {
        await createPesquisa.mutateAsync({ aluno_id: alunoId, escola_id: escolaIds[0] });
        count++;
      } catch {}
    }
    setCreating(false);
    setSelectedAlunoIds([]);
    if (count > 0) toast.success(`${count} pesquisa${count > 1 ? 's' : ''} criada${count > 1 ? 's' : ''} com sucesso!`);
  };

  const copyLink = (token: string) => {
    const url = `https://franqueados.clubefive.com.br/nps-aluno/${token}`;
    navigator.clipboard.writeText(url);
    toast.success('Link copiado!');
  };

  const getAlunoNome = (alunoId: string) => alunos.find(a => a.id === alunoId)?.nome || '—';

  const pesquisasFiltradas = useMemo(() => filterByEscola(pesquisas as any[]), [pesquisas, filterByEscola]);
  const respondidas = pesquisasFiltradas.filter((p: any) => p.respondido_at);
  const pendentes = pesquisasFiltradas.filter((p: any) => !p.respondido_at);

  const mediaNotas = useMemo(() => {
    if (respondidas.length === 0) return { professor: 0, estrutura: 0, metodologia: 0, recomendaria: 0, aprende: 0 };
    const sum = (key: 'nota_professor' | 'nota_estrutura' | 'nota_metodologia') =>
      respondidas.reduce((s, p) => s + (p[key] || 0), 0) / respondidas.length;
    return {
      professor: sum('nota_professor'),
      estrutura: sum('nota_estrutura'),
      metodologia: sum('nota_metodologia'),
      recomendaria: (respondidas.filter(p => p.recomendaria).length / respondidas.length) * 100,
      aprende: (respondidas.filter(p => p.aprende).length / respondidas.length) * 100,
    };
  }, [respondidas]);

  const emojiFromNota = (nota: number) => {
    const emojis = ['😡', '😞', '😐', '🙂', '😄', '🤩'];
    return emojis[Math.round(nota)] || '😐';
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">NPS Alunos</h1>
            <p className="text-muted-foreground text-sm">Pesquisas de satisfação dos alunos</p>
          </div>
          <AdminFilters
            escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter}
            regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter}
          />
        </div>

        {/* Resumo */}
        {respondidas.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-5">
            {[
              { label: 'Recomendaria', value: `${mediaNotas.recomendaria.toFixed(0)}%`, sub: 'Sim' },
              { label: 'Professor', value: emojiFromNota(mediaNotas.professor), sub: `${mediaNotas.professor.toFixed(1)}/5` },
              { label: 'Estrutura', value: emojiFromNota(mediaNotas.estrutura), sub: `${mediaNotas.estrutura.toFixed(1)}/5` },
              { label: 'Metodologia', value: emojiFromNota(mediaNotas.metodologia), sub: `${mediaNotas.metodologia.toFixed(1)}/5` },
              { label: 'Aprende', value: `${mediaNotas.aprende.toFixed(0)}%`, sub: 'Sim' },
            ].map(item => (
              <Card key={item.label}>
                <CardContent className="pt-4 text-center">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="text-2xl font-bold mt-1">{item.value}</p>
                  <p className="text-xs text-muted-foreground">{item.sub}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Criar pesquisa */}
        <Card>
          <CardHeader><CardTitle className="text-base">Nova Pesquisa</CardTitle></CardHeader>
          <CardContent>
            <div className="flex gap-3 items-end flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <MultiSelect
                  options={alunoOptions}
                  selected={selectedAlunoIds}
                  onChange={setSelectedAlunoIds}
                  placeholder="Selecione alunos"
                  maxDisplayItems={3}
                  className="w-full"
                />
              </div>
              <Button variant="outline" onClick={handleSelectAll} className="gap-2">
                <Users className="h-4 w-4" /> Selecionar Todos
              </Button>
              <Button onClick={handleCreate} disabled={!selectedAlunoIds.length || creating} className="gap-2">
                <Plus className="h-4 w-4" /> {selectedAlunoIds.length > 1 ? 'Gerar Links' : 'Gerar Link'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Lista */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aluno</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Professor</TableHead>
                  <TableHead>Estrutura</TableHead>
                  <TableHead>Metodologia</TableHead>
                  <TableHead>Recomenda</TableHead>
                  <TableHead>Aprende</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pesquisasFiltradas.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Nenhuma pesquisa criada ainda
                    </TableCell>
                  </TableRow>
                )}
                {pesquisasFiltradas.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{getAlunoNome(p.aluno_id)}</TableCell>
                    <TableCell>
                      {p.respondido_at ? (
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Respondida
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="gap-1">
                          <Clock className="h-3 w-3" /> Pendente
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{p.nota_professor != null ? emojiFromNota(p.nota_professor) : '—'}</TableCell>
                    <TableCell>{p.nota_estrutura != null ? emojiFromNota(p.nota_estrutura) : '—'}</TableCell>
                    <TableCell>{p.nota_metodologia != null ? emojiFromNota(p.nota_metodologia) : '—'}</TableCell>
                    <TableCell>{p.recomendaria != null ? (p.recomendaria ? '👍 Sim' : '👎 Não') : '—'}</TableCell>
                    <TableCell>{p.aprende != null ? (p.aprende ? '👍 Sim' : '👎 Não') : '—'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyLink(p.token)} title="Copiar link">
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deletePesquisa.mutate(p.id)} title="Excluir">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AdministrativoLayout>
  );
}
