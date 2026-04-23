// =========================================================================
// asaas-webhook
// Recebe eventos do Asaas (pagamentos, assinaturas, transferencias, etc.)
// e sincroniza o estado local:
//   - asaas_cobrancas.status
//   - receitas.pago / data_pagamento (quando a cobranca aponta para receita)
//   - asaas_subcontas.status (eventos ACCOUNT_STATUS_*)
//
// Ao configurar o webhook no painel Asaas, defina um "Token de autenticacao"
// (campo "authToken"). O Asaas envia esse valor no header
// "asaas-access-token" em cada request; validamos contra asaas_config.webhook_token.
//
// Secrets: apenas SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.
// =========================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, asaas-access-token, content-type",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // valida token do webhook (configurado no painel Asaas)
  const accessToken = req.headers.get("asaas-access-token") || "";
  const { data: config } = await supabase
    .from("asaas_config")
    .select("webhook_token")
    .eq("ativo", true)
    .maybeSingle();

  if (config?.webhook_token && config.webhook_token !== accessToken) {
    return jsonResponse({ error: "Token invalido" }, 401);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Body invalido" }, 400);
  }

  const event: string = body.event || "UNKNOWN";
  const payment = body.payment || null;
  const subscription = body.subscription || null;
  const account = body.account || null;

  // grava log antes de processar (idempotencia + auditoria)
  const { data: logRow } = await supabase
    .from("asaas_webhooks_log")
    .insert({
      event,
      asaas_payment_id: payment?.id || null,
      asaas_subscription_id: subscription?.id || payment?.subscription || null,
      payload: body,
    })
    .select("id")
    .single();

  try {
    // ---------------- pagamentos ----------------
    if (event.startsWith("PAYMENT_") && payment?.id) {
      // encontra cobranca local
      const { data: cob } = await supabase
        .from("asaas_cobrancas")
        .select("id, receita_id, escola_id")
        .eq("asaas_payment_id", payment.id)
        .maybeSingle();

      const statusMap: Record<string, string> = {
        PAYMENT_CREATED: "PENDING",
        PAYMENT_UPDATED: payment.status,
        PAYMENT_CONFIRMED: "CONFIRMED",
        PAYMENT_RECEIVED: "RECEIVED",
        PAYMENT_RECEIVED_IN_CASH_UNDONE: "PENDING",
        PAYMENT_OVERDUE: "OVERDUE",
        PAYMENT_DELETED: "DELETED",
        PAYMENT_REFUNDED: "REFUNDED",
        PAYMENT_REFUND_IN_PROGRESS: "REFUND_REQUESTED",
        PAYMENT_RECEIVED_IN_CASH: "RECEIVED_IN_CASH",
        PAYMENT_CHARGEBACK_REQUESTED: "CHARGEBACK_REQUESTED",
        PAYMENT_CHARGEBACK_DISPUTE: "CHARGEBACK_DISPUTE",
        PAYMENT_AWAITING_CHARGEBACK_REVERSAL: "AWAITING_CHARGEBACK_REVERSAL",
        PAYMENT_DUNNING_REQUESTED: "DUNNING_REQUESTED",
        PAYMENT_DUNNING_RECEIVED: "DUNNING_RECEIVED",
        PAYMENT_AWAITING_RISK_ANALYSIS: "AWAITING_RISK_ANALYSIS",
      };

      const newStatus = statusMap[event] || payment.status || "PENDING";

      if (cob) {
        await supabase
          .from("asaas_cobrancas")
          .update({
            status: newStatus,
            valor_liquido: payment.netValue ?? null,
            data_pagamento: payment.paymentDate || payment.clientPaymentDate || null,
            raw_response: payment,
          })
          .eq("id", cob.id);

        // se pago, marca receita local como paga
        const pagoEvents = ["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED", "PAYMENT_RECEIVED_IN_CASH"];
        if (pagoEvents.includes(event) && cob.receita_id) {
          // pega o valor original da receita pra setar valor_pago (e nao depender do netValue do split)
          const { data: rec } = await supabase
            .from("receitas")
            .select("valor")
            .eq("id", cob.receita_id)
            .single();

          await supabase
            .from("receitas")
            .update({
              pago: true,
              data_pagamento: payment.paymentDate || payment.clientPaymentDate || new Date().toISOString().slice(0, 10),
              valor_pago: rec?.valor ?? payment.value,
              forma_pagamento: payment.billingType || "asaas",
            })
            .eq("id", cob.receita_id);
        }
      }
    }

    // ---------------- assinaturas ----------------
    if (event.startsWith("SUBSCRIPTION_") && subscription?.id) {
      await supabase
        .from("asaas_assinaturas")
        .update({
          status: subscription.status || "ACTIVE",
          proxima_cobranca: subscription.nextDueDate || null,
          raw_response: subscription,
        })
        .eq("asaas_subscription_id", subscription.id);
    }

    // ---------------- status de subconta ----------------
    if (event.startsWith("ACCOUNT_STATUS_") && account?.id) {
      const statusMap: Record<string, string> = {
        ACCOUNT_STATUS_GENERAL_APPROVAL_APPROVED: "aprovada",
        ACCOUNT_STATUS_GENERAL_APPROVAL_REJECTED: "rejeitada",
        ACCOUNT_STATUS_GENERAL_APPROVAL_AWAITING_APPROVAL: "em_analise",
      };
      const novoStatus = statusMap[event];
      if (novoStatus) {
        await supabase
          .from("asaas_subcontas")
          .update({
            status: novoStatus,
            motivo_rejeicao: account.rejectReason || null,
          })
          .eq("asaas_account_id", account.id);
      }
    }

    // marca log como processado
    if (logRow) {
      await supabase
        .from("asaas_webhooks_log")
        .update({ processed: true, processed_at: new Date().toISOString() })
        .eq("id", logRow.id);
    }

    return jsonResponse({ success: true });
  } catch (e) {
    const msg = (e as Error).message || "erro";
    if (logRow) {
      await supabase
        .from("asaas_webhooks_log")
        .update({ processed: false, processing_error: msg })
        .eq("id", logRow.id);
    }
    return jsonResponse({ error: msg }, 500);
  }
});
