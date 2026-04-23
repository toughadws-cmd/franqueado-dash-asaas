import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface AsaasCobrancaRow {
  id: string;
  receita_id: string | null;
  asaas_payment_id: string;
  status: string;
  invoice_url: string | null;
  bank_slip_url: string | null;
  valor: number;
  valor_royalty: number | null;
  data_vencimento: string;
  data_pagamento: string | null;
}

// Lista todas as cobrancas Asaas das receitas atuais — para a UI saber se ja
// existe boleto e o link/status.
export function useAsaasCobrancasByReceitas(receitaIds: string[] | undefined) {
  return useQuery({
    queryKey: ['asaas_cobrancas_by_receitas', (receitaIds || []).slice().sort().join(',')],
    enabled: !!receitaIds && receitaIds.length > 0,
    queryFn: async (): Promise<Record<string, AsaasCobrancaRow>> => {
      const { data, error } = await supabase
        .from('asaas_cobrancas')
        .select('id, receita_id, asaas_payment_id, status, invoice_url, bank_slip_url, valor, valor_royalty, data_vencimento, data_pagamento')
        .in('receita_id', receitaIds || []);
      if (error) throw error;
      const map: Record<string, AsaasCobrancaRow> = {};
      (data || []).forEach((c: any) => { if (c.receita_id) map[c.receita_id] = c; });
      return map;
    },
  });
}

// Gera boleto Asaas para uma receita. Se faltar email, devolve erro com
// requer_email=true e o componente decide como pedir.
export function useGerarBoletoAsaas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { receitaId: string; emailOverride?: string }) => {
      const { data, error } = await supabase.functions.invoke('asaas-proxy', {
        body: {
          action: 'gerar_boleto_receita',
          receita_id: vars.receitaId,
          email_override: vars.emailOverride,
        },
      });

      // supabase-js esconde o body em 4xx/5xx — extrai pela response
      if (error) {
        let detalhe = error.message || 'Falha ao gerar boleto';
        try {
          const ctx: any = (error as any).context;
          if (ctx?.json) {
            const body = await ctx.json();
            if (body?.error) detalhe = body.error;
            if (body?.detalhes) {
              const ds = body.detalhes?.errors?.map((e: any) => e.description).join(' • ') || JSON.stringify(body.detalhes);
              detalhe = `${detalhe} — ${ds}`;
            }
          }
        } catch { /* ok */ }
        throw new Error(detalhe);
      }
      if ((data as any)?.error) {
        const err = new Error((data as any).error) as Error & { detalhes?: unknown; requer_cadastro?: boolean };
        err.detalhes = (data as any).detalhes;
        err.requer_cadastro = (data as any).requer_cadastro;
        throw err;
      }
      return data as { success: boolean; cobranca: AsaasCobrancaRow; ja_existia?: boolean };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['asaas_cobrancas_by_receitas'] });
      qc.invalidateQueries({ queryKey: ['receitas'] });
      if (res.ja_existia) {
        toast.info('Boleto ja existia para esta receita');
      } else {
        toast.success('Boleto Asaas gerado com sucesso');
      }
    },
    onError: (e: Error) => {
      toast.error(`Erro ao gerar boleto: ${e.message}`);
    },
  });
}
