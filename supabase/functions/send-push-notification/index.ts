import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ── Base64url helpers ──────────────────────────────────────────────
function base64urlToBytes(b64: string): Uint8Array {
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function bytesToBase64url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ── DER to raw r||s (64 bytes) ────────────────────────────────────
function derToRaw(der: Uint8Array): Uint8Array {
  if (der.length === 64) return der;
  if (der[0] !== 0x30) return der;

  let offset = 2;
  if (der[offset] !== 0x02) return der;
  offset++;
  const rLen = der[offset]; offset++;
  const rBytes = der.slice(offset, offset + rLen); offset += rLen;

  if (der[offset] !== 0x02) return der;
  offset++;
  const sLen = der[offset]; offset++;
  const sBytes = der.slice(offset, offset + sLen);

  const raw = new Uint8Array(64);
  raw.set(padTo32(rBytes), 0);
  raw.set(padTo32(sBytes), 32);
  return raw;
}

function padTo32(bytes: Uint8Array): Uint8Array {
  if (bytes.length === 32) return bytes;
  if (bytes.length > 32) return bytes.slice(bytes.length - 32);
  const padded = new Uint8Array(32);
  padded.set(bytes, 32 - bytes.length);
  return padded;
}

// ── VAPID JWT ──────────────────────────────────────────────────────
async function createVapidJwt(
  endpoint: string,
  publicKey: string,
  privateKey: string,
  subject: string
): Promise<string> {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;

  // Ensure subject has mailto: prefix
  const sub = subject.startsWith("mailto:") ? subject : `mailto:${subject}`;

  const header = { typ: "JWT", alg: "ES256" };
  const body = { aud, exp, sub };

  const headerB64 = bytesToBase64url(new TextEncoder().encode(JSON.stringify(header)));
  const bodyB64 = bytesToBase64url(new TextEncoder().encode(JSON.stringify(body)));
  const unsignedToken = `${headerB64}.${bodyB64}`;

  const pubBytes = base64urlToBytes(publicKey);
  const privBytes = base64urlToBytes(privateKey);

  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: bytesToBase64url(pubBytes.slice(1, 33)),
    y: bytesToBase64url(pubBytes.slice(33, 65)),
    d: bytesToBase64url(privBytes),
  };

  const signingKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const sigDer = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      signingKey,
      new TextEncoder().encode(unsignedToken)
    )
  );

  const rawSig = sigDer.length === 64 ? sigDer : derToRaw(sigDer);
  return `${unsignedToken}.${bytesToBase64url(rawSig)}`;
}

// ── HMAC-based HKDF ───────────────────────────────────────────────
async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    salt.length ? salt : new Uint8Array(32),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, ikm));
}

async function hkdfExpand(prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const input = new Uint8Array(info.length + 1);
  input.set(info);
  input[info.length] = 1;
  const result = new Uint8Array(await crypto.subtle.sign("HMAC", key, input));
  return result.slice(0, length);
}

// ── RFC 8291 aes128gcm encryption ─────────────────────────────────
async function encryptPayload(
  subscription: { p256dh: string; auth: string },
  payload: string
): Promise<Uint8Array> {
  const userPublicKeyBytes = base64urlToBytes(subscription.p256dh);
  const userAuthBytes = base64urlToBytes(subscription.auth);

  const localKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );

  const subscriberKey = await crypto.subtle.importKey(
    "raw",
    userPublicKeyBytes,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: subscriberKey },
      localKeyPair.privateKey,
      256
    )
  );

  const localPublicKeyRaw = new Uint8Array(
    await crypto.subtle.exportKey("raw", localKeyPair.publicKey)
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const encoder = new TextEncoder();

  // IKM derivation per RFC 8291
  const infoPrefix = encoder.encode("WebPush: info\0");
  const ikmInfo = new Uint8Array(infoPrefix.length + userPublicKeyBytes.length + localPublicKeyRaw.length);
  ikmInfo.set(infoPrefix, 0);
  ikmInfo.set(userPublicKeyBytes, infoPrefix.length);
  ikmInfo.set(localPublicKeyRaw, infoPrefix.length + userPublicKeyBytes.length);

  const ikm_prk = await hkdfExtract(userAuthBytes, sharedSecret);
  const ikm = await hkdfExpand(ikm_prk, ikmInfo, 32);

  // CEK and nonce
  const prk = await hkdfExtract(salt, ikm);
  const cekInfo = encoder.encode("Content-Encoding: aes128gcm\0");
  const nonceInfo = encoder.encode("Content-Encoding: nonce\0");
  const contentEncryptionKey = await hkdfExpand(prk, cekInfo, 16);
  const nonce = await hkdfExpand(prk, nonceInfo, 12);

  // Pad payload with delimiter
  const payloadBytes = encoder.encode(payload);
  const paddedPayload = new Uint8Array(payloadBytes.length + 1);
  paddedPayload.set(payloadBytes);
  paddedPayload[payloadBytes.length] = 2;

  const encKey = await crypto.subtle.importKey("raw", contentEncryptionKey, "AES-GCM", false, ["encrypt"]);
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, encKey, paddedPayload)
  );

  // Build aes128gcm body: salt(16) || rs(4) || idlen(1) || keyid(65) || ciphertext
  const rs = 4096;
  const header = new Uint8Array(16 + 4 + 1 + localPublicKeyRaw.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, rs);
  header[20] = localPublicKeyRaw.length;
  header.set(localPublicKeyRaw, 21);

  const body = new Uint8Array(header.length + encrypted.length);
  body.set(header, 0);
  body.set(encrypted, header.length);

  return body;
}

// ── Detect provider ───────────────────────────────────────────────
function getProvider(endpoint: string): string {
  if (endpoint.includes("push.apple.com")) return "apple";
  if (endpoint.includes("fcm.googleapis.com") || endpoint.includes("firebase")) return "fcm";
  if (endpoint.includes("mozilla.com") || endpoint.includes("push.services.mozilla.com")) return "mozilla";
  return "other";
}

// ── Send single push notification ─────────────────────────────────
async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string,
  vapidPublicKey: string,
  vapidPrivateKey: string,
  vapidSubject: string
): Promise<Response> {
  const jwt = await createVapidJwt(
    subscription.endpoint,
    vapidPublicKey,
    vapidPrivateKey,
    vapidSubject
  );

  const body = await encryptPayload(
    { p256dh: subscription.p256dh, auth: subscription.auth },
    payload
  );

  return await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapidPublicKey}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
    },
    body,
  });
}

// ── Main handler ──────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
    const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;
    const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT")!;
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Log config for debugging (no secrets)
    const subjectOk = VAPID_SUBJECT.startsWith("mailto:");
    console.log(`[Config] VAPID_SUBJECT starts with mailto: ${subjectOk}, pubkey length: ${VAPID_PUBLIC_KEY.length}, privkey length: ${VAPID_PRIVATE_KEY.length}`);

    // GET → return public key
    if (req.method === "GET") {
      return new Response(
        JSON.stringify({ publicKey: VAPID_PUBLIC_KEY }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Determine payload
    let title: string;
    let message: string;
    let url = "/";
    let filterEscolaId: string | null = null;
    let filterUserId: string | null = null;
    let notificacaoId: string | null = null;

    if (body.titulo && body.mensagem) {
      title = body.titulo;
      message = body.mensagem;
      url = body.url || "/";
      filterEscolaId = body.escola_id || null;
      filterUserId = body.user_id || null;
      notificacaoId = body.notificacao_id || null;
    } else {
      const { consultor_nome, escola_nome, nome_aluno } = body;
      title = "🎉 Nova Matrícula!";
      message = `${consultor_nome} matriculou ${nome_aluno} na ${escola_nome}`;
      url = "/matriculas";
      filterEscolaId = body.escola_id || null;
    }

    const filterRoles: string[] | null = body.roles || null;

    // Build subscription query with optional filters
    let query = supabase.from("push_subscriptions").select("*");

    if (filterUserId) {
      query = query.eq("user_id", filterUserId);
    } else {
      let escolaUserIds: Set<string> | null = null;
      let roleUserIds: Set<string> | null = null;

      if (filterEscolaId) {
        const { data: escolaUsers } = await supabase
          .from("usuario_escolas")
          .select("user_id")
          .eq("escola_id", filterEscolaId);
        escolaUserIds = new Set((escolaUsers || []).map((u: { user_id: string }) => u.user_id));
      }

      if (filterRoles && filterRoles.length > 0) {
        const { data: roleUsers } = await supabase
          .from("user_roles")
          .select("user_id")
          .in("role", filterRoles);
        roleUserIds = new Set((roleUsers || []).map((u: { user_id: string }) => u.user_id));
      }

      let finalUserIds: string[] | null = null;
      if (escolaUserIds && roleUserIds) {
        finalUserIds = [...escolaUserIds].filter(id => roleUserIds!.has(id));
      } else if (escolaUserIds) {
        finalUserIds = [...escolaUserIds];
      } else if (roleUserIds) {
        finalUserIds = [...roleUserIds];
      }

      if (finalUserIds !== null) {
        if (finalUserIds.length === 0) {
          const result = { sent: 0, failed: 0, total: 0, message: "Nenhum usuário corresponde aos filtros" };
          if (notificacaoId) {
            await supabase.from("notificacoes_push").update({ enviada: true, enviada_em: new Date().toISOString(), resultado: result }).eq("id", notificacaoId);
          }
          return new Response(JSON.stringify(result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        query = query.in("user_id", finalUserIds);
      }
    }

    const { data: subscriptions, error } = await query;

    if (error) {
      console.error("Erro ao buscar subscriptions:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!subscriptions || subscriptions.length === 0) {
      const result = { sent: 0, failed: 0, total: 0, message: "Nenhuma subscription encontrada" };
      if (notificacaoId) {
        await supabase.from("notificacoes_push").update({ enviada: true, enviada_em: new Date().toISOString(), resultado: result }).eq("id", notificacaoId);
      }
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // --- Placeholder resolution ---
    const hasPlaceholders = /\{\{(nome|email|escola)\}\}/.test(title + message);
    let profileMap = new Map<string, { nome: string; email: string }>();
    let userEscolaNameMap = new Map<string, string>();

    if (hasPlaceholders) {
      const userIds = [...new Set(subscriptions.map((s: any) => s.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, nome, email")
        .in("user_id", userIds);
      for (const p of profiles || []) {
        profileMap.set(p.user_id, { nome: p.nome || "", email: p.email || "" });
      }

      const { data: userEscolas } = await supabase
        .from("usuario_escolas")
        .select("user_id, escola_id")
        .in("user_id", userIds);
      const escolaIds = [...new Set((userEscolas || []).map((ue: any) => ue.escola_id))];
      if (escolaIds.length > 0) {
        const { data: escolas } = await supabase
          .from("escolas")
          .select("id, nome")
          .in("id", escolaIds);
        const escolaNameMap = new Map((escolas || []).map((e: any) => [e.id, e.nome]));
        for (const ue of userEscolas || []) {
          userEscolaNameMap.set(ue.user_id, escolaNameMap.get(ue.escola_id) || "");
        }
      }
    }

    function resolvePlaceholders(text: string, userId: string): string {
      if (!hasPlaceholders) return text;
      const profile = profileMap.get(userId);
      const escolaNome = userEscolaNameMap.get(userId) || "";
      return text
        .replace(/\{\{nome\}\}/g, (profile?.nome || "").split(" ")[0])
        .replace(/\{\{email\}\}/g, profile?.email || "")
        .replace(/\{\{escola\}\}/g, escolaNome);
    }

    console.log(`Enviando push para ${subscriptions.length} subscriptions...`);

    let sent = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const sub of subscriptions) {
      const userTitle = resolvePlaceholders(title, sub.user_id);
      const userMessage = resolvePlaceholders(message, sub.user_id);

      const payload = JSON.stringify({
        title: userTitle,
        body: userMessage,
        icon: "/pwa-192x192.png",
        badge: "/pwa-192x192.png",
        url,
      });

      const provider = getProvider(sub.endpoint);
      try {
        const response = await sendWebPush(
          { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          payload,
          VAPID_PUBLIC_KEY,
          VAPID_PRIVATE_KEY,
          VAPID_SUBJECT
        );

        if (response.status === 410 || response.status === 404) {
          console.log(`[${provider}] Sub ${sub.id} expirada (${response.status}), removendo...`);
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          failed++;
        } else if (response.ok || response.status === 201) {
          console.log(`[${provider}] Push OK para ${sub.id}`);
          sent++;
        } else {
          const responseText = await response.text();
          const errorMsg = `[${provider}] Push failed ${sub.id}: ${response.status} ${responseText}`;
          console.error(errorMsg);
          errors.push(errorMsg);
          failed++;
        }
      } catch (err) {
        const errorMsg = `[${provider}] Push error ${sub.id}: ${err.message}`;
        console.error(errorMsg);
        errors.push(errorMsg);
        failed++;
      }
    }

    const result = { sent, failed, total: subscriptions.length, errors: errors.length > 0 ? errors : undefined };

    if (notificacaoId) {
      await supabase.from("notificacoes_push").update({ enviada: true, enviada_em: new Date().toISOString(), resultado: result }).eq("id", notificacaoId);
    }

    console.log(`Resultado: sent=${sent}, failed=${failed}, total=${subscriptions.length}`);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
