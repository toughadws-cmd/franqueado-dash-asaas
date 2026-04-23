import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { token, nota } = await req.json();

    if (!token || nota === undefined || nota === null) {
      return new Response(JSON.stringify({ error: "Token e nota são obrigatórios." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (typeof nota !== "number" || nota < 0 || nota > 5) {
      return new Response(JSON.stringify({ error: "Nota deve ser entre 0 e 5." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Find meeting by token
    const { data: reuniao, error: findError } = await supabaseAdmin
      .from("reunioes_franqueados")
      .select("id, nps_respondido_at")
      .eq("nps_token", token)
      .single();

    if (findError || !reuniao) {
      return new Response(JSON.stringify({ error: "Link de avaliação não encontrado." }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (reuniao.nps_respondido_at) {
      return new Response(JSON.stringify({ error: "Esta avaliação já foi respondida." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Update NPS
    const { error: updateError } = await supabaseAdmin
      .from("reunioes_franqueados")
      .update({
        nps_nota: nota,
        nps_respondido_at: new Date().toISOString(),
      })
      .eq("id", reuniao.id);

    if (updateError) {
      return new Response(JSON.stringify({ error: "Erro ao salvar avaliação." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: "Erro interno do servidor" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
