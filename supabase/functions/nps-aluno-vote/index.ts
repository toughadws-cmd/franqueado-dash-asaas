import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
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

    const { token, recomendaria, nota_professor, nota_estrutura, nota_metodologia, aprende } = await req.json();

    if (!token) {
      return new Response(JSON.stringify({ error: "Token é obrigatório." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validate emoji notes (0-5)
    for (const nota of [nota_professor, nota_estrutura, nota_metodologia]) {
      if (nota === undefined || nota === null || typeof nota !== "number" || nota < 0 || nota > 5) {
        return new Response(JSON.stringify({ error: "Notas devem ser entre 0 e 5." }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (typeof recomendaria !== "boolean" || typeof aprende !== "boolean") {
      return new Response(JSON.stringify({ error: "Respostas sim/não são obrigatórias." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: pesquisa, error: findError } = await supabaseAdmin
      .from("nps_alunos")
      .select("id, respondido_at")
      .eq("token", token)
      .single();

    if (findError || !pesquisa) {
      return new Response(JSON.stringify({ error: "Pesquisa não encontrada." }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (pesquisa.respondido_at) {
      return new Response(JSON.stringify({ error: "Esta pesquisa já foi respondida." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: updateError } = await supabaseAdmin
      .from("nps_alunos")
      .update({
        recomendaria,
        nota_professor,
        nota_estrutura,
        nota_metodologia,
        aprende,
        respondido_at: new Date().toISOString(),
      })
      .eq("id", pesquisa.id);

    if (updateError) {
      return new Response(JSON.stringify({ error: "Erro ao salvar pesquisa." }), {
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
