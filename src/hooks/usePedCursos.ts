import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface PedCurso {
  id: string;
  nome: string;
  cor: string;
  faixa_etaria_min: number | null;
  faixa_etaria_max: number | null;
  ativo: boolean;
}

export interface PedLivro {
  id: string;
  curso_id: string;
  nome: string;
  ordem: number;
  total_aulas: number;
  ativo: boolean;
}

export interface PedUnidade {
  id: string;
  livro_id: string;
  nome: string;
  ordem: number;
  tipo: string;
}

export interface PedAula {
  id: string;
  unidade_id: string;
  nome: string;
  ordem: number;
}

export const usePedCursos = () => {
  const [cursos, setCursos] = useState<PedCurso[]>([]);
  const [livros, setLivros] = useState<PedLivro[]>([]);
  const [unidades, setUnidades] = useState<PedUnidade[]>([]);
  const [aulas, setAulas] = useState<PedAula[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchAll = async () => {
    setLoading(true);
    const [c, l, u, a] = await Promise.all([
      supabase.from('ped_cursos').select('*').order('nome'),
      supabase.from('ped_livros').select('*').order('ordem'),
      supabase.from('ped_unidades').select('*').order('ordem'),
      supabase.from('ped_aulas').select('*').order('ordem'),
    ]);
    if (c.data) setCursos(c.data as PedCurso[]);
    if (l.data) setLivros(l.data as PedLivro[]);
    if (u.data) setUnidades(u.data as PedUnidade[]);
    if (a.data) setAulas(a.data as PedAula[]);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const createCurso = async (data: Partial<PedCurso>) => {
    const { error } = await supabase.from('ped_cursos').insert(data as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    toast({ title: 'Curso criado' }); fetchAll(); return { error: null };
  };

  const updateCurso = async (id: string, data: Partial<PedCurso>) => {
    const { error } = await supabase.from('ped_cursos').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const deleteCurso = async (id: string) => {
    const { error } = await supabase.from('ped_cursos').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const createLivro = async (data: Partial<PedLivro>) => {
    const { error } = await supabase.from('ped_livros').insert(data as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    toast({ title: 'Livro criado' }); fetchAll(); return { error: null };
  };

  const updateLivro = async (id: string, data: Partial<PedLivro>) => {
    const { error } = await supabase.from('ped_livros').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const deleteLivro = async (id: string) => {
    const { error } = await supabase.from('ped_livros').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const createUnidade = async (data: Partial<PedUnidade>) => {
    const { error } = await supabase.from('ped_unidades').insert(data as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const updateUnidade = async (id: string, data: Partial<PedUnidade>) => {
    const { error } = await supabase.from('ped_unidades').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const deleteUnidade = async (id: string) => {
    // Check if it's an extra unit to decrement total_aulas
    const unidade = unidades.find(u => u.id === id);
    if (unidade && unidade.tipo === 'extra') {
      const livro = livros.find(l => l.id === unidade.livro_id);
      if (livro) {
        await supabase.from('ped_livros').update({ total_aulas: Math.max(0, livro.total_aulas - 1) } as any).eq('id', livro.id);
      }
    }
    const { error } = await supabase.from('ped_unidades').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const createAulaExtra = async (livroId: string, nome: string) => {
    const livroUnidades = unidades.filter(u => u.livro_id === livroId);
    const maxOrdem = livroUnidades.length > 0 ? Math.max(...livroUnidades.map(u => u.ordem)) + 1 : 0;
    const { error } = await supabase.from('ped_unidades').insert({
      livro_id: livroId,
      nome,
      ordem: maxOrdem,
      tipo: 'extra',
    } as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    // Increment total_aulas
    const livro = livros.find(l => l.id === livroId);
    if (livro) {
      await supabase.from('ped_livros').update({ total_aulas: livro.total_aulas + 1 } as any).eq('id', livroId);
    }
    toast({ title: 'Aula extra criada' });
    fetchAll();
    return { error: null };
  };

  const reorderUnidades = async (livroId: string, orderedIds: string[]) => {
    const updates = orderedIds.map((id, index) =>
      supabase.from('ped_unidades').update({ ordem: index } as any).eq('id', id)
    );
    await Promise.all(updates);
    fetchAll();
  };

  const createAula = async (data: Partial<PedAula>) => {
    const { error } = await supabase.from('ped_aulas').insert(data as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const updateAula = async (id: string, data: Partial<PedAula>) => {
    const { error } = await supabase.from('ped_aulas').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  const deleteAula = async (id: string) => {
    const { error } = await supabase.from('ped_aulas').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchAll(); return { error: null };
  };

  return {
    cursos, livros, unidades, aulas, loading, fetchAll,
    createCurso, updateCurso, deleteCurso,
    createLivro, updateLivro, deleteLivro,
    createUnidade, updateUnidade, deleteUnidade,
    createAulaExtra, reorderUnidades,
    createAula, updateAula, deleteAula,
  };
};
