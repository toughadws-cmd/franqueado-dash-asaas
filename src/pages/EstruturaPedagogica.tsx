import { useState, useCallback } from 'react';

import { usePedCursos } from '@/hooks/usePedCursos';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Trash2, ChevronDown, ChevronRight, BookOpen, Layers, FileText, ClipboardCheck, Star, GripVertical } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { PedUnidade } from '@/hooks/usePedCursos';

export default function EstruturaPedagogica() {
  const {
    cursos, livros, unidades, aulas, loading,
    createCurso, deleteCurso,
    createLivro, deleteLivro,
    createUnidade, deleteUnidade,
    createAulaExtra, reorderUnidades,
    createAula, deleteAula,
  } = usePedCursos();

  const [showCurso, setShowCurso] = useState(false);
  const [showLivro, setShowLivro] = useState<string | null>(null);
  const [showUnidade, setShowUnidade] = useState<string | null>(null);
  const [showAula, setShowAula] = useState<string | null>(null);
  const [showAulaExtra, setShowAulaExtra] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newCor, setNewCor] = useState('#6366f1');
  const [expandedCursos, setExpandedCursos] = useState<string[]>([]);
  const [expandedLivros, setExpandedLivros] = useState<string[]>([]);
  const [expandedUnidades, setExpandedUnidades] = useState<string[]>([]);
  const [dragOverLivroId, setDragOverLivroId] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [draggedUnidadeId, setDraggedUnidadeId] = useState<string | null>(null);
  const [draggingProva, setDraggingProva] = useState(false);
  const [provaDropTarget, setProvaDropTarget] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: provaSteps = [] } = useQuery({
    queryKey: ['ped-livro-provas'],
    queryFn: async () => {
      const { data } = await supabase.from('ped_livro_provas').select('*');
      return data || [];
    },
  });

  const isProvaStep = (livroId: string, stepNum: number) =>
    provaSteps.some((p: any) => p.livro_id === livroId && p.step_numero === stepNum);

  const toggle = (arr: string[], setArr: (v: string[]) => void, id: string) => {
    setArr(arr.includes(id) ? arr.filter(i => i !== id) : [...arr, id]);
  };

  const handleDragStart = useCallback((e: React.DragEvent, unidadeId: string) => {
    setDraggedUnidadeId(unidadeId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', unidadeId);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, livroId: string, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverLivroId(livroId);
    setDragOverIndex(index);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, livroId: string, dropIndex: number) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('text/plain');
    setDragOverLivroId(null);
    setDragOverIndex(null);
    setDraggedUnidadeId(null);

    const livroUnidades = unidades
      .filter(u => u.livro_id === livroId)
      .sort((a, b) => a.ordem - b.ordem);

    const draggedIdx = livroUnidades.findIndex(u => u.id === draggedId);
    if (draggedIdx === -1 || draggedIdx === dropIndex) return;

    const newOrder = [...livroUnidades];
    const [moved] = newOrder.splice(draggedIdx, 1);
    const insertAt = dropIndex > draggedIdx ? dropIndex - 1 : dropIndex;
    newOrder.splice(insertAt, 0, moved);

    reorderUnidades(livroId, newOrder.map(u => u.id));
  }, [unidades, reorderUnidades]);

  const handleDragEnd = useCallback(() => {
    setDragOverLivroId(null);
    setDragOverIndex(null);
    setDraggedUnidadeId(null);
    setDraggingProva(false);
    setProvaDropTarget(null);
  }, []);

  const handleProvaDragStart = useCallback((e: React.DragEvent, livroId: string, stepNumero: number) => {
    e.stopPropagation();
    setDraggingProva(true);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('prova-data', JSON.stringify({ livroId, stepNumero }));
  }, []);

  const handleProvaDrop = useCallback(async (e: React.DragEvent, targetLivroId: string, targetStep: number) => {
    const provaDataStr = e.dataTransfer.getData('prova-data');
    if (!provaDataStr) return false;
    e.preventDefault();
    e.stopPropagation();
    setProvaDropTarget(null);
    setDraggingProva(false);

    const { livroId: srcLivroId, stepNumero: srcStep } = JSON.parse(provaDataStr);

    if (srcLivroId === targetLivroId && srcStep === targetStep) return true;

    // Check if target already has a prova
    if (isProvaStep(targetLivroId, targetStep)) {
      toast.error('Já existe uma prova neste step');
      return true;
    }

    try {
      if (srcLivroId === targetLivroId) {
        await supabase.from('ped_livro_provas')
          .update({ step_numero: targetStep })
          .eq('livro_id', srcLivroId)
          .eq('step_numero', srcStep);
      } else {
        await supabase.from('ped_livro_provas')
          .delete()
          .eq('livro_id', srcLivroId)
          .eq('step_numero', srcStep);
        await supabase.from('ped_livro_provas')
          .insert({ livro_id: targetLivroId, step_numero: targetStep });
      }
      queryClient.invalidateQueries({ queryKey: ['ped-livro-provas'] });
      toast.success('Prova movida com sucesso');
    } catch {
      toast.error('Erro ao mover prova');
    }
    return true;
  }, [isProvaStep, queryClient]);

  const handleRemoveProva = useCallback(async (livroId: string, stepNumero: number) => {
    try {
      await supabase.from('ped_livro_provas')
        .delete()
        .eq('livro_id', livroId)
        .eq('step_numero', stepNumero);
      queryClient.invalidateQueries({ queryKey: ['ped-livro-provas'] });
      toast.success('Prova removida');
    } catch {
      toast.error('Erro ao remover prova');
    }
  }, [queryClient]);

  const handleAddProva = useCallback(async (livroId: string, stepNumero: number) => {
    try {
      await supabase.from('ped_livro_provas')
        .insert({ livro_id: livroId, step_numero: stepNumero });
      queryClient.invalidateQueries({ queryKey: ['ped-livro-provas'] });
      toast.success('Prova adicionada');
    } catch {
      toast.error('Erro ao adicionar prova');
    }
  }, [queryClient]);

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">Estrutura Pedagógica</h1>
          <Button onClick={() => { setNewName(''); setNewCor('#6366f1'); setShowCurso(true); }}>
            <Plus className="h-4 w-4 mr-2" />Novo Curso
          </Button>
        </div>

        {loading ? (
          <div className="animate-pulse space-y-4">{[1,2,3].map(i => <div key={i} className="h-16 bg-muted rounded-lg" />)}</div>
        ) : (
          <div className="space-y-3">
            {cursos.map(curso => {
              const cursoLivros = livros.filter(l => l.curso_id === curso.id);
              const isOpen = expandedCursos.includes(curso.id);
              return (
                <Card key={curso.id}>
                  <CardContent className="p-0">
                    <div className="flex items-center justify-between p-4 cursor-pointer" onClick={() => toggle(expandedCursos, setExpandedCursos, curso.id)}>
                      <div className="flex items-center gap-3">
                        {isOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: curso.cor }} />
                        <span className="font-semibold text-foreground">{curso.nome}</span>
                        <Badge variant="secondary">{cursoLivros.length} livros</Badge>
                      </div>
                      <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                        <Button variant="ghost" size="sm" onClick={() => { setNewName(''); setShowLivro(curso.id); }}>
                          <Plus className="h-3 w-3 mr-1" />Livro
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteCurso(curso.id)}>
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="pl-8 pb-4 space-y-2">
                        {cursoLivros.map(livro => {
                          const livroUnidades = unidades.filter(u => u.livro_id === livro.id).sort((a, b) => a.ordem - b.ordem);
                          const livroOpen = expandedLivros.includes(livro.id);
                          return (
                            <div key={livro.id} className="border border-border/50 rounded-lg">
                              <div className="flex items-center justify-between p-3 cursor-pointer" onClick={() => toggle(expandedLivros, setExpandedLivros, livro.id)}>
                                <div className="flex items-center gap-2">
                                  {livroOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                                  <span className="text-sm font-medium text-foreground">{livro.nome}</span>
                                  <Badge variant="outline" className="text-xs">{livro.total_aulas} aulas</Badge>
                                </div>
                                <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setNewName(''); setShowAulaExtra(livro.id); }}>
                                    <Star className="h-3 w-3 mr-1 text-amber-500" />Aula Extra
                                  </Button>
                                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setNewName(''); setShowUnidade(livro.id); }}>
                                    <Plus className="h-3 w-3 mr-1" />Unidade
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteLivro(livro.id)}>
                                    <Trash2 className="h-3 w-3 text-destructive" />
                                  </Button>
                                </div>
                              </div>

                              {livroOpen && (
                                <div className="pl-6 pb-3 space-y-0">
                                  {livroUnidades.map((unidade, idx) => {
                                    const unidadeAulas = aulas.filter(a => a.unidade_id === unidade.id);
                                    const uOpen = expandedUnidades.includes(unidade.id);
                                    const isExtra = unidade.tipo === 'extra';
                                    const isDragging = draggedUnidadeId === unidade.id;
                                    const showDropBefore = dragOverLivroId === livro.id && dragOverIndex === idx;
                                    const hasProva = !isExtra && isProvaStep(livro.id, unidade.ordem + 1);

                                    return (
                                      <div key={unidade.id}>
                                        {showDropBefore && !draggingProva && (
                                          <div className="h-0.5 bg-primary mx-3 rounded-full my-1 transition-all" />
                                        )}
                                        <div
                                          draggable={!draggingProva}
                                          onDragStart={(e) => handleDragStart(e, unidade.id)}
                                          onDragOver={(e) => {
                                            e.preventDefault();
                                            if (draggingProva) {
                                              setProvaDropTarget(unidade.id);
                                            } else {
                                              handleDragOver(e, livro.id, idx);
                                            }
                                          }}
                                          onDrop={async (e) => {
                                            const provaData = e.dataTransfer.getData('prova-data');
                                            if (provaData) {
                                              await handleProvaDrop(e, livro.id, unidade.ordem + 1);
                                            } else {
                                              handleDrop(e, livro.id, idx);
                                            }
                                          }}
                                          onDragLeave={() => { if (draggingProva) setProvaDropTarget(null); }}
                                          onDragEnd={handleDragEnd}
                                          className={`border-l-2 pl-3 my-0.5 transition-all ${
                                            isExtra ? 'border-amber-400' : 'border-border'
                                          } ${isDragging ? 'opacity-40' : ''} ${
                                            provaDropTarget === unidade.id && !isExtra ? 'bg-destructive/10 ring-1 ring-destructive/30 rounded' : ''
                                          }`}
                                        >
                                          <div className="flex items-center justify-between py-1 cursor-pointer" onClick={() => toggle(expandedUnidades, setExpandedUnidades, unidade.id)}>
                                            <div className="flex items-center gap-2">
                                              <GripVertical className="h-3 w-3 text-muted-foreground cursor-grab" />
                                              {uOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                              {isExtra ? (
                                                <Star className="h-3 w-3 text-amber-500" />
                                              ) : (
                                                <Layers className="h-3 w-3 text-muted-foreground" />
                                              )}
                                              <span className="text-xs text-foreground">{unidade.nome}</span>
                                              {isExtra && (
                                                <Badge className="text-[9px] px-1.5 py-0 h-4 bg-amber-100 text-amber-700 border-amber-300 hover:bg-amber-100">
                                                  <Star className="h-2 w-2 mr-0.5" />Extra
                                                </Badge>
                                              )}
                                              {!isExtra && hasProva && (
                                                <Badge
                                                  variant="destructive"
                                                  className="text-[9px] px-1.5 py-0 h-4 gap-0.5 cursor-grab"
                                                  draggable
                                                  onDragStart={(e) => handleProvaDragStart(e, livro.id, unidade.ordem + 1)}
                                                  onClick={(e) => e.stopPropagation()}
                                                >
                                                  <ClipboardCheck className="h-2.5 w-2.5" />Prova
                                                </Badge>
                                              )}
                                              {!isExtra && !hasProva && draggingProva && (
                                                <span className="text-[9px] text-muted-foreground italic">Soltar prova aqui</span>
                                              )}
                                            </div>
                                            <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                                              {!isExtra && hasProva && (
                                                <Button variant="ghost" size="icon" className="h-6 w-6" title="Remover prova" onClick={() => handleRemoveProva(livro.id, unidade.ordem + 1)}>
                                                  <Trash2 className="h-2 w-2 text-destructive" />
                                                </Button>
                                              )}
                                              {!isExtra && !hasProva && (
                                                <Button variant="ghost" size="sm" className="h-6 text-xs px-2" title="Adicionar prova" onClick={() => handleAddProva(livro.id, unidade.ordem + 1)}>
                                                  <ClipboardCheck className="h-2 w-2 mr-1" />Prova
                                                </Button>
                                              )}
                                              {!isExtra && (
                                                <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={() => { setNewName(''); setShowAula(unidade.id); }}>
                                                  <Plus className="h-2 w-2 mr-1" />Aula
                                                </Button>
                                              )}
                                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteUnidade(unidade.id)}>
                                                <Trash2 className="h-2 w-2 text-destructive" />
                                              </Button>
                                            </div>
                                          </div>
                                          {uOpen && !isExtra && (
                                            <div className="pl-4 space-y-0.5">
                                              {unidadeAulas.map(aula => (
                                                <div key={aula.id} className="flex items-center justify-between py-0.5">
                                                  <div className="flex items-center gap-1">
                                                    <FileText className="h-3 w-3 text-muted-foreground" />
                                                    <span className="text-xs text-muted-foreground">{aula.nome}</span>
                                                  </div>
                                                  <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => deleteAula(aula.id)}>
                                                    <Trash2 className="h-2 w-2 text-destructive" />
                                                  </Button>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                  {/* Drop zone at end */}
                                  <div
                                    onDragOver={(e) => handleDragOver(e, livro.id, livroUnidades.length)}
                                    onDrop={(e) => handleDrop(e, livro.id, livroUnidades.length)}
                                    className="h-4"
                                  >
                                    {dragOverLivroId === livro.id && dragOverIndex === livroUnidades.length && (
                                      <div className="h-0.5 bg-primary mx-3 rounded-full my-1" />
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Dialogs */}
        <Dialog open={showCurso} onOpenChange={setShowCurso}>
          <DialogContent>
            <DialogHeader><DialogTitle>Novo Curso</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Input placeholder="Nome do curso" value={newName} onChange={e => setNewName(e.target.value)} />
              <div className="flex items-center gap-2">
                <label className="text-sm text-foreground">Cor:</label>
                <input type="color" value={newCor} onChange={e => setNewCor(e.target.value)} className="h-8 w-12 rounded border" />
              </div>
              <Button className="w-full" onClick={async () => { await createCurso({ nome: newName, cor: newCor } as any); setShowCurso(false); }}>Criar</Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!showLivro} onOpenChange={() => setShowLivro(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Novo Livro</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Input placeholder="Nome do livro" value={newName} onChange={e => setNewName(e.target.value)} />
              <Button className="w-full" onClick={async () => { await createLivro({ curso_id: showLivro!, nome: newName, ordem: livros.filter(l => l.curso_id === showLivro).length } as any); setShowLivro(null); }}>Criar</Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!showUnidade} onOpenChange={() => setShowUnidade(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Unidade</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Input placeholder="Nome da unidade" value={newName} onChange={e => setNewName(e.target.value)} />
              <Button className="w-full" onClick={async () => { await createUnidade({ livro_id: showUnidade!, nome: newName, ordem: unidades.filter(u => u.livro_id === showUnidade).length } as any); setShowUnidade(null); }}>Criar</Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!showAulaExtra} onOpenChange={() => setShowAulaExtra(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Aula Extra</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Input placeholder="Nome da aula extra (ex: Revisão, Atividade Especial)" value={newName} onChange={e => setNewName(e.target.value)} />
              <p className="text-xs text-muted-foreground">A aula extra será adicionada como um step adicional. Você pode arrastá-la para qualquer posição depois.</p>
              <Button className="w-full" onClick={async () => { await createAulaExtra(showAulaExtra!, newName); setShowAulaExtra(null); }}>
                <Star className="h-4 w-4 mr-2 text-amber-500" />Criar Aula Extra
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!showAula} onOpenChange={() => setShowAula(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Aula</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Input placeholder="Nome da aula" value={newName} onChange={e => setNewName(e.target.value)} />
              <Button className="w-full" onClick={async () => { await createAula({ unidade_id: showAula!, nome: newName, ordem: aulas.filter(a => a.unidade_id === showAula).length } as any); setShowAula(null); }}>Criar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
