import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { nome, telefone, email, origem, observacoes, tags, escola_id: bodyEscolaId } = body;

    // Extract token from Authorization header or body
    const authHeader = req.headers.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    const apiToken = bearerToken || body.api_token;

    if (!apiToken) {
      return new Response(
        JSON.stringify({ error: "Token de autenticação obrigatório. Use header 'Authorization: Bearer <token>' ou campo 'api_token' no body." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!nome || typeof nome !== "string" || nome.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: "Campo 'nome' é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Validate token
    const { data: tokenData, error: tokenError } = await supabaseAdmin
      .from("crm_webhook_tokens")
      .select("escola_id, created_by, is_admin")
      .eq("token", apiToken)
      .eq("ativo", true)
      .single();

    if (tokenError || !tokenData) {
      return new Response(
        JSON.stringify({ error: "Token inválido ou inativo" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine escola_id: admin tokens can use body.escola_id
    let escolaId = tokenData.escola_id;
    if (tokenData.is_admin && bodyEscolaId) {
      // Validate that the escola exists
      const { data: escola, error: escolaError } = await supabaseAdmin
        .from("escolas")
        .select("id")
        .eq("id", bodyEscolaId)
        .single();

      if (escolaError || !escola) {
        return new Response(
          JSON.stringify({ error: "escola_id informado não encontrado" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      escolaId = bodyEscolaId;
    } else if (!tokenData.is_admin && bodyEscolaId && bodyEscolaId !== tokenData.escola_id) {
      return new Response(
        JSON.stringify({ error: "Token não-admin não pode especificar escola_id diferente" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get first column (lowest ordem)
    const { data: columns, error: colError } = await supabaseAdmin
      .from("crm_columns")
      .select("id")
      .order("ordem", { ascending: true })
      .limit(1);

    if (colError || !columns?.length) {
      return new Response(
        JSON.stringify({ error: "Nenhuma coluna CRM encontrada" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get max ordem in that column
    const { data: maxOrdem } = await supabaseAdmin
      .from("crm_leads")
      .select("ordem")
      .eq("coluna_id", columns[0].id)
      .order("ordem", { ascending: false })
      .limit(1);

    const nextOrdem = (maxOrdem?.[0]?.ordem ?? -1) + 1;

    const { data: lead, error: insertError } = await supabaseAdmin
      .from("crm_leads")
      .insert({
        nome: nome.trim().slice(0, 200),
        telefone: telefone?.toString().slice(0, 50) || null,
        email: email?.toString().slice(0, 255) || null,
        escola_id: escolaId,
        coluna_id: columns[0].id,
        responsavel_id: null,
        origem: (origem || "api").toString().slice(0, 50),
        observacoes: observacoes?.toString().slice(0, 2000) || null,
        tags: Array.isArray(tags) ? tags.map((t: string) => String(t).slice(0, 50)) : [],
        ordem: nextOrdem,
        created_by: tokenData.created_by,
      })
      .select()
      .single();

    if (insertError) {
      return new Response(
        JSON.stringify({ error: insertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ success: true, lead }), {
      status: 201,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(
      JSON.stringify({ error: "Invalid request body" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
