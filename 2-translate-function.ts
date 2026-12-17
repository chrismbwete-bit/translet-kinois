// supabase/functions/translate/index.ts
// Déploiement : supabase functions deploy translate --no-verify-jwt
// Secrets     : GEMINI_API_KEY (obligatoire), GEMINI_MODEL (facultatif, défaut gemini-2.5-flash)
//
// --no-verify-jwt est nécessaire (la requête CORS OPTIONS n'a pas de jeton) ;
// l'utilisateur est vérifié ici pour les vraies requêtes (POST).

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const u = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
      headers: { Authorization: auth, apikey: req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
    });
    if (!auth || !u.ok) return json({ error: "non connecté" }, 401);

    const key = Deno.env.get("GEMINI_API_KEY");
    if (!key) return json({ error: "GEMINI_API_KEY manquante dans les secrets Supabase" }, 500);
    const { prompt, audio, mime } = await req.json();
    const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";

    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: audio
          ? [{ text: String(prompt).slice(0, 2000) }, { inline_data: { mime_type: mime ?? "audio/wav", data: audio } }]
          : [{ text: String(prompt).slice(0, 8000) }] }],
        generationConfig: audio
          ? { temperature: 0, maxOutputTokens: 2048, ...(/2\.5-flash/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) }
          : { temperature: 0, maxOutputTokens: 8192, responseMimeType: "application/json", ...(/2\.5-flash/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: j?.error?.message ?? `Gemini ${r.status}` }, 502);
    const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
    if (!text && !audio) return json({ error: "Gemini : " + (j?.promptFeedback?.blockReason ?? j?.candidates?.[0]?.finishReason ?? "réponse vide") }, 502);
    return json({ text });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
