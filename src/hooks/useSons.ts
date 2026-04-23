import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Son {
  id: string;
  nome: string;
  emoji: string;
  arquivo_url: string;
  imagem_url: string | null;
  mensagem: string | null;
  ativo: boolean;
  ordem: number;
  created_at: string;
  updated_at: string;
}

export interface CreateSonData {
  nome: string;
  emoji: string;
  arquivo: File;
  imagem?: File;
  mensagem?: string;
  ordem?: number;
}

export interface UpdateSonData {
  nome?: string;
  emoji?: string;
  arquivo?: File;
  imagem?: File;
  mensagem?: string;
  ativo?: boolean;
  ordem?: number;
}

export function useSons() {
  const [sons, setSons] = useState<Son[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchSons = async () => {
    try {
      setLoading(true);
      // Using any to bypass type checking since the table was just created
      const { data, error } = await (supabase as any)
        .from('sons')
        .select('*')
        .order('ordem', { ascending: true });

      if (error) throw error;
      setSons((data as Son[]) || []);
    } catch (err: any) {
      setError(err.message);
      toast({
        title: 'Erro ao carregar sons',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const uploadFile = async (file: File, folder: string = ''): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${folder ? folder + '/' : ''}${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('sounds')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from('sounds').getPublicUrl(fileName);
    return data.publicUrl;
  };

  const deleteFile = async (url: string) => {
    try {
      const path = url.split('/sounds/')[1];
      if (path) {
        await supabase.storage.from('sounds').remove([path]);
      }
    } catch (err) {
      console.error('Error deleting file:', err);
    }
  };

  const createSon = async (data: CreateSonData): Promise<Son | null> => {
    try {
      const arquivo_url = await uploadFile(data.arquivo, 'audio');
      let imagem_url = null;
      
      if (data.imagem) {
        imagem_url = await uploadFile(data.imagem, 'images');
      }

      const { data: newSon, error } = await (supabase as any)
        .from('sons')
        .insert({
          nome: data.nome,
          emoji: data.emoji,
          arquivo_url,
          imagem_url,
          mensagem: data.mensagem || null,
          ordem: data.ordem ?? 0,
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: 'Som criado',
        description: `O som "${data.nome}" foi adicionado com sucesso.`,
      });

      await fetchSons();
      return newSon as Son;
    } catch (err: any) {
      toast({
        title: 'Erro ao criar som',
        description: err.message,
        variant: 'destructive',
      });
      return null;
    }
  };

  const updateSon = async (id: string, data: UpdateSonData): Promise<Son | null> => {
    try {
      const updateData: Record<string, any> = {};

      if (data.nome !== undefined) updateData.nome = data.nome;
      if (data.emoji !== undefined) updateData.emoji = data.emoji;
      if (data.ativo !== undefined) updateData.ativo = data.ativo;
      if (data.ordem !== undefined) updateData.ordem = data.ordem;

      if (data.mensagem !== undefined) updateData.mensagem = data.mensagem;

      if (data.arquivo) {
        // Get current file to delete
        const currentSon = sons.find(s => s.id === id);
        if (currentSon) {
          await deleteFile(currentSon.arquivo_url);
        }
        updateData.arquivo_url = await uploadFile(data.arquivo, 'audio');
      }

      if (data.imagem) {
        // Get current image to delete
        const currentSon = sons.find(s => s.id === id);
        if (currentSon?.imagem_url) {
          await deleteFile(currentSon.imagem_url);
        }
        updateData.imagem_url = await uploadFile(data.imagem, 'images');
      }

      const { data: updatedSon, error } = await (supabase as any)
        .from('sons')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      toast({
        title: 'Som atualizado',
        description: 'As alterações foram salvas com sucesso.',
      });

      await fetchSons();
      return updatedSon as Son;
    } catch (err: any) {
      toast({
        title: 'Erro ao atualizar som',
        description: err.message,
        variant: 'destructive',
      });
      return null;
    }
  };

  const deleteSon = async (id: string): Promise<boolean> => {
    try {
      const son = sons.find(s => s.id === id);
      if (son) {
        await deleteFile(son.arquivo_url);
      }

      const { error } = await (supabase as any).from('sons').delete().eq('id', id);

      if (error) throw error;

      toast({
        title: 'Som removido',
        description: 'O som foi removido com sucesso.',
      });

      await fetchSons();
      return true;
    } catch (err: any) {
      toast({
        title: 'Erro ao remover som',
        description: err.message,
        variant: 'destructive',
      });
      return false;
    }
  };

  const toggleAtivo = async (id: string, ativo: boolean): Promise<boolean> => {
    try {
      const { error } = await (supabase as any)
        .from('sons')
        .update({ ativo })
        .eq('id', id);

      if (error) throw error;

      await fetchSons();
      return true;
    } catch (err: any) {
      toast({
        title: 'Erro ao alterar status',
        description: err.message,
        variant: 'destructive',
      });
      return false;
    }
  };

  useEffect(() => {
    fetchSons();
  }, []);

  return {
    sons,
    loading,
    error,
    fetchSons,
    createSon,
    updateSon,
    deleteSon,
    toggleAtivo,
  };
}
