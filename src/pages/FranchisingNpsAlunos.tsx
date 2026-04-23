import { useState, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MultiSelect } from '@/components/ui/multi-select';
import { supabase } from '@/integrations/supabase/client';
import { useEscolas } from '@/hooks/useEscolas';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Clock, BarChart3, Plus, Trash2, Copy, Users, MessageCircle, Send } from 'lucide-react';
import { format, parseISO } from 'date-fns';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

interface NpsAluno {
  id: string;
  aluno_id: string;
  escola_id: string;
  token: string;
  recomendaria: boolean | null;
  nota_professor: number | null;
  nota_estrutura: number | null;
  nota_metodologia: number | null;
  aprende: boolean | null;
  respondido_at: string | null;
  whatsapp_enviado_at: string | null;
  created_at: string;
}

interface AlunoBasic {
  id: string;
  nome: string;
  escola_id: string;
  telefone: string | null;
  responsavel_telefone: string | null;
  status: string;
}

const formatPhone = (tel: string): string => {
  const cleaned = tel.replace(/\D/g, '');
  return cleaned.startsWith('55') ? cleaned : `55${cleaned}`;
};

const buildWhatsAppUrl = (phone: string, nome: string, token: string) => {
  const link = `https://franqueados.clubefive.com.br/nps-aluno/${token}`;
  const msg = `Olá ${nome}! Queremos saber sua opinião sobre a escola. Responda nossa pesquisa rápida: ${link}`;
  return `https://wa.me/${formatPhone(phone)}?text=${encodeURIComponent(msg)}`;
};

export default function FranchisingNpsAlunos() {
  const { escolas } = useEscolas();
  const queryClient = useQueryClient();
  const now = new Date();
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [mesFilter, setMesFilter] = useState(String(now.getMonth() + 1));
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const [selectedAlunoIds, setSelectedAlunoIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  const { data: allPesquisas = [] } = useQuery({
    queryKey: ['nps_alunos_all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nps_alunos' as any)
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as NpsAluno[];
    },
  });

  const { data: allAlunos = [] } = useQuery({
    queryKey: ['alunos_all_nps'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alunos')
        .select('id, nome, escola_id, telefone, responsavel_telefone, status');
      if (error) throw error;
      return (data || []) as AlunoBasic[];
    },
  });

  const createPesquisa = useMutation({
    mutationFn: async ({ aluno_id, escola_id }: { aluno_id: string; escola_id: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');
      const { data, error } = await supabase
        .from('nps_alunos' as any)
        .insert({ aluno_id, escola_id, created_by: user.id } as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['nps_alunos_all'] }),
  });

  const deletePesquisa = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('nps_alunos' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps_alunos_all'] });
      toast.success('Pesquisa excluída!');
    },
    onError: () => toast.error('Erro ao excluir pesquisa'),
  });

  const regioes = useMemo(() => {
    const set = new Set(escolas.map(e => e.regiao).filter(Boolean));
    return Array.from(set).sort();
  }, [escolas]);

  const filteredEscolas = useMemo(() => {
    if (regiaoFilter === 'all') return escolas;
    return escolas.filter(e => e.regiao === regiaoFilter);
  }, [escolas, regiaoFilter]);

  const pesquisas = useMemo(() => {
    let filtered = allPesquisas;
    if (escolaFilter !== 'all') {
      filtered = filtered.filter(p => p.escola_id === escolaFilter);
    } else if (regiaoFilter !== 'all') {
      const escolaIds = filteredEscolas.map(e => e.id);
      filtered = filtered.filter(p => escolaIds.includes(p.escola_id));
    }
    if (mesFilter !== 'all') {
      const mes = parseInt(mesFilter);
      filtered = filtered.filter(p => parseISO(p.created_at).getMonth() + 1 === mes);
    }
    return filtered;
  }, [allPesquisas, escolaFilter, mesFilter, regiaoFilter, filteredEscolas]);

  const respondidas = pesquisas.filter(p => p.respondido_at);
  const pendentes = pesquisas.filter(p => !p.respondido_at);

  // For creating surveys, only show active students from selected escola
  const alunosForCreate = useMemo(() => {
    if (escolaFilter === 'all') return [];
    return allAlunos.filter(a => a.escola_id === escolaFilter && a.status === 'ativo');
  }, [allAlunos, escolaFilter]);

  const pendingAlunoIds = useMemo(() => new Set(pesquisas.filter(p => !p.respondido_at).map(p => p.aluno_id)), [pesquisas]);

  const alunoOptions = useMemo(() =>
    alunosForCreate.filter(a => !pendingAlunoIds.has(a.id)).map(a => ({ value: a.id, label: a.nome })),
  [alunosForCreate, pendingAlunoIds]);

  const handleSelectAll = () => setSelectedAlunoIds(alunoOptions.map(a => a.value));

  const handleCreate = async () => {
    if (!selectedAlunoIds.length || escolaFilter === 'all') {
      toast.error('Selecione uma escola e ao menos um aluno');
      return;
    }
    setCreating(true);
    let count = 0;
    for (const alunoId of selectedAlunoIds) {
      try {
        await createPesquisa.mutateAsync({ aluno_id: alunoId, escola_id: escolaFilter });
        count++;
      } catch {}
    }
    setCreating(false);
    setSelectedAlunoIds([]);
    if (count > 0) toast.success(`${count} pesquisa${count > 1 ? 's' : ''} criada${count > 1 ? 's' : ''}`);
  };

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(`https://franqueados.clubefive.com.br/nps-aluno/${token}`);
    toast.success('Link copiado!');
  };

  const getAluno = (alunoId: string) => allAlunos.find(a => a.id === alunoId);
  const getAlunoNome = (alunoId: string) => getAluno(alunoId)?.nome || '—';
  const getEscolaNome = (escolaId: string) => escolas.find(e => e.id === escolaId)?.nome || '—';
  const getAlunoPhone = (alunoId: string) => {
    const a = getAluno(alunoId);
    return a?.telefone || a?.responsavel_telefone || null;
  };

  const sendWhatsApp = useCallback(async (pesquisa: NpsAluno) => {
    const phone = getAlunoPhone(pesquisa.aluno_id);
    const nome = getAlunoNome(pesquisa.aluno_id);
    if (!phone) {
      toast.error(`Aluno ${nome} não tem telefone cadastrado`);
      return;
    }
    window.open(buildWhatsAppUrl(phone, nome, pesquisa.token), '_blank');
    await supabase.from('nps_alunos' as any).update({ whatsapp_enviado_at: new Date().toISOString() } as any).eq('id', pesquisa.id);
    queryClient.invalidateQueries({ queryKey: ['nps_alunos_all'] });
  }, [allAlunos, queryClient]);

  const handleBulkWhatsApp = useCallback(async () => {
    const targets = pendentes.filter(p => getAlunoPhone(p.aluno_id));
    const semTelefone = pendentes.length - targets.length;

    if (targets.length === 0) {
      toast.error('Nenhum aluno pendente com telefone cadastrado');
      return;
    }

    setDispatching(true);
    let sent = 0;
    for (let i = 0; i < targets.length; i++) {
      const p = targets[i];
      const phone = getAlunoPhone(p.aluno_id)!;
      const nome = getAlunoNome(p.aluno_id);
      
      await new Promise<void>(resolve => {
        setTimeout(() => {
          window.open(buildWhatsAppUrl(phone, nome, p.token), '_blank');
          resolve();
        }, i * 1500);
      });

      await supabase.from('nps_alunos' as any).update({ whatsapp_enviado_at: new Date().toISOString() } as any).eq('id', p.id);
      sent++;
    }

    // Wait for last timeout
    await new Promise(resolve => setTimeout(resolve, targets.length * 1500));
    setDispatching(false);
    queryClient.invalidateQueries({ queryKey: ['nps_alunos_all'] });
    
    let msg = `${sent} link${sent > 1 ? 's' : ''} aberto${sent > 1 ? 's' : ''} no WhatsApp`;
    if (semTelefone > 0) msg += ` (${semTelefone} aluno${semTelefone > 1 ? 's' : ''} sem telefone)`;
    toast.success(msg);
  }, [pendentes, allAlunos, queryClient]);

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

  const escolaRanking = useMemo(() => {
    const map = new Map<string, { total: number; respondidas: number; professor: number; estrutura: number; metodologia: number; recomendaria: number; aprende: number }>();
    pesquisas.forEach(p => {
      if (!map.has(p.escola_id)) map.set(p.escola_id, { total: 0, respondidas: 0, professor: 0, estrutura: 0, metodologia: 0, recomendaria: 0, aprende: 0 });
      const s = map.get(p.escola_id)!;
      s.total++;
      if (p.respondido_at) {
        s.respondidas++;
        s.professor += p.nota_professor || 0;
        s.estrutura += p.nota_estrutura || 0;
        s.metodologia += p.nota_metodologia || 0;
        if (p.recomendaria) s.recomendaria++;
        if (p.aprende) s.aprende++;
      }
    });
    return Array.from(map.entries())
      .map(([escolaId, s]) => ({
        escolaId,
        escolaNome: escolas.find(e => e.id === escolaId)?.nome || '—',
        total: s.total,
        respondidas: s.respondidas,
        mediaProfessor: s.respondidas ? s.professor / s.respondidas : 0,
        mediaEstrutura: s.respondidas ? s.estrutura / s.respondidas : 0,
        mediaMetodologia: s.respondidas ? s.metodologia / s.respondidas : 0,
        pctRecomendaria: s.respondidas ? (s.recomendaria / s.respondidas) * 100 : 0,
        pctAprende: s.respondidas ? (s.aprende / s.respondidas) * 100 : 0,
      }))
      .sort((a, b) => b.mediaProfessor - a.mediaProfessor);
  }, [pesquisas, escolas]);

  const emojiFromNota = (nota: number) => {
    const emojis = ['😡', '😞', '😐', '🙂', '😄', '🤩'];
    return emojis[Math.round(nota)] || '😐';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">NPS do Aluno — Rede</h1>
        <p className="text-muted-foreground text-sm">Pesquisas de satisfação dos alunos de toda a rede</p>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3">
        <Select value={escolaFilter} onValueChange={setEscolaFilter}>
          <SelectTrigger className="w-[200px]"><SelectValue placeholder="Escola" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as escolas</SelectItem>
            {filteredEscolas.filter(e => e.ativa).map(e => (
              <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={mesFilter} onValueChange={setMesFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Mês" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os meses</SelectItem>
            {MESES.map((m, i) => (
              <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={regiaoFilter} onValueChange={setRegiaoFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Região" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as regiões</SelectItem>
            {regioes.map(r => (
              <SelectItem key={r} value={r!}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <Card>
          <CardContent className="pt-4 text-center">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-2xl font-bold mt-1">{pesquisas.length}</p>
            <p className="text-xs text-muted-foreground">pesquisas</p>
          </CardContent>
        </Card>
        {respondidas.length > 0 && (
          <>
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
          </>
        )}
      </div>

      {/* Criar pesquisa — só aparece quando uma escola está selecionada */}
      {escolaFilter !== 'all' && (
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
      )}

      {/* Disparo WhatsApp em lote */}
      {pendentes.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageCircle className="h-4 w-4" /> Disparo WhatsApp
              </CardTitle>
              <Button
                onClick={handleBulkWhatsApp}
                disabled={dispatching}
                className="gap-2"
                variant="default"
              >
                <Send className="h-4 w-4" />
                {dispatching ? 'Enviando...' : `Disparar para ${pendentes.length} pendente${pendentes.length > 1 ? 's' : ''}`}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Abre o WhatsApp Web para cada aluno pendente com mensagem pré-montada. Intervalo de 1.5s entre cada abertura.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Ranking por escola */}
      {escolaRanking.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Ranking por Escola</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Escola</TableHead>
                  <TableHead className="text-center">Pesquisas</TableHead>
                  <TableHead className="text-center">Respondidas</TableHead>
                  <TableHead className="text-center">Professor</TableHead>
                  <TableHead className="text-center">Estrutura</TableHead>
                  <TableHead className="text-center">Metodologia</TableHead>
                  <TableHead className="text-center">Recomenda</TableHead>
                  <TableHead className="text-center">Aprende</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {escolaRanking.map((r, i) => (
                  <TableRow key={r.escolaId}>
                    <TableCell className="font-medium">{i + 1}º</TableCell>
                    <TableCell className="font-medium">{r.escolaNome}</TableCell>
                    <TableCell className="text-center">{r.total}</TableCell>
                    <TableCell className="text-center">{r.respondidas}</TableCell>
                    <TableCell className="text-center">{r.respondidas ? `${emojiFromNota(r.mediaProfessor)} ${r.mediaProfessor.toFixed(1)}` : '—'}</TableCell>
                    <TableCell className="text-center">{r.respondidas ? `${emojiFromNota(r.mediaEstrutura)} ${r.mediaEstrutura.toFixed(1)}` : '—'}</TableCell>
                    <TableCell className="text-center">{r.respondidas ? `${emojiFromNota(r.mediaMetodologia)} ${r.mediaMetodologia.toFixed(1)}` : '—'}</TableCell>
                    <TableCell className="text-center">{r.respondidas ? `${r.pctRecomendaria.toFixed(0)}%` : '—'}</TableCell>
                    <TableCell className="text-center">{r.respondidas ? `${r.pctAprende.toFixed(0)}%` : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Lista detalhada */}
      <Card>
        <CardHeader><CardTitle className="text-base">Pesquisas Detalhadas</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Aluno</TableHead>
                <TableHead>Escola</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Professor</TableHead>
                <TableHead>Estrutura</TableHead>
                <TableHead>Metodologia</TableHead>
                <TableHead>Recomenda</TableHead>
                <TableHead>Aprende</TableHead>
                <TableHead>Data</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pesquisas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">
                    Nenhuma pesquisa encontrada para os filtros selecionados
                  </TableCell>
                </TableRow>
              )}
              {pesquisas.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{getAlunoNome(p.aluno_id)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{getEscolaNome(p.escola_id)}</TableCell>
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
                  <TableCell>{p.recomendaria != null ? (p.recomendaria ? '👍' : '👎') : '—'}</TableCell>
                  <TableCell>{p.aprende != null ? (p.aprende ? '👍' : '👎') : '—'}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{format(parseISO(p.created_at), 'dd/MM/yyyy')}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyLink(p.token)} title="Copiar link">
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      {!p.respondido_at && getAlunoPhone(p.aluno_id) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-green-600"
                          onClick={() => sendWhatsApp(p)}
                          title={p.whatsapp_enviado_at ? 'Reenviar WhatsApp' : 'Enviar WhatsApp'}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </Button>
                      )}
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
  );
}
