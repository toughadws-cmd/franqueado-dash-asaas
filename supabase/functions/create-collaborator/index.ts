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

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify caller
    const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await callerClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerId = claimsData.claims.sub as string;

    // Check caller is franqueado or admin
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: callerRoles } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId);

    const roleNames = (callerRoles || []).map((r: any) => r.role);
    if (!roleNames.includes("admin") && !roleNames.includes("franqueado")) {
      return new Response(
        JSON.stringify({ error: "Apenas franqueados ou admins podem cadastrar colaboradores" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { nome, email, role, escola_id } = await req.json();

    if (!nome || !email || !role || !escola_id) {
      return new Response(
        JSON.stringify({ error: "Nome, email, função e escola são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify caller has access to the school (skip for admin)
    if (!roleNames.includes("admin")) {
      const { data: access } = await adminClient
        .from("usuario_escolas")
        .select("id")
        .eq("user_id", callerId)
        .eq("escola_id", escola_id)
        .maybeSingle();

      if (!access) {
        return new Response(
          JSON.stringify({ error: "Você não tem acesso a esta escola" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Create user with default password
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password: "five123",
      email_confirm: true,
      user_metadata: { nome },
    });

    if (createError) {
      const msg = createError.message.includes("already been registered")
        ? "Este email já está cadastrado"
        : createError.message;
      return new Response(
        JSON.stringify({ error: msg }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = newUser.user.id;

    // Profile is auto-created by trigger, but update aprovado
    await adminClient
      .from("profiles")
      .update({ aprovado: true, ativo: true })
      .eq("user_id", userId);

    // Link to school
    await adminClient
      .from("usuario_escolas")
      .insert({ user_id: userId, escola_id });

    // Assign role (map frontend names to db enum)
    const roleMap: Record<string, string> = {
      comercial: "consultor",
      professor: "professor",
      coordenador_pedagogico: "coordenador_pedagogico",
      adm: "adm",
    };
    const dbRole = roleMap[role] || role;

    await adminClient
      .from("user_roles")
      .insert({ user_id: userId, role: dbRole });

    return new Response(
      JSON.stringify({ user_id: userId, success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(err);
    return new Response(
      JSON.stringify({ error: "Erro interno do servidor" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
