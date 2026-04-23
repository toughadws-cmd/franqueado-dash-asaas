import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type SubcontaStatus = 'pendente' | 'em_analise' | 'aprovada' | 'rejeitada' | 'bloqueada';

export interface AsaasSubconta {
  id: string;
  escola_id: string;
  asaas_account_id: string | null;
  wallet_id: string | null;
  api_key_vault_id: string | null;
  status: SubcontaStatus;
  motivo_rejeicao: string | null;
  cpf_cnpj: string | null;
  razao_social: string | null;
  nome_fantasia: string | null;
  email: string | null;
  telefone: string | null;
  data_nascimento: string | null;
  renda_mensal: number | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  raw_response: any;
  created_at: string;
  updated_at: string;
}

export interface CriarSubcontaInput {
  escola_id: string;
  razao_social: string;
  nome_fantasia?: string;
  cpf_cnpj: string;
  email: string;
  telefone: string;
  data_nascimento: string;
  renda_mensal: number;
  cep: string;
  endereco: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  estado: string;
}

export function useAsaasSubconta(escolaId: string | undefined) {
  return useQuery({
    queryKey: ['asaas_subconta', escolaId],
    enabled: !!escolaId,
    queryFn: async (): Promise<AsaasSubconta | null> => {
      const { data, error } = await supabase
        .from('asaas_subcontas')
        .select('*')
        .eq('escola_id', escolaId!)
        .maybeSingle();
      if (error) throw error;
      return (data as AsaasSubconta) || null;
    },
  });
}

export function useCriarSubconta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CriarSubcontaInput) => {
      const { escola_id, ...dados } = input;
      const { data, error } = await supabase.functions.invoke('asaas-proxy', {
        body: { action: 'criar_subconta', escola_id, dados },
      });
      if (error) throw new Error(error.message);
      if ((data as any)?.error) {
        const detalhes = (data as any).detalhes;
        const detail = detalhes?.errors?.map((e: any) => e.description).join(' • ') || JSON.stringify(detalhes || '');
        throw new Error(`${(data as any).error}${detail ? ` — ${detail}` : ''}`);
      }
      return (data as any).subconta as AsaasSubconta;
    },
    onSuccess: (sub) => {
      qc.invalidateQueries({ queryKey: ['asaas_subconta', sub.escola_id] });
      toast.success('Subconta enviada para análise no Asaas');
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}
