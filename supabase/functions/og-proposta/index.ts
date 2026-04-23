import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const botPatterns = [
  "facebookexternalhit",
  "Facebot",
  "Twitterbot",
  "WhatsApp",
  "LinkedInBot",
  "Slackbot",
  "TelegramBot",
  "Googlebot",
  "bingbot",
  "Discordbot",
];

function isBot(userAgent: string): boolean {
  return botPatterns.some((bot) =>
    userAgent.toLowerCase().includes(bot.toLowerCase())
  );
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const userAgent = req.headers.get("user-agent") || "";

  if (!token) {
    return new Response("Token required", { status: 400 });
  }

  // Only serve OG HTML to bots; regular users get redirected to SPA
  if (!isBot(userAgent)) {
    const siteUrl = Deno.env.get("SITE_URL") || "https://matricloud.clubefive.com.br";
    return Response.redirect(`${siteUrl}/p/${token}`, 302);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data: proposta } = await supabase
    .from("propostas")
    .select("nome_cliente, curso, escola_id")
    .eq("token", token)
    .maybeSingle();

  let title = "Investimento Educacional Five – Bolsa de Estudo";

  if (proposta?.nome_cliente) {
    title = `Investimento Educacional Five – ${proposta.nome_cliente} – Bolsa de Estudo`;
  }

  const siteUrl = Deno.env.get("SITE_URL") || "https://matricloud.clubefive.com.br";
  const canonicalUrl = `${siteUrl}/p/${token}`;

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Investimento Educacional Five" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <link rel="canonical" href="${canonicalUrl}" />
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <a href="${canonicalUrl}">Ver proposta</a>
</body>
</html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
});

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
