import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Fetch pending scheduled notifications
    const { data: notifs, error } = await supabase
      .from("notificacoes_push")
      .select("*")
      .eq("tipo", "agendada")
      .eq("enviada", false)
      .lte("agendado_para", new Date().toISOString());

    if (error) {
      console.error("Erro ao buscar notificações:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!notifs || notifs.length === 0) {
      return new Response(
        JSON.stringify({ processed: 0, message: "Nenhuma notificação pendente" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Processando ${notifs.length} notificações agendadas...`);

    let processed = 0;
    let errors = 0;

    for (const notif of notifs) {
      try {
        // Build payload for send-push-notification
        const payload: Record<string, unknown> = {
          titulo: notif.titulo,
          mensagem: notif.mensagem,
          notificacao_id: notif.id,
        };

        if (notif.url) payload.url = notif.url;
        if (notif.escola_id) payload.escola_id = notif.escola_id;
        if (notif.user_id) payload.user_id = notif.user_id;
        if (notif.roles && notif.roles.length > 0) payload.roles = notif.roles;

        // Call send-push-notification edge function
        const pushResponse = await fetch(
          `${SUPABASE_URL}/functions/v1/send-push-notification`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            },
            body: JSON.stringify(payload),
          }
        );

        if (!pushResponse.ok) {
          const errText = await pushResponse.text();
          console.error(`Falha ao enviar notif ${notif.id}: ${pushResponse.status} ${errText}`);
          errors++;
          continue;
        }

        console.log(`Notificação ${notif.id} enviada com sucesso`);

        // Handle recurrence
        if (notif.recorrencia) {
          const agendadoPara = new Date(notif.agendado_para);
          let nextDate: Date;

          if (notif.recorrencia === "semanal" && notif.dias_semana && notif.dias_semana.length > 0) {
            const currentDow = agendadoPara.getUTCDay();
            let minDays = 8;
            for (const targetDow of notif.dias_semana) {
              let daysAhead = (targetDow - currentDow + 7) % 7;
              if (daysAhead === 0) daysAhead = 7;
              if (daysAhead < minDays) minDays = daysAhead;
            }
            nextDate = new Date(agendadoPara.getTime() + minDays * 86400000);
          } else if (notif.recorrencia === "diaria") {
            nextDate = new Date(agendadoPara.getTime() + 86400000);
          } else if (notif.recorrencia === "semanal") {
            nextDate = new Date(agendadoPara.getTime() + 7 * 86400000);
          } else if (notif.recorrencia === "mensal") {
            nextDate = new Date(agendadoPara);
            nextDate.setUTCMonth(nextDate.getUTCMonth() + 1);
          } else {
            nextDate = new Date(agendadoPara.getTime() + 86400000);
          }

          await supabase
            .from("notificacoes_push")
            .update({ agendado_para: nextDate.toISOString() })
            .eq("id", notif.id);
        } else {
          await supabase
            .from("notificacoes_push")
            .update({ enviada: true, enviada_em: new Date().toISOString() })
            .eq("id", notif.id);
        }

        processed++;
      } catch (err) {
        console.error(`Erro processando notif ${notif.id}:`, err);
        errors++;
      }
    }

    const result = { processed, errors, total: notifs.length };
    console.log("Resultado:", result);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
