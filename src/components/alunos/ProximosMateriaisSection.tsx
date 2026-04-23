import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarClock, Loader2, Pencil, Trash2, Plus, RotateCcw } from 'lucide-react';
import { addWeeks, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';

const CROSS_COURSE_TRANSITIONS: Record<string, string> = {
  'Kids Four': 'Adventure One',
  'Adventure Three': 'Connect Two',
  'Connect Four': 'Explore One',
  'Discover Three': 'Explore One',
  'Explore Three': 'Infinity One',
};

const formatCurrency = (v: number | null) => {
  if (v == null) return '—';
  return `R$ ${Number(v).toFixed(2).replace('.', ',')}`;
};

interface Props {
  alunoId: string;
  escolaId: string;
}

interface FutureBook {
  nome: string;
  estimatedDate: Date;
  valor: number;
}

interface OverrideItem {
  id: string;
  livro_nome: string;
  valor: number;
  estimativa_mes: string | null;
  ordem: number;
}

export function ProximosMateriaisSection({ alunoId, escolaId }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ livro_nome: '', valor: 0, estimativa_mes: '' });
  const [addingNew, setAddingNew] = useState(false);
  const [newForm, setNewForm] = useState({ livro_nome: '', valor: 0, estimativa_mes: '' });

  // Fetch overrides
  const { data: overrides, isLoading: loadingOverrides } = useQuery({
    queryKey: ['aluno-materiais-override', alunoId],
    queryFn: async () => {
      const { data } = await supabase
        .from('aluno_materiais_override' as any)
        .select('*')
        .eq('aluno_id', alunoId)
        .eq('escola_id', escolaId)
        .order('ordem');
      return (data as unknown as OverrideItem[]) || [];
    },
    enabled: !!alunoId && !!escolaId,
  });

  const hasOverrides = !!overrides?.length;

  // Fetch automatic projection (only if no overrides)
  const { data: projection, isLoading: loadingProjection } = useQuery({
    queryKey: ['proximos-materiais', alunoId],
    queryFn: async () => {
      const { data: turmaAlunos } = await supabase
        .from('turma_alunos')
        .select('turma_id')
        .eq('aluno_id', alunoId)
        .eq('status', 'ativo');
      if (!turmaAlunos?.length) return null;
      const turmaId = turmaAlunos[0].turma_id;

      const { data: turma } = await supabase
        .from('turmas')
        .select('*')
        .eq('id', turmaId)
        .single();
      if (!turma?.livro_id) return null;

      const { data: contrato } = await supabase
        .from('contratos')
        .select('valor_material, plano_id')
        .eq('aluno_id', alunoId)
        .eq('escola_id', escolaId)
        .eq('status', 'ativo')
        .maybeSingle();
      if (!contrato) return null;

      let valorMaterial = contrato.valor_material || 0;
      if (contrato.plano_id) {
        const { data: plano } = await supabase
          .from('planos_precos')
          .select('tipo, valor_material')
          .eq('id', contrato.plano_id)
          .single();
        if (!plano || plano.tipo !== 'mensalidade_material') return null;
        if (plano.valor_material) valorMaterial = plano.valor_material;
      } else if (valorMaterial <= 0) {
        return null;
      }

      const { data: turmaAulas } = await supabase
        .from('turma_aulas')
        .select('data_prevista, step_numero')
        .eq('turma_id', turmaId)
        .order('step_numero', { ascending: false })
        .limit(1);

      const { data: currentBook } = await supabase
        .from('ped_livros')
        .select('id, nome, ordem, curso_id, total_aulas')
        .eq('id', turma.livro_id)
        .single();
      if (!currentBook) return null;

      const diasSemana = turma.dias_semana ? turma.dias_semana.split(',').length : 1;
      const aulasPerWeek = diasSemana;

      let currentEndDate: Date;
      if (turmaAulas?.length) {
        currentEndDate = new Date(turmaAulas[0].data_prevista + 'T00:00:00');
      } else {
        const weeksNeeded = Math.ceil(currentBook.total_aulas / aulasPerWeek);
        currentEndDate = addWeeks(new Date(), weeksNeeded);
      }

      const futureBooks: FutureBook[] = [];
      let bookName = currentBook.nome;
      let bookCursoId = currentBook.curso_id;
      let bookOrdem = currentBook.ordem;
      let prevEndDate = currentEndDate;

      for (let i = 0; i < 3; i++) {
        let nextBook: any = null;
        const crossTarget = CROSS_COURSE_TRANSITIONS[bookName];
        if (crossTarget) {
          const { data } = await supabase
            .from('ped_livros')
            .select('id, nome, ordem, curso_id, total_aulas')
            .eq('nome', crossTarget)
            .eq('ativo', true)
            .maybeSingle();
          nextBook = data;
        } else {
          const { data } = await supabase
            .from('ped_livros')
            .select('id, nome, ordem, curso_id, total_aulas')
            .eq('curso_id', bookCursoId)
            .eq('ordem', bookOrdem + 1)
            .eq('ativo', true)
            .maybeSingle();
          nextBook = data;
        }
        if (!nextBook) break;

        const startDate = addWeeks(prevEndDate, 1);
        const weeksForBook = Math.ceil(nextBook.total_aulas / aulasPerWeek);
        const endDate = addWeeks(startDate, weeksForBook);

        futureBooks.push({
          nome: nextBook.nome,
          estimatedDate: startDate,
          valor: valorMaterial,
        });

        bookName = nextBook.nome;
        bookCursoId = nextBook.curso_id;
        bookOrdem = nextBook.ordem;
        prevEndDate = endDate;
      }

      return futureBooks.length > 0 ? futureBooks : null;
    },
    enabled: !!alunoId && !!escolaId && !hasOverrides,
  });

  const isLoading = loadingOverrides || (!hasOverrides && loadingProjection);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['aluno-materiais-override', alunoId] });
    queryClient.invalidateQueries({ queryKey: ['proximos-materiais', alunoId] });
  };

  // Switch to manual: copy current projection into overrides
  const switchToManual = async () => {
    if (!projection?.length) return;
    const rows = projection.map((b, i) => ({
      aluno_id: alunoId,
      escola_id: escolaId,
      livro_nome: b.nome,
      valor: b.valor,
      estimativa_mes: format(b.estimatedDate, 'yyyy-MM'),
      ordem: i,
    }));
    const { error } = await supabase.from('aluno_materiais_override' as any).insert(rows);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
    invalidate();
  };

  const handleEdit = (item: OverrideItem) => {
    setEditingId(item.id);
    setEditForm({ livro_nome: item.livro_nome, valor: item.valor, estimativa_mes: item.estimativa_mes || '' });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const { error } = await supabase
      .from('aluno_materiais_override' as any)
      .update({ livro_nome: editForm.livro_nome, valor: editForm.valor, estimativa_mes: editForm.estimativa_mes || null } as any)
      .eq('id', editingId);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
    setEditingId(null);
    invalidate();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('aluno_materiais_override' as any).delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
    invalidate();
  };

  const handleAdd = async () => {
    if (!newForm.livro_nome.trim()) return;
    const nextOrdem = overrides?.length ? Math.max(...overrides.map(o => o.ordem)) + 1 : 0;
    const { error } = await supabase.from('aluno_materiais_override' as any).insert({
      aluno_id: alunoId,
      escola_id: escolaId,
      livro_nome: newForm.livro_nome,
      valor: newForm.valor,
      estimativa_mes: newForm.estimativa_mes || null,
      ordem: nextOrdem,
    });
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
    setAddingNew(false);
    setNewForm({ livro_nome: '', valor: 0, estimativa_mes: '' });
    invalidate();
  };

  const resetToAuto = async () => {
    const { error } = await supabase
      .from('aluno_materiais_override' as any)
      .delete()
      .eq('aluno_id', alunoId)
      .eq('escola_id', escolaId);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
    invalidate();
    toast({ title: 'Projeção automática restaurada' });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Nothing to show
  if (!hasOverrides && !projection?.length) return null;

  return (
    <div className="mt-3 border-t border-dashed border-border pt-3">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
          <CalendarClock className="h-3.5 w-3.5" />
          Próximos Materiais {hasOverrides ? '(manual)' : '(estimativa)'}
        </p>
        <div className="flex items-center gap-1">
          {hasOverrides ? (
            <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={resetToAuto}>
              <RotateCcw className="h-3 w-3 mr-1" /> Usar automático
            </Button>
          ) : projection?.length ? (
            <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={switchToManual}>
              <Pencil className="h-3 w-3 mr-1" /> Editar
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        {hasOverrides
          ? overrides!.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm py-1.5 border-b border-dashed border-border/40 last:border-0">
                {editingId === item.id ? (
                  <div className="flex flex-col gap-1.5 w-full">
                    <Input
                      value={editForm.livro_nome}
                      onChange={(e) => setEditForm(f => ({ ...f, livro_nome: e.target.value }))}
                      placeholder="Nome do livro"
                      className="h-7 text-xs"
                    />
                    <div className="flex gap-1.5">
                      <Input
                        type="number"
                        value={editForm.valor}
                        onChange={(e) => setEditForm(f => ({ ...f, valor: Number(e.target.value) }))}
                        placeholder="Valor"
                        className="h-7 text-xs w-24"
                      />
                      <Input
                        type="month"
                        value={editForm.estimativa_mes}
                        onChange={(e) => setEditForm(f => ({ ...f, estimativa_mes: e.target.value }))}
                        className="h-7 text-xs flex-1"
                      />
                      <Button size="sm" className="h-7 text-xs px-2" onClick={saveEdit}>Salvar</Button>
                      <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => setEditingId(null)}>✕</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-muted-foreground">
                        {item.estimativa_mes ? `~${item.estimativa_mes.split('-').reverse().join('/')}` : '—'}
                      </span>
                      <span className="text-foreground">{item.livro_nome}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium">{formatCurrency(item.valor)}</span>
                      <Badge variant="outline" className="text-xs border-dashed">Manual</Badge>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleEdit(item)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleDelete(item.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))
          : projection!.map((book, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm py-1.5 border-b border-dashed border-border/40 last:border-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">
                    ~{format(book.estimatedDate, "MMM/yyyy", { locale: ptBR })}
                  </span>
                  <span className="text-foreground">{book.nome}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{formatCurrency(book.valor)}</span>
                  <Badge variant="outline" className="text-xs border-dashed">Futuro</Badge>
                </div>
              </div>
            ))}
      </div>

      {/* Add new material (only in manual mode) */}
      {hasOverrides && (
        <div className="mt-2">
          {addingNew ? (
            <div className="flex flex-col gap-1.5 border border-dashed border-border rounded-md p-2">
              <Input
                value={newForm.livro_nome}
                onChange={(e) => setNewForm(f => ({ ...f, livro_nome: e.target.value }))}
                placeholder="Nome do livro"
                className="h-7 text-xs"
              />
              <div className="flex gap-1.5">
                <Input
                  type="number"
                  value={newForm.valor}
                  onChange={(e) => setNewForm(f => ({ ...f, valor: Number(e.target.value) }))}
                  placeholder="Valor"
                  className="h-7 text-xs w-24"
                />
                <Input
                  type="month"
                  value={newForm.estimativa_mes}
                  onChange={(e) => setNewForm(f => ({ ...f, estimativa_mes: e.target.value }))}
                  className="h-7 text-xs flex-1"
                />
                <Button size="sm" className="h-7 text-xs px-2" onClick={handleAdd}>Adicionar</Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs px-2" onClick={() => setAddingNew(false)}>✕</Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" size="sm" className="h-6 text-xs w-full" onClick={() => setAddingNew(true)}>
              <Plus className="h-3 w-3 mr-1" /> Adicionar material
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
