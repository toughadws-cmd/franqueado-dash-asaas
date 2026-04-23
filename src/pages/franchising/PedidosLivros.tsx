import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEscolas } from '@/hooks/useEscolas';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Search, Loader2, BookOpen, Package, ChevronRight } from 'lucide-react';
import { addWeeks, parseISO } from 'date-fns';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const MESES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const CROSS_COURSE_TRANSITIONS: Record<string, string> = {
  'Kids Four': 'Adventure One',
  'Adventure Three': 'Connect Two',
  'Connect Four': 'Explore One',
  'Discover Three': 'Explore One',
  'Explore Three': 'Infinity One',
};

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  pendente: { label: 'Pendente', className: 'bg-amber-500/20 text-amber-700 dark:text-amber-400 border-0' },
  pedido_feito: { label: 'Pedido Feito', className: 'bg-blue-500/20 text-blue-700 dark:text-blue-400 border-0' },
  entregue: { label: 'Entregue', className: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0' },
  futuro: { label: 'Futuro', className: 'bg-purple-500/20 text-purple-700 dark:text-purple-400 border-0' },
};

interface EntregaDetail {
  aluno_id: string;
  aluno_nome: string;
  livro_nome: string;
  status: string;
  escola_id: string;
  turma_nome?: string;
  estimatedDate?: Date;
}

export default function PedidosLivros() {
  const { escolas } = useEscolas();
  const [statusFilter, setStatusFilter] = useState('all');
  const [mesFilter, setMesFilter] = useState('all');
  const [busca, setBusca] = useState('');
  const [detailDialog, setDetailDialog] = useState<{ open: boolean; livroNome: string; month?: number; escolasData: { escolaNome: string; alunos: EntregaDetail[] }[] }>({
    open: false, livroNome: '', escolasData: [],
  });

  const activeEscolas = useMemo(() => escolas.filter(e => e.ativa), [escolas]);
  const activeEscolaIds = useMemo(() => activeEscolas.map(e => e.id), [activeEscolas]);

  // Fetch registered deliveries for ALL schools
  const { data: entregas = [], isLoading: loadingEntregas } = useQuery({
    queryKey: ['franchising-pedidos-livros-entregas', activeEscolaIds],
    queryFn: async () => {
      if (!activeEscolaIds.length) return [];
      const { data, error } = await supabase
        .from('entregas_livro')
        .select('*, alunos(nome)')
        .in('escola_id', activeEscolaIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map((e: any) => {
        const dateStr = e.data_entrega || e.created_at;
        return {
          aluno_id: e.aluno_id,
          aluno_nome: e.alunos?.nome || 'Aluno',
          livro_nome: e.livro_nome,
          status: e.status || (e.entregue ? 'entregue' : 'pendente'),
          escola_id: e.escola_id,
          estimatedDate: dateStr ? parseISO(dateStr.substring(0, 10)) : undefined,
        };
      }) as EntregaDetail[];
    },
    enabled: activeEscolaIds.length > 0,
  });

  // Fetch future projections using BULK queries
  const { data: projections = [], isLoading: loadingProjections } = useQuery({
    queryKey: ['franchising-pedidos-livros-projecoes-v2', activeEscolaIds],
    queryFn: async () => {
      if (!activeEscolaIds.length) return [];

      // 1. Bulk fetch all needed data in parallel
      const [
        contratosRes,
        planosRes,
        turmaAlunosRes,
        turmasRes,
        alunosRes,
        turmaAulasRes,
        livrosRes,
      ] = await Promise.all([
        supabase
          .from('contratos')
          .select('aluno_id, escola_id, valor_material, plano_id')
          .in('escola_id', activeEscolaIds)
          .eq('status', 'ativo'),
        supabase
          .from('planos_precos')
          .select('id, tipo, valor_material'),
        supabase
          .from('turma_alunos')
          .select('aluno_id, turma_id')
          .eq('status', 'ativo'),
        supabase
          .from('turmas')
          .select('id, nome, escola_id, curso_id, livro_id, dias_semana, status')
          .in('escola_id', activeEscolaIds),
        supabase
          .from('alunos')
          .select('id, nome')
          .in('escola_id', activeEscolaIds),
        supabase
          .from('turma_aulas')
          .select('turma_id, step_numero, data_prevista')
          .order('step_numero', { ascending: false }),
        supabase
          .from('ped_livros')
          .select('id, nome, ordem, curso_id, total_aulas, ativo')
          .eq('ativo', true),
      ]);

      const contratos = contratosRes.data || [];
      if (!contratos.length) return [];

      // 2. Build Maps for O(1) lookups
      const planosMap = new Map<string, { tipo: string; valor_material: number | null }>();
      for (const p of planosRes.data || []) {
        planosMap.set(p.id, { tipo: p.tipo, valor_material: p.valor_material });
      }

      // turma_alunos: aluno_id -> turma_id (first active)
      const alunoTurmaMap = new Map<string, string>();
      for (const ta of turmaAlunosRes.data || []) {
        if (!alunoTurmaMap.has(ta.aluno_id)) {
          alunoTurmaMap.set(ta.aluno_id, ta.turma_id);
        }
      }

      const turmasMap = new Map<string, any>();
      for (const t of turmasRes.data || []) {
        turmasMap.set(t.id, t);
      }

      const alunosMap = new Map<string, string>();
      for (const a of alunosRes.data || []) {
        alunosMap.set(a.id, a.nome);
      }

      // turma_aulas: turma_id -> max data_prevista (last lesson)
      const turmaLastAulaMap = new Map<string, string>();
      for (const ta of turmaAulasRes.data || []) {
        if (!turmaLastAulaMap.has(ta.turma_id)) {
          turmaLastAulaMap.set(ta.turma_id, ta.data_prevista);
        }
      }

      // ped_livros indexed by id, and by curso_id+ordem, and by nome
      const livrosById = new Map<string, any>();
      const livrosByCursoOrdem = new Map<string, any>();
      const livrosByNome = new Map<string, any>();
      for (const l of livrosRes.data || []) {
        livrosById.set(l.id, l);
        livrosByCursoOrdem.set(`${l.curso_id}|${l.ordem}`, l);
        livrosByNome.set(l.nome, l);
      }

      // existing entregas per aluno for dedup
      const existingByAluno = new Map<string, Set<string>>();
      for (const e of entregas) {
        if (!existingByAluno.has(e.aluno_id)) existingByAluno.set(e.aluno_id, new Set());
        existingByAluno.get(e.aluno_id)!.add(e.livro_nome);
      }

      // 3. Process projections in memory
      const results: EntregaDetail[] = [];

      for (const contrato of contratos) {
        let valorMaterial = contrato.valor_material || 0;

        if (contrato.plano_id) {
          const plano = planosMap.get(contrato.plano_id);
          if (!plano || plano.tipo !== 'mensalidade_material') continue;
          if (plano.valor_material) valorMaterial = plano.valor_material;
        } else if (valorMaterial <= 0) {
          continue;
        }

        const turmaId = alunoTurmaMap.get(contrato.aluno_id);
        if (!turmaId) continue;

        const turma = turmasMap.get(turmaId);
        if (!turma?.livro_id) continue;

        const currentBook = livrosById.get(turma.livro_id);
        if (!currentBook) continue;

        const alunoNome = alunosMap.get(contrato.aluno_id) || 'Aluno';
        const diasSemana = turma.dias_semana ? turma.dias_semana.split(',').length : 1;

        let currentEndDate: Date;
        const lastAula = turmaLastAulaMap.get(turma.id);
        if (lastAula) {
          currentEndDate = new Date(lastAula + 'T00:00:00');
        } else {
          currentEndDate = addWeeks(new Date(), Math.ceil(currentBook.total_aulas / diasSemana));
        }

        const existingLivros = existingByAluno.get(contrato.aluno_id) || new Set<string>();
        const turmaLabel = turma.nome || '';

        let bookName = currentBook.nome;
        let bookCursoId = currentBook.curso_id;
        let bookOrdem = currentBook.ordem;
        let prevEndDate = currentEndDate;

        for (let i = 0; i < 3; i++) {
          let nextBook: any = null;
          const crossTarget = CROSS_COURSE_TRANSITIONS[bookName];
          if (crossTarget) {
            nextBook = livrosByNome.get(crossTarget) || null;
          } else {
            nextBook = livrosByCursoOrdem.get(`${bookCursoId}|${bookOrdem + 1}`) || null;
          }

          if (!nextBook) break;

          if (existingLivros.has(nextBook.nome)) {
            bookName = nextBook.nome;
            bookCursoId = nextBook.curso_id;
            bookOrdem = nextBook.ordem;
            const weeksForBook = Math.ceil(nextBook.total_aulas / diasSemana);
            prevEndDate = addWeeks(addWeeks(prevEndDate, 1), weeksForBook);
            continue;
          }

          const startDate = addWeeks(prevEndDate, 1);
          const weeksForBook = Math.ceil(nextBook.total_aulas / diasSemana);
          const endDate = addWeeks(startDate, weeksForBook);

          results.push({
            aluno_id: contrato.aluno_id,
            aluno_nome: alunoNome,
            livro_nome: nextBook.nome,
            status: 'futuro',
            escola_id: contrato.escola_id,
            turma_nome: turmaLabel,
            estimatedDate: startDate,
          });

          bookName = nextBook.nome;
          bookCursoId = nextBook.curso_id;
          bookOrdem = nextBook.ordem;
          prevEndDate = endDate;
        }
      }

      return results;
    },
    enabled: activeEscolaIds.length > 0 && !loadingEntregas,
  });

  // Combine and filter
  const allRows = useMemo(() => {
    const combined: EntregaDetail[] = [...entregas, ...projections];
    let filtered = combined;

    if (statusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === statusFilter);
    }

    if (busca) {
      const term = busca.toLowerCase();
      filtered = filtered.filter(r => r.livro_nome.toLowerCase().includes(term));
    }

    if (mesFilter !== 'all') {
      const mesNum = parseInt(mesFilter);
      filtered = filtered.filter(r => {
        if (r.estimatedDate) return r.estimatedDate.getMonth() + 1 === mesNum;
        return false;
      });
    }

    return filtered;
  }, [entregas, projections, statusFilter, busca, mesFilter]);

  // Build aggregated matrix: livro -> escola -> alunos (for dialog)
  const { matrix, livros, escolasInMatrix } = useMemo(() => {
    const map = new Map<string, Map<string, EntregaDetail[]>>();
    const escolaSet = new Set<string>();

    for (const row of allRows) {
      escolaSet.add(row.escola_id);
      if (!map.has(row.livro_nome)) map.set(row.livro_nome, new Map());
      const escolaMap = map.get(row.livro_nome)!;
      if (!escolaMap.has(row.escola_id)) escolaMap.set(row.escola_id, []);
      escolaMap.get(row.escola_id)!.push(row);
    }

    const livros = Array.from(map.keys()).sort();
    const escolasInMatrix = activeEscolas
      .filter(e => escolaSet.has(e.id))
      .sort((a, b) => a.nome.localeCompare(b.nome));

    return { matrix: map, livros, escolasInMatrix };
  }, [allRows, activeEscolas]);

  // Build monthly matrix: livro -> month(0-11) -> count
  const { monthlyByLivro, monthlyTotals, grandTotal } = useMemo(() => {
    const byLivro = new Map<string, number[]>();
    const monthTotals = new Array(12).fill(0);
    let grand = 0;

    for (const livro of livros) {
      byLivro.set(livro, new Array(12).fill(0));
    }

    for (const row of allRows) {
      const month = row.estimatedDate ? row.estimatedDate.getMonth() : null;
      if (month === null) continue;
      const arr = byLivro.get(row.livro_nome);
      if (arr) {
        arr[month]++;
        monthTotals[month]++;
        grand++;
      }
    }

    return { monthlyByLivro: byLivro, monthlyTotals: monthTotals, grandTotal: grand };
  }, [allRows, livros]);

  const isLoading = loadingEntregas || loadingProjections;

  const handleRowClick = (livroNome: string) => {
    const escolaMap = matrix.get(livroNome);
    if (!escolaMap) return;
    const escolasData: { escolaNome: string; alunos: EntregaDetail[] }[] = [];
    for (const escola of escolasInMatrix) {
      const alunos = escolaMap.get(escola.id);
      if (alunos?.length) {
        escolasData.push({ escolaNome: escola.nome, alunos });
      }
    }
    if (!escolasData.length) return;
    setDetailDialog({ open: true, livroNome, escolasData });
  };

  const handleCellClick = (e: React.MouseEvent, livroNome: string, monthIndex: number) => {
    e.stopPropagation();
    const filtered = allRows.filter(r => r.livro_nome === livroNome && r.estimatedDate?.getMonth() === monthIndex);
    if (!filtered.length) return;
    const byEscola = new Map<string, EntregaDetail[]>();
    for (const r of filtered) {
      if (!byEscola.has(r.escola_id)) byEscola.set(r.escola_id, []);
      byEscola.get(r.escola_id)!.push(r);
    }
    const escolasData: { escolaNome: string; alunos: EntregaDetail[] }[] = [];
    for (const escola of escolasInMatrix) {
      const alunos = byEscola.get(escola.id);
      if (alunos?.length) {
        escolasData.push({ escolaNome: escola.nome, alunos });
      }
    }
    if (!escolasData.length) return;
    setDetailDialog({ open: true, livroNome, month: monthIndex, escolasData });
  };

  const summaryPendente = allRows.filter(r => r.status === 'pendente').length;
  const summaryPedido = allRows.filter(r => r.status === 'pedido_feito').length;
  const summaryEntregue = allRows.filter(r => r.status === 'entregue').length;
  const summaryFuturo = allRows.filter(r => r.status === 'futuro').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Pedidos de Livros</h1>
        <p className="text-sm text-muted-foreground">Visão consolidada de materiais por escola para planejamento de pedidos</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="pendente">Pendente</SelectItem>
            <SelectItem value="pedido_feito">Pedido Feito</SelectItem>
            <SelectItem value="entregue">Entregue</SelectItem>
            <SelectItem value="futuro">Futuro (estimado)</SelectItem>
          </SelectContent>
        </Select>
        <Select value={mesFilter} onValueChange={setMesFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Mês" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos meses</SelectItem>
            {MESES.map((m, i) => (
              <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar livro..."
            value={busca}
            onChange={e => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Summary badges */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary" className="bg-amber-500/20 text-amber-700 dark:text-amber-400 border-0">
          {summaryPendente} Pendentes
        </Badge>
        <Badge variant="secondary" className="bg-blue-500/20 text-blue-700 dark:text-blue-400 border-0">
          {summaryPedido} Pedidos Feitos
        </Badge>
        <Badge variant="secondary" className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0">
          {summaryEntregue} Entregues
        </Badge>
        <Badge variant="secondary" className="bg-purple-500/20 text-purple-700 dark:text-purple-400 border-0">
          {summaryFuturo} Projeções Futuras
        </Badge>
      </div>

      {/* Matrix table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : livros.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <BookOpen className="h-10 w-10 mb-2 opacity-50" />
          <p>Nenhum material encontrado</p>
        </div>
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-card z-10 min-w-[180px]">Livro</TableHead>
                {MESES_SHORT.map((m, i) => (
                  <TableHead key={i} className="text-center w-[60px] px-2">{m}</TableHead>
                ))}
                <TableHead className="text-center w-[80px] font-bold">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {livros.map(livro => {
                const months = monthlyByLivro.get(livro) || new Array(12).fill(0);
                const total = months.reduce((a: number, b: number) => a + b, 0);
                return (
                  <TableRow
                    key={livro}
                    className="cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => handleRowClick(livro)}
                  >
                    <TableCell className="sticky left-0 bg-card z-10">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="font-medium truncate">{livro}</span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground ml-auto shrink-0" />
                      </div>
                    </TableCell>
                    {months.map((count: number, i: number) => (
                      <TableCell key={i} className="text-center px-2" onClick={count > 0 ? (e: React.MouseEvent) => handleCellClick(e, livro, i) : undefined}>
                        {count > 0 ? (
                          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded bg-primary/10 px-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors">
                            {count}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </TableCell>
                    ))}
                    <TableCell className="text-center">
                      <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-primary/10 px-2 text-sm font-semibold text-primary">
                        {total}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
              <TableRow className="bg-muted/30 font-bold">
                <TableCell className="font-bold sticky left-0 bg-muted/30 z-10">TOTAL</TableCell>
                {monthlyTotals.map((count: number, i: number) => (
                  <TableCell key={i} className="text-center px-2">
                    {count > 0 ? (
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded bg-primary/20 px-1.5 text-xs font-bold text-primary">
                        {count}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/40">—</span>
                    )}
                  </TableCell>
                ))}
                <TableCell className="text-center">
                  <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-primary/20 px-2 text-sm font-bold text-primary">
                    {grandTotal}
                  </span>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      )}

      {/* Detail dialog */}
      <Dialog open={detailDialog.open} onOpenChange={(o) => setDetailDialog(prev => ({ ...prev, open: o }))}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              {detailDialog.livroNome}{detailDialog.month !== undefined ? ` — ${MESES[detailDialog.month]}` : ''}
            </DialogTitle>
          </DialogHeader>
          <Accordion type="multiple" className="w-full">
            {detailDialog.escolasData.map((escola, idx) => (
              <AccordionItem key={idx} value={`escola-${idx}`}>
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-2">
                    <span>{escola.escolaNome}</span>
                    <Badge variant="secondary" className="ml-1">{escola.alunos.length}</Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Aluno</TableHead>
                          <TableHead>Turma</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {escola.alunos.map((a, i) => {
                          const cfg = STATUS_CONFIG[a.status] || STATUS_CONFIG.pendente;
                          return (
                            <TableRow key={i}>
                              <TableCell className="font-medium">{a.aluno_nome}</TableCell>
                              <TableCell className="text-muted-foreground text-sm">{a.turma_nome || '—'}</TableCell>
                              <TableCell>
                                <Badge variant="secondary" className={cfg.className}>{cfg.label}</Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </DialogContent>
      </Dialog>
    </div>
  );
}
