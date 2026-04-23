import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

export interface MktTemplate {
  id: string;
  titulo: string;
  descricao: string | null;
  categoria: string | null;
  formato: string;
  campanha: string | null;
  imagem_base_url: string | null;
  largura: number;
  altura: number;
  status: string;
  created_by: string;
  escola_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface MktTemplateCampo {
  id: string;
  template_id: string;
  tipo: string;
  label: string;
  valor_padrao: string | null;
  placeholder: string | null;
  pos_x: number;
  pos_y: number;
  largura: number;
  altura: number;
  fonte: string | null;
  tamanho_fonte: number | null;
  cor: string | null;
  alinhamento: string | null;
  max_caracteres: number | null;
  fonte_travada: boolean;
  cor_travada: boolean;
  ordem: number;
  created_at: string;
}

export interface MktProjeto {
  id: string;
  template_id: string;
  user_id: string;
  escola_id: string | null;
  titulo: string;
  dados: Record<string, string>;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface MktCategoria {
  id: string;
  nome: string;
  created_at: string;
}

export function useMarketingTemplates() {
  const { user, isAdmin } = useAuth();
  const [templates, setTemplates] = useState<MktTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('mkt_templates')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTemplates((data as any) || []);
    } catch (e: any) {
      console.error('Error fetching templates:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTemplates(); }, []);

  const createTemplate = async (data: Partial<MktTemplate>) => {
    if (!user) return null;
    const { data: result, error } = await supabase
      .from('mkt_templates')
      .insert({ ...data, created_by: user.id } as any)
      .select()
      .single();
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return null; }
    await fetchTemplates();
    return result;
  };

  const updateTemplate = async (id: string, data: Partial<MktTemplate>) => {
    const { error } = await supabase.from('mkt_templates').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return false; }
    await fetchTemplates();
    return true;
  };

  const deleteTemplate = async (id: string) => {
    const { error } = await supabase.from('mkt_templates').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return false; }
    await fetchTemplates();
    return true;
  };

  return { templates, loading, fetchTemplates, createTemplate, updateTemplate, deleteTemplate };
}

export function useTemplateCampos(templateId: string | undefined) {
  const [campos, setCampos] = useState<MktTemplateCampo[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCampos = async () => {
    if (!templateId) { setCampos([]); setLoading(false); return; }
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('mkt_template_campos')
        .select('*')
        .eq('template_id', templateId)
        .order('ordem');
      if (error) throw error;
      setCampos((data as any) || []);
    } catch (e: any) {
      console.error('Error fetching campos:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCampos(); }, [templateId]);

  const addCampo = async (campo: Partial<MktTemplateCampo>) => {
    const { data, error } = await supabase.from('mkt_template_campos').insert(campo as any).select().single();
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return null; }
    await fetchCampos();
    return data;
  };

  const updateCampo = async (id: string, data: Partial<MktTemplateCampo>) => {
    const { error } = await supabase.from('mkt_template_campos').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return false; }
    await fetchCampos();
    return true;
  };

  const deleteCampo = async (id: string) => {
    const { error } = await supabase.from('mkt_template_campos').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return false; }
    await fetchCampos();
    return true;
  };

  return { campos, loading, fetchCampos, addCampo, updateCampo, deleteCampo };
}

export function useMarketingProjetos() {
  const { user } = useAuth();
  const [projetos, setProjetos] = useState<MktProjeto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProjetos = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('mkt_projetos')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      setProjetos((data as any) || []);
    } catch (e: any) {
      console.error('Error fetching projetos:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjetos(); }, [user]);

  const saveProjeto = async (data: Partial<MktProjeto>) => {
    if (!user) return null;
    const payload = { ...data, user_id: user.id } as any;
    if (data.id) {
      const { error } = await supabase.from('mkt_projetos').update(payload).eq('id', data.id);
      if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return null; }
    } else {
      const { error } = await supabase.from('mkt_projetos').insert(payload);
      if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return null; }
    }
    await fetchProjetos();
    return true;
  };

  const deleteProjeto = async (id: string) => {
    const { error } = await supabase.from('mkt_projetos').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return false; }
    await fetchProjetos();
    return true;
  };

  return { projetos, loading, fetchProjetos, saveProjeto, deleteProjeto };
}

export function useMarketingCategorias() {
  const [categorias, setCategorias] = useState<MktCategoria[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCategorias = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('mkt_categorias').select('*').order('nome');
      if (error) throw error;
      setCategorias((data as any) || []);
    } catch (e: any) {
      console.error('Error fetching categorias:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCategorias(); }, []);

  const addCategoria = async (nome: string) => {
    const { error } = await supabase.from('mkt_categorias').insert({ nome } as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return false; }
    await fetchCategorias();
    return true;
  };

  const deleteCategoria = async (id: string) => {
    const { error } = await supabase.from('mkt_categorias').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return false; }
    await fetchCategorias();
    return true;
  };

  return { categorias, loading, fetchCategorias, addCategoria, deleteCategoria };
}
