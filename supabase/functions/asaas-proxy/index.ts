// =========================================================================
// asaas-proxy
// Proxy autenticado entre o frontend (usuario logado no Supabase) e a API
// do Asaas. O frontend NUNCA fala direto com o Asaas: nao expoe API key,
// nao expoe walletId da matriz, e o backend valida permissao por escola.
//
// Acoes suportadas (via body.action):
//   - "criar_subconta"    -> cria subconta Asaas para uma escola
//   - "atualizar_subconta"-> atualiza dados KYC da subconta
//   - "criar_cliente"     -> cria customer Asaas vinculado a um aluno
//   - "criar_cobranca"    -> cria payment avulso (boleto/pix/cartao)
//   - "criar_assinatura"  -> cria subscription (mensalidade recorrente)
//   - "cancelar_cobranca" -> deleta payment
//   - "cancelar_assinatura"
//   - "consultar_saldo"   -> saldo da subconta
//
// Secrets necessarios:
//   ASAAS_API_KEY_MATRIZ  -> api key da conta principal (matriz)
//   ASAAS_ENV             -> "sandbox" | "production"
// =========================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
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

function getAsaasBase(): string {
  const env = (Deno.env.get("ASAAS_ENV") || "sandbox").toLowerCase();
  return ASAAS_BASES[env] || ASAAS_BASES.sandbox;
}

async function asaasFetch(
  apiKey: string,
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; data: any }> {
  const url = `${getAsaasBase()}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "FranqueadoDash/1.0",
      access_token: apiKey,
      ...(init.headers || {}),
    },
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = { raw: await res.text() };
  }
  return { status: res.status, data };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  // valida JWT do usuario chamando supabase com o token do header
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "Token de autenticacao obrigatorio" }, 401);
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const ASAAS_API_KEY_MATRIZ = Deno.env.get("ASAAS_API_KEY_MATRIZ");

  if (!ASAAS_API_KEY_MATRIZ) {
    return jsonResponse({ error: "ASAAS_API_KEY_MATRIZ nao configurada nos secrets" }, 500);
  }

  // cliente "como usuario" para validar identidade + cliente service_role para escrever
  const supabaseUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  const { data: userData, error: userErr } = await supabaseUser.auth.getUser();
  if (userErr || !userData?.user) return jsonResponse({ error: "Sessao invalida" }, 401);
  const userId = userData.user.id;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Body invalido" }, 400);
  }

  const action: string = body.action;
  if (!action) return jsonResponse({ error: "Campo 'action' obrigatorio" }, 400);

  // valida acesso a escola para a maioria das acoes
  async function ensureEscolaAccess(escolaId: string) {
    const { data: hasAccess } = await supabaseAdmin.rpc("user_has_escola_access", {
      _user_id: userId,
      _escola_id: escolaId,
    });
    if (!hasAccess) {
      const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });
      if (!isAdmin) throw new Error("Sem permissao para esta escola");
    }
  }

  // pega config da matriz (walletId, royalty, ambiente)
  async function getConfig() {
    const { data, error } = await supabaseAdmin
      .from("asaas_config")
      .select("*")
      .eq("ativo", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("asaas_config nao configurada");
    return data;
  }

  // pega api key de uma subconta via vault
  async function getSubcontaApiKey(subcontaId: string): Promise<string> {
    const { data, error } = await supabaseAdmin.rpc("asaas_get_subconta_apikey", {
      p_subconta_id: subcontaId,
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error("API key da subconta nao encontrada");
    return data as string;
  }

  try {
    switch (action) {
      // ---------------------------------------------------------------
      case "criar_subconta": {
        const { escola_id, dados } = body;
        if (!escola_id || !dados) return jsonResponse({ error: "escola_id e dados obrigatorios" }, 400);
        await ensureEscolaAccess(escola_id);

        // ja existe?
        const { data: existing } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id, status, asaas_account_id")
          .eq("escola_id", escola_id)
          .maybeSingle();

        if (existing && existing.asaas_account_id) {
          return jsonResponse({ error: "Subconta ja criada para esta escola", subconta: existing }, 409);
        }

        // Asaas espera 'phone' (fixo, 10 digitos) e 'mobilePhone' (celular, 11 digitos)
        // separados. Aceitamos 'telefone' como fallback (decide pelo tamanho).
        const onlyDigits = (v?: string) => (v || "").toString().replace(/\D/g, "");
        const celularDigits = onlyDigits(dados.celular || dados.telefone);
        const fixoDigits = onlyDigits(dados.telefone_fixo || (dados.telefone && dados.celular ? dados.telefone : ""));

        const payload: Record<string, unknown> = {
          name: dados.razao_social || dados.nome_fantasia,
          email: dados.email,
          loginEmail: dados.email,
          cpfCnpj: onlyDigits(dados.cpf_cnpj),
          birthDate: dados.data_nascimento,
          companyType: dados.company_type,        // opcional p/ PJ: MEI | LIMITED | INDIVIDUAL | ASSOCIATION
          incomeValue: dados.renda_mensal,
          address: dados.endereco,
          addressNumber: dados.numero,
          complement: dados.complemento,
          province: dados.bairro,
          postalCode: onlyDigits(dados.cep),
          city: dados.cidade,
          state: dados.estado,
        };

        if (celularDigits.length === 11) payload.mobilePhone = celularDigits;
        if (fixoDigits.length === 10) payload.phone = fixoDigits;
        // se nao mandou nenhum dos dois e telefone tem 11 digitos, manda como mobile
        if (!payload.mobilePhone && !payload.phone && celularDigits.length === 11) {
          payload.mobilePhone = celularDigits;
        }

        const { status, data } = await asaasFetch(ASAAS_API_KEY_MATRIZ, "/accounts", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        if (status >= 400) {
          return jsonResponse({ error: "Asaas rejeitou a criacao", detalhes: data }, status);
        }

        // upsert na tabela
        const subcontaRow = {
          escola_id,
          asaas_account_id: data.id,
          wallet_id: data.walletId,
          status: "em_analise" as const,
          cpf_cnpj: dados.cpf_cnpj,
          razao_social: dados.razao_social,
          nome_fantasia: dados.nome_fantasia,
          email: dados.email,
          telefone: dados.telefone,
          data_nascimento: dados.data_nascimento,
          renda_mensal: dados.renda_mensal,
          cep: dados.cep,
          endereco: dados.endereco,
          numero: dados.numero,
          complemento: dados.complemento,
          bairro: dados.bairro,
          cidade: dados.cidade,
          estado: dados.estado,
          raw_response: data,
          created_by: userId,
        };

        const { data: saved, error: saveErr } = await supabaseAdmin
          .from("asaas_subcontas")
          .upsert(subcontaRow, { onConflict: "escola_id" })
          .select()
          .single();

        if (saveErr) return jsonResponse({ error: saveErr.message }, 500);

        // grava api key no vault (vem em data.apiKey)
        if (data.apiKey) {
          const { error: vaultErr } = await supabaseAdmin.rpc("asaas_store_subconta_apikey", {
            p_subconta_id: saved.id,
            p_api_key: data.apiKey,
          });
          if (vaultErr) {
            return jsonResponse({
              error: "Subconta criada no Asaas mas falhou ao salvar api_key no vault",
              detalhes: vaultErr.message,
              subconta: saved,
            }, 500);
          }
        }

        // re-le pra retornar o registro com api_key_vault_id atualizado
        const { data: refreshed } = await supabaseAdmin
          .from("asaas_subcontas")
          .select()
          .eq("id", saved.id)
          .single();

        return jsonResponse({ success: true, subconta: refreshed || saved });
      }

      // ---------------------------------------------------------------
      case "criar_cliente": {
        const { escola_id, aluno_id, nome, cpf_cnpj, email, telefone } = body;
        if (!escola_id || !nome) return jsonResponse({ error: "escola_id e nome obrigatorios" }, 400);
        await ensureEscolaAccess(escola_id);

        const { data: subconta } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id, status")
          .eq("escola_id", escola_id)
          .maybeSingle();

        if (!subconta || subconta.status !== "aprovada") {
          return jsonResponse({ error: "Subconta nao aprovada para esta escola" }, 400);
        }

        const onlyDigitsCli = (v?: string) => (v || "").toString().replace(/\D/g, "");
        const telDigits = onlyDigitsCli(telefone);
        const customerPayload: Record<string, unknown> = {
          name: nome,
          cpfCnpj: onlyDigitsCli(cpf_cnpj) || undefined,
          email: email || undefined,
          notificationDisabled: true,        // Asaas nao envia email/sms ao pagador
        };
        if (telDigits.length === 11) customerPayload.mobilePhone = telDigits;
        else if (telDigits.length === 10) customerPayload.phone = telDigits;

        const apiKey = await getSubcontaApiKey(subconta.id);
        const { status, data } = await asaasFetch(apiKey, "/customers", {
          method: "POST",
          body: JSON.stringify(customerPayload),
        });

        if (status >= 400) return jsonResponse({ error: "Falha ao criar cliente", detalhes: data }, status);

        const { data: saved, error: saveErr } = await supabaseAdmin
          .from("asaas_clientes")
          .insert({
            escola_id,
            aluno_id: aluno_id || null,
            asaas_customer_id: data.id,
            nome,
            cpf_cnpj,
            email,
            telefone,
            raw_response: data,
          })
          .select()
          .single();

        if (saveErr) return jsonResponse({ error: saveErr.message }, 500);
        return jsonResponse({ success: true, cliente: saved });
      }

      // ---------------------------------------------------------------
      // gerar_boleto_receita
      // Pega uma receita existente (tipo mensalidade), determina o pagador
      // (responsavel ou aluno como fallback), cria/reusa cliente Asaas e
      // gera a cobranca UNDEFINED (boleto + pix). Linka receita_id.
      // Body: { receita_id, email_override? }
      // email_override: passado pelo botao manual quando o aluno nao tem email
      // ---------------------------------------------------------------
      case "gerar_boleto_receita": {
        const { receita_id, email_override } = body;
        if (!receita_id) return jsonResponse({ error: "receita_id obrigatorio" }, 400);

        // 1. carrega receita + aluno
        const { data: receita, error: recErr } = await supabaseAdmin
          .from("receitas")
          .select("id, escola_id, aluno_id, valor, data_vencimento, tipo, pago, mes_referencia, ano_referencia, alunos:aluno_id(id, nome, cpf, email, responsavel_nome, responsavel_cpf, responsavel_telefone, responsavel_email)")
          .eq("id", receita_id)
          .single();
        if (recErr || !receita) return jsonResponse({ error: "Receita nao encontrada" }, 404);
        if (receita.pago) return jsonResponse({ error: "Receita ja paga" }, 400);

        await ensureEscolaAccess(receita.escola_id);

        // ja existe cobranca para essa receita?
        const { data: existing } = await supabaseAdmin
          .from("asaas_cobrancas")
          .select("id, asaas_payment_id, invoice_url, status")
          .eq("receita_id", receita_id)
          .maybeSingle();
        if (existing) {
          return jsonResponse({ success: true, cobranca: existing, ja_existia: true });
        }

        // 2. checa subconta aprovada
        const { data: subconta } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id, status")
          .eq("escola_id", receita.escola_id)
          .maybeSingle();
        if (!subconta || subconta.status !== "aprovada") {
          return jsonResponse({ error: "Subconta da escola nao esta aprovada no Asaas" }, 400);
        }
        const apiKey = await getSubcontaApiKey(subconta.id);

        // 3. determina pagador: responsavel se preenchido, senao aluno
        const aluno = (receita as any).alunos;
        if (!aluno) return jsonResponse({ error: "Receita sem aluno vinculado" }, 400);

        const useResponsavel = !!(aluno.responsavel_nome && aluno.responsavel_cpf);
        const pagadorNome = useResponsavel ? aluno.responsavel_nome : aluno.nome;
        const pagadorCpf = useResponsavel ? aluno.responsavel_cpf : aluno.cpf;
        const pagadorTelefone = useResponsavel ? aluno.responsavel_telefone : null;
        const pagadorEmail = email_override
          || (useResponsavel ? aluno.responsavel_email : aluno.email)
          || null;

        if (!pagadorCpf) {
          return jsonResponse({
            error: useResponsavel
              ? "Responsavel sem CPF cadastrado"
              : "Aluno sem CPF cadastrado",
            requer_cadastro: true,
          }, 400);
        }

        // 4. salva email no aluno se vier override e ainda nao tiver
        if (email_override) {
          const updatePayload = useResponsavel
            ? { responsavel_email: email_override }
            : { email: email_override };
          await supabaseAdmin.from("alunos").update(updatePayload).eq("id", aluno.id);
        }

        // 5. acha ou cria customer Asaas
        const cpfDigits = pagadorCpf.replace(/\D/g, "");
        const { data: clienteExistente } = await supabaseAdmin
          .from("asaas_clientes")
          .select("id, asaas_customer_id")
          .eq("escola_id", receita.escola_id)
          .eq("aluno_id", receita.aluno_id)
          .maybeSingle();

        let asaasCustomerId: string;
        let asaasClienteLocalId: string;

        if (clienteExistente?.asaas_customer_id) {
          asaasCustomerId = clienteExistente.asaas_customer_id;
          asaasClienteLocalId = clienteExistente.id;
        } else {
          const telDigits = (pagadorTelefone || "").replace(/\D/g, "");
          const custPayload: Record<string, unknown> = {
            name: pagadorNome,
            cpfCnpj: cpfDigits,
            email: pagadorEmail || undefined,
            notificationDisabled: true,
          };
          if (telDigits.length === 11) custPayload.mobilePhone = telDigits;
          else if (telDigits.length === 10) custPayload.phone = telDigits;

          const { status: cs, data: cd } = await asaasFetch(apiKey, "/customers", {
            method: "POST",
            body: JSON.stringify(custPayload),
          });
          if (cs >= 400) return jsonResponse({ error: "Falha ao criar cliente Asaas", detalhes: cd }, cs);

          const { data: savedCli, error: cliErr } = await supabaseAdmin
            .from("asaas_clientes")
            .insert({
              escola_id: receita.escola_id,
              aluno_id: receita.aluno_id,
              asaas_customer_id: cd.id,
              nome: pagadorNome,
              cpf_cnpj: pagadorCpf,
              email: pagadorEmail,
              telefone: pagadorTelefone,
              raw_response: cd,
            })
            .select("id, asaas_customer_id")
            .single();
          if (cliErr) return jsonResponse({ error: cliErr.message }, 500);
          asaasCustomerId = savedCli.asaas_customer_id;
          asaasClienteLocalId = savedCli.id;
        }

        // 6. cria cobranca UNDEFINED com royalty (mensalidade sempre aplica)
        const config = await getConfig();
        const royalty = Number(config.royalty_valor_fixo || 0);
        const splitConfig = receita.tipo === "mensalidade" && royalty > 0
          ? [{ walletId: config.wallet_id_matriz, fixedValue: royalty }]
          : undefined;

        const descricao = `Mensalidade ${String(receita.mes_referencia).padStart(2, "0")}/${receita.ano_referencia} - ${aluno.nome}`;

        const { status: ps, data: pd } = await asaasFetch(apiKey, "/payments", {
          method: "POST",
          body: JSON.stringify({
            customer: asaasCustomerId,
            billingType: "UNDEFINED",
            value: Number(receita.valor),
            dueDate: receita.data_vencimento,
            description: descricao,
            externalReference: receita.id,
            split: splitConfig,
          }),
        });
        if (ps >= 400) return jsonResponse({ error: "Falha ao criar cobranca", detalhes: pd }, ps);

        const { data: savedCob, error: cobErr } = await supabaseAdmin
          .from("asaas_cobrancas")
          .insert({
            escola_id: receita.escola_id,
            asaas_cliente_id: asaasClienteLocalId,
            receita_id: receita.id,
            asaas_payment_id: pd.id,
            status: pd.status || "PENDING",
            billing_type: "UNDEFINED",
            valor: Number(receita.valor),
            valor_royalty: splitConfig ? royalty : null,
            data_vencimento: receita.data_vencimento,
            invoice_url: pd.invoiceUrl,
            bank_slip_url: pd.bankSlipUrl,
            descricao,
            raw_response: pd,
          })
          .select()
          .single();
        if (cobErr) return jsonResponse({ error: cobErr.message }, 500);

        return jsonResponse({ success: true, cobranca: savedCob });
      }

      // ---------------------------------------------------------------
      case "criar_cobranca": {
        const {
          escola_id, asaas_cliente_id, receita_id,
          valor, data_vencimento, billing_type = "BOLETO", descricao,
          aplicar_royalty = true,           // false p/ cobrancas que nao sao mensalidade
        } = body;
        if (!escola_id || !asaas_cliente_id || !valor || !data_vencimento) {
          return jsonResponse({ error: "Campos obrigatorios: escola_id, asaas_cliente_id, valor, data_vencimento" }, 400);
        }
        await ensureEscolaAccess(escola_id);

        const config = await getConfig();
        const { data: subconta } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id, status")
          .eq("escola_id", escola_id)
          .maybeSingle();

        if (!subconta || subconta.status !== "aprovada") {
          return jsonResponse({ error: "Subconta nao aprovada" }, 400);
        }

        const { data: cliente } = await supabaseAdmin
          .from("asaas_clientes")
          .select("asaas_customer_id")
          .eq("id", asaas_cliente_id)
          .single();

        if (!cliente) return jsonResponse({ error: "Cliente nao encontrado" }, 404);

        const apiKey = await getSubcontaApiKey(subconta.id);

        const splitConfig = aplicar_royalty && Number(config.royalty_valor_fixo) > 0
          ? [{ walletId: config.wallet_id_matriz, fixedValue: Number(config.royalty_valor_fixo) }]
          : undefined;

        const { status, data } = await asaasFetch(apiKey, "/payments", {
          method: "POST",
          body: JSON.stringify({
            customer: cliente.asaas_customer_id,
            billingType: billing_type,
            value: Number(valor),
            dueDate: data_vencimento,
            description: descricao || null,
            split: splitConfig,
          }),
        });

        if (status >= 400) return jsonResponse({ error: "Falha ao criar cobranca", detalhes: data }, status);

        const { data: saved, error: saveErr } = await supabaseAdmin
          .from("asaas_cobrancas")
          .insert({
            escola_id,
            asaas_cliente_id,
            receita_id: receita_id || null,
            asaas_payment_id: data.id,
            status: data.status || "PENDING",
            billing_type,
            valor: Number(valor),
            valor_royalty: splitConfig ? Number(config.royalty_valor_fixo) : null,
            data_vencimento,
            invoice_url: data.invoiceUrl,
            bank_slip_url: data.bankSlipUrl,
            descricao,
            raw_response: data,
          })
          .select()
          .single();

        if (saveErr) return jsonResponse({ error: saveErr.message }, 500);
        return jsonResponse({ success: true, cobranca: saved });
      }

      // ---------------------------------------------------------------
      case "criar_assinatura": {
        const {
          escola_id, asaas_cliente_id, aluno_id,
          valor, data_inicio, ciclo = "MONTHLY", billing_type = "BOLETO",
          descricao, is_mensalidade = true,
        } = body;
        if (!escola_id || !asaas_cliente_id || !valor || !data_inicio) {
          return jsonResponse({ error: "Campos obrigatorios" }, 400);
        }
        await ensureEscolaAccess(escola_id);

        const config = await getConfig();
        const { data: subconta } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id, status")
          .eq("escola_id", escola_id)
          .maybeSingle();

        if (!subconta || subconta.status !== "aprovada") {
          return jsonResponse({ error: "Subconta nao aprovada" }, 400);
        }

        const { data: cliente } = await supabaseAdmin
          .from("asaas_clientes")
          .select("asaas_customer_id")
          .eq("id", asaas_cliente_id)
          .single();

        if (!cliente) return jsonResponse({ error: "Cliente nao encontrado" }, 404);

        const apiKey = await getSubcontaApiKey(subconta.id);

        // royalty so se for mensalidade
        const splitConfig = is_mensalidade && Number(config.royalty_valor_fixo) > 0
          ? [{ walletId: config.wallet_id_matriz, fixedValue: Number(config.royalty_valor_fixo) }]
          : undefined;

        const { status, data } = await asaasFetch(apiKey, "/subscriptions", {
          method: "POST",
          body: JSON.stringify({
            customer: cliente.asaas_customer_id,
            billingType: billing_type,
            value: Number(valor),
            nextDueDate: data_inicio,
            cycle: ciclo,
            description: descricao || null,
            split: splitConfig,
          }),
        });

        if (status >= 400) return jsonResponse({ error: "Falha ao criar assinatura", detalhes: data }, status);

        const { data: saved, error: saveErr } = await supabaseAdmin
          .from("asaas_assinaturas")
          .insert({
            escola_id,
            asaas_cliente_id,
            aluno_id: aluno_id || null,
            asaas_subscription_id: data.id,
            status: data.status || "ACTIVE",
            billing_type,
            ciclo,
            valor: Number(valor),
            data_inicio,
            proxima_cobranca: data.nextDueDate,
            descricao,
            is_mensalidade,
            raw_response: data,
          })
          .select()
          .single();

        if (saveErr) return jsonResponse({ error: saveErr.message }, 500);
        return jsonResponse({ success: true, assinatura: saved });
      }

      // ---------------------------------------------------------------
      case "cancelar_cobranca": {
        const { cobranca_id } = body;
        if (!cobranca_id) return jsonResponse({ error: "cobranca_id obrigatorio" }, 400);

        const { data: cob } = await supabaseAdmin
          .from("asaas_cobrancas")
          .select("escola_id, asaas_payment_id")
          .eq("id", cobranca_id)
          .single();
        if (!cob) return jsonResponse({ error: "Cobranca nao encontrada" }, 404);
        await ensureEscolaAccess(cob.escola_id);

        const { data: subconta } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id")
          .eq("escola_id", cob.escola_id)
          .single();
        const apiKey = await getSubcontaApiKey(subconta!.id);

        const { status, data } = await asaasFetch(apiKey, `/payments/${cob.asaas_payment_id}`, {
          method: "DELETE",
        });
        if (status >= 400) return jsonResponse({ error: "Falha ao cancelar", detalhes: data }, status);

        await supabaseAdmin
          .from("asaas_cobrancas")
          .update({ status: "DELETED" })
          .eq("id", cobranca_id);

        return jsonResponse({ success: true });
      }

      // ---------------------------------------------------------------
      case "cancelar_assinatura": {
        const { assinatura_id } = body;
        if (!assinatura_id) return jsonResponse({ error: "assinatura_id obrigatorio" }, 400);

        const { data: ass } = await supabaseAdmin
          .from("asaas_assinaturas")
          .select("escola_id, asaas_subscription_id")
          .eq("id", assinatura_id)
          .single();
        if (!ass) return jsonResponse({ error: "Assinatura nao encontrada" }, 404);
        await ensureEscolaAccess(ass.escola_id);

        const { data: subconta } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id")
          .eq("escola_id", ass.escola_id)
          .single();
        const apiKey = await getSubcontaApiKey(subconta!.id);

        const { status, data } = await asaasFetch(apiKey, `/subscriptions/${ass.asaas_subscription_id}`, {
          method: "DELETE",
        });
        if (status >= 400) return jsonResponse({ error: "Falha ao cancelar", detalhes: data }, status);

        await supabaseAdmin
          .from("asaas_assinaturas")
          .update({ status: "INACTIVE" })
          .eq("id", assinatura_id);

        return jsonResponse({ success: true });
      }

      // ---------------------------------------------------------------
      case "consultar_saldo": {
        const { escola_id } = body;
        if (!escola_id) return jsonResponse({ error: "escola_id obrigatorio" }, 400);
        await ensureEscolaAccess(escola_id);

        const { data: subconta } = await supabaseAdmin
          .from("asaas_subcontas")
          .select("id")
          .eq("escola_id", escola_id)
          .single();
        if (!subconta) return jsonResponse({ error: "Subconta nao encontrada" }, 404);

        const apiKey = await getSubcontaApiKey(subconta.id);
        const { status, data } = await asaasFetch(apiKey, "/finance/balance", { method: "GET" });
        if (status >= 400) return jsonResponse({ error: "Falha ao consultar", detalhes: data }, status);
        return jsonResponse({ success: true, saldo: data });
      }

      // ---------------------------------------------------------------
      default:
        return jsonResponse({ error: `Acao desconhecida: ${action}` }, 400);
    }
  } catch (e) {
    return jsonResponse({ error: (e as Error).message || "Erro interno" }, 500);
  }
});
