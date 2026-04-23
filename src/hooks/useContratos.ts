import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface Contrato {
  id: string;
  escola_id: string;
  aluno_id: string;
  plano_id: string | null;
  turma_id: string | null;
  template_id: string | null;
  valor_mensalidade: number;
  valor_material: number;
  taxa_matricula: number;
  quantidade_parcelas: number;
  data_inicio: string;
  data_fim: string | null;
  status: 'ativo' | 'finalizado' | 'cancelado';
  contrato_pdf_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContratoTemplate {
  id: string;
  escola_id: string;
  nome: string;
  conteudo: string;
  clausulas: string[];
  ativo: boolean;
  is_global: boolean;
  razao_social: string | null;
  cnpj: string | null;
  endereco_escola: string | null;
  telefone_escola: string | null;
  cidade_franquia: string | null;
  socio_nome: string | null;
  socio_nacionalidade: string | null;
  socio_estado_civil: string | null;
  socio_profissao: string | null;
  socio_cpf: string | null;
  socio_rg: string | null;
  socio_endereco: string | null;
  socios: SocioData[];
  papel_timbrado_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface SocioData {
  nome: string;
  nacionalidade: string;
  estado_civil: string;
  profissao: string;
  cpf: string;
  rg: string;
  endereco: string;
}

export function useContratos() {
  const { escolaIds, isAdmin } = useAuth();
  const qc = useQueryClient();

  const { data: contratos = [], isLoading } = useQuery({
    queryKey: ['contratos', escolaIds, isAdmin],
    queryFn: async () => {
      let query = supabase
        .from('contratos')
        .select('*, alunos(nome, cpf), planos_precos(nome), turmas(nome)');
      if (!isAdmin) {
        query = query.in('escola_id', escolaIds);
      }
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: isAdmin || !!escolaIds?.length,
  });

  const { data: templates = [], isLoading: templatesLoading } = useQuery({
    queryKey: ['contrato_templates', escolaIds, isAdmin],
    queryFn: async () => {
      let query = supabase.from('contrato_templates').select('*');
      if (!isAdmin) {
        query = query.or(`is_global.eq.true,escola_id.in.(${escolaIds.join(',')})`);
      }
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      return (data as unknown as ContratoTemplate[]).map(t => ({
        ...t,
        socios: Array.isArray(t.socios) ? t.socios : [],
      }));
    },
    enabled: isAdmin || !!escolaIds?.length,
  });

  const createContrato = useMutation({
    mutationFn: async (contrato: any) => {
      const { error } = await supabase.from('contratos').insert(contrato);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['contratos'] }); toast.success('Contrato criado!'); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateContrato = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const { error } = await supabase.from('contratos').update(data).eq('id', id);
      if (error) throw error;

      // Sync aluno status when contrato status changes
      if (data.status) {
        const { data: contrato } = await supabase.from('contratos').select('aluno_id').eq('id', id).single();
        if (contrato?.aluno_id) {
          const alunoUpdate: any = {};
          if (data.status === 'cancelado') {
            alunoUpdate.status = 'cancelado';
            alunoUpdate.data_cancelamento = new Date().toISOString().split('T')[0];
          } else if (data.status === 'finalizado') {
            alunoUpdate.status = 'finalizado';
          } else if (data.status === 'ativo') {
            alunoUpdate.status = 'ativo';
            alunoUpdate.data_cancelamento = null;
          }
          if (Object.keys(alunoUpdate).length > 0) {
            await supabase.from('alunos').update(alunoUpdate).eq('id', contrato.aluno_id);
          }
        }
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['contratos'] }); qc.invalidateQueries({ queryKey: ['alunos'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const createTemplate = useMutation({
    mutationFn: async (template: any) => {
      const { error } = await supabase.from('contrato_templates').insert(template);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['contrato_templates'] }); toast.success('Template criado!'); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateTemplate = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const { error } = await supabase.from('contrato_templates').update(data).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['contrato_templates'] }); toast.success('Template atualizado!'); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('contrato_templates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['contrato_templates'] }); toast.success('Template removido!'); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteContrato = useMutation({
    mutationFn: async (id: string) => {
      // Buscar aluno_id do contrato para limpar receitas pendentes
      const { data: contrato } = await supabase.from('contratos').select('aluno_id').eq('id', id).single();
      if (contrato?.aluno_id) {
        await supabase.from('receitas').delete().eq('aluno_id', contrato.aluno_id).eq('pago', false);
      }
      const { error } = await supabase.from('contratos').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['contratos'] }); qc.invalidateQueries({ queryKey: ['receitas'] }); toast.success('Contrato removido!'); },
    onError: (e: any) => toast.error(e.message),
  });

  return { contratos, isLoading, templates, templatesLoading, createContrato, updateContrato, deleteContrato, createTemplate, updateTemplate, deleteTemplate };
}
