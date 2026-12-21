// Signs "<timestamp>" with HMAC-SHA256 so a middleware can later trust the mx_human cookie.
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const userAgent = request.headers.get("User-Agent") || "";

  // 1. Define allowed AI crawlers/agents
  const allowedBots = [
    "GPTBot",
    "OAI-SearchBot",
    "ClaudeBot",
    "PerplexityBot",
    "Google-Extended"
  ];

  const isAllowedBot = allowedBots.some(bot => 
    userAgent.toLowerCase().includes(bot.toLowerCase())
  );

  // 2. Bypass Turnstile for AI crawlers
  if (isAllowedBot) {
    return new Response(JSON.stringify({
      message: "Hello AI Agent, access granted.",
      status: "success"
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  // 3. For regular human users, verify the Turnstile token
  try {
    const body = await request.formData();
    const token = body.get("cf-turnstile-response");
    const ip = request.headers.get("CF-Connecting-IP");

    if (!token) {
      return new Response(JSON.stringify({ error: "Missing Turnstile token." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    let formData = new FormData();
    formData.append('secret', env.TURNSTILE_SECRET_KEY);
    formData.append('response', token);
    if (ip) formData.append('remoteip', ip);

    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      body: formData,
      method: 'POST',
    });

    const outcome = await result.json();

    if (!outcome.success) {
      return new Response(JSON.stringify({ error: "Turnstile verification failed." }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Success: Human verified -> issue a 24h signed, HttpOnly cookie
    const ts = String(Date.now());
    const sig = await sign(ts, env.COOKIE_SECRET || env.TURNSTILE_SECRET_KEY);
    return new Response(JSON.stringify({ message: "Verification successful!", success: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": `mx_human=${ts}.${sig}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax`
      }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: "Invalid request structure." }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }
}