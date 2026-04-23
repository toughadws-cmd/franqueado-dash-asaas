// =========================================================================
// asaas-cron-gerar-boletos
// Chamada pelo pg_cron (uma vez ao dia, padrao 6h da manha).
// Identifica receitas tipo='mensalidade', nao pagas, sem cobranca Asaas
// linkada, com data_vencimento exatamente N dias uteis a frente
// (default 10), e gera boleto/pix UNDEFINED para cada uma.
//
// Pula receitas onde:
//   - subconta da escola nao esta aprovada
//   - aluno nao tem cpf (do responsavel ou proprio)
//   - aluno nao tem email (do responsavel ou proprio) - "modo c" do usuario
//
// Auth: chamada com service_role key no header Authorization.
// =========================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

const ASAAS_BASES: Record<string, string> = {
  sandbox: "https://sandbox.asaas.com/api/v3",
  production: "https://api.asaas.com/v3",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function asaasFetch(apiKey: string, base: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      access_token: apiKey,
      ...(init.headers || {}),
    },
  });
  let data: any = null;
  try { data = await res.json(); } catch { data = { raw: await res.text() }; }
  return { status: res.status, data };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  // valida service_role (chamada interna)
  const authHeader = req.headers.get("Authorization") || "";
  const expected = `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`;
  if (authHeader !== expected) {
    return jsonResponse({ error: "Acesso negado (somente service role)" }, 403);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let body: any = {};
  try { body = await req.json(); } catch { /* ok, sem body */ }
  const diasUteis = Number(body.dias_uteis_antes ?? 10);

  // 1. calcula a data alvo (N dias uteis a partir de hoje)
  const { data: targetDateRow, error: dateErr } = await supabase
    .rpc("add_business_days", { p_date: new Date().toISOString().slice(0, 10), p_days: diasUteis });
  if (dateErr) return jsonResponse({ error: "Falha ao calcular data alvo", detalhes: dateErr.message }, 500);
  const targetDate = targetDateRow as string;

  // 2. config global (royalty, ambiente, walletId)
  const { data: config, error: cfgErr } = await supabase
    .from("asaas_config")
    .select("*")
    .eq("ativo", true)
    .maybeSingle();
  if (cfgErr || !config) return jsonResponse({ error: "asaas_config nao encontrado" }, 500);

  const ambiente = (config.ambiente || "sandbox") as keyof typeof ASAAS_BASES;
  const asaasBase = ASAAS_BASES[ambiente];
  const royalty = Number(config.royalty_valor_fixo || 0);

  // 3. busca receitas-alvo (mensalidade nao paga, com vencimento na data exata,
  //    sem cobranca Asaas linkada)
  const { data: receitas, error: recErr } = await supabase
    .from("receitas")
    .select("id, escola_id, aluno_id, valor, data_vencimento, tipo, mes_referencia, ano_referencia, alunos:aluno_id(id, nome, cpf, email, responsavel_nome, responsavel_cpf, responsavel_telefone, responsavel_email)")
    .eq("tipo", "mensalidade")
    .eq("pago", false)
    .eq("data_vencimento", targetDate);
  if (recErr) return jsonResponse({ error: "Falha ao buscar receitas", detalhes: recErr.message }, 500);

  const stats = {
    target_date: targetDate,
    candidatas: receitas?.length || 0,
    geradas: 0,
    puladas_ja_tinha: 0,
    puladas_sem_subconta: 0,
    puladas_sem_email: 0,
    puladas_sem_cpf: 0,
    erros: [] as Array<{ receita_id: string; motivo: string }>,
  };

  if (!receitas || receitas.length === 0) return jsonResponse({ ok: true, stats });

  // cache de subcontas + apikeys + clientes pra evitar requisicoes repetidas
  const subcontaCache: Record<string, { id: string; status: string; apiKey: string | null }> = {};
  const clienteCacheKey = (escolaId: string, alunoId: string | null) => `${escolaId}:${alunoId}`;
  const clienteCache: Record<string, { id: string; asaas_customer_id: string }> = {};

  for (const r of receitas as any[]) {
    try {
      const aluno = r.alunos;
      if (!aluno) {
        stats.puladas_sem_cpf++; // sem aluno = sem dados
        continue;
      }

      // checa subconta
      let sc = subcontaCache[r.escola_id];
      if (!sc) {
        const { data: scRow } = await supabase
          .from("asaas_subcontas")
          .select("id, status")
          .eq("escola_id", r.escola_id)
          .maybeSingle();
        if (!scRow || scRow.status !== "aprovada") {
          subcontaCache[r.escola_id] = { id: "", status: scRow?.status || "inexistente", apiKey: null };
          stats.puladas_sem_subconta++;
          continue;
        }
        const { data: keyRow } = await supabase.rpc("asaas_get_subconta_apikey", { p_subconta_id: scRow.id });
        sc = { id: scRow.id, status: scRow.status, apiKey: keyRow as string };
        subcontaCache[r.escola_id] = sc;
      }
      if (!sc.apiKey) { stats.puladas_sem_subconta++; continue; }

      // determina pagador
      const useResp = !!(aluno.responsavel_nome && aluno.responsavel_cpf);
      const nome = useResp ? aluno.responsavel_nome : aluno.nome;
      const cpf = (useResp ? aluno.responsavel_cpf : aluno.cpf)?.replace(/\D/g, "");
      const email = (useResp ? aluno.responsavel_email : aluno.email) || null;
      const tel = (useResp ? aluno.responsavel_telefone : null);

      if (!cpf) { stats.puladas_sem_cpf++; continue; }
      // email e opcional - Asaas nao envia notificacao

      // acha/cria cliente Asaas
      const cKey = clienteCacheKey(r.escola_id, r.aluno_id);
      let cliente = clienteCache[cKey];
      if (!cliente) {
        const { data: cliExist } = await supabase
          .from("asaas_clientes")
          .select("id, asaas_customer_id")
          .eq("escola_id", r.escola_id)
          .eq("aluno_id", r.aluno_id)
          .maybeSingle();

        if (cliExist) {
          cliente = cliExist;
        } else {
          const telDigits = (tel || "").replace(/\D/g, "");
          const custPayload: Record<string, unknown> = {
            name: nome,
            cpfCnpj: cpf,
            email: email || undefined,
            notificationDisabled: true,
          };
          if (telDigits.length === 11) custPayload.mobilePhone = telDigits;
          else if (telDigits.length === 10) custPayload.phone = telDigits;

          const { status: cs, data: cd } = await asaasFetch(sc.apiKey, asaasBase, "/customers", {
            method: "POST",
            body: JSON.stringify(custPayload),
          });
          if (cs >= 400) {
            stats.erros.push({ receita_id: r.id, motivo: `criar customer: ${JSON.stringify(cd)}` });
            continue;
          }
          const { data: savedCli } = await supabase
            .from("asaas_clientes")
            .insert({
              escola_id: r.escola_id,
              aluno_id: r.aluno_id,
              asaas_customer_id: cd.id,
              nome,
              cpf_cnpj: cpf,
              email,
              telefone: tel,
              raw_response: cd,
            })
            .select("id, asaas_customer_id")
            .single();
          cliente = savedCli!;
        }
        clienteCache[cKey] = cliente;
      }

      // ja existe cobranca pra essa receita?
      const { data: cobExist } = await supabase
        .from("asaas_cobrancas")
        .select("id")
        .eq("receita_id", r.id)
        .maybeSingle();
      if (cobExist) { stats.puladas_ja_tinha++; continue; }

      // cria cobranca UNDEFINED com royalty fixo
      const splitConfig = royalty > 0
        ? [{ walletId: config.wallet_id_matriz, fixedValue: royalty }]
        : undefined;

      const descricao = `Mensalidade ${String(r.mes_referencia).padStart(2, "0")}/${r.ano_referencia} - ${aluno.nome}`;

      const { status: ps, data: pd } = await asaasFetch(sc.apiKey, asaasBase, "/payments", {
        method: "POST",
        body: JSON.stringify({
          customer: cliente.asaas_customer_id,
          billingType: "UNDEFINED",
          value: Number(r.valor),
          dueDate: r.data_vencimento,
          description: descricao,
          externalReference: r.id,
          split: splitConfig,
        }),
      });
      if (ps >= 400) {
        stats.erros.push({ receita_id: r.id, motivo: `criar payment: ${JSON.stringify(pd)}` });
        continue;
      }

      await supabase.from("asaas_cobrancas").insert({
        escola_id: r.escola_id,
        asaas_cliente_id: cliente.id,
        receita_id: r.id,
        asaas_payment_id: pd.id,
        status: pd.status || "PENDING",
        billing_type: "UNDEFINED",
        valor: Number(r.valor),
        valor_royalty: splitConfig ? royalty : null,
        data_vencimento: r.data_vencimento,
        invoice_url: pd.invoiceUrl,
        bank_slip_url: pd.bankSlipUrl,
        descricao,
        raw_response: pd,
      });
      stats.geradas++;
    } catch (e) {
      stats.erros.push({ receita_id: r.id, motivo: (e as Error).message });
    }
  }

  // grava resumo da execucao no asaas_cron_config
  await supabase.from("asaas_cron_config")
    .update({ ultima_execucao: new Date().toISOString(), ultimo_resultado: stats })
    .eq("ativo", true);

  return jsonResponse({ ok: true, stats });
});
