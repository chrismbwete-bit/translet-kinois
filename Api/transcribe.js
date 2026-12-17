// Vercel : /api/transcribe.js — transcrit un court enregistrement audio (lingala, kikongo, kiswahili, français, anglais).
// Utilise la même variable que la traduction : GEMINI_API_KEY (et GEMINI_MODEL, facultatif).

const SUPABASE_URL = "https://mifbkqeoeoeusejmgcrk.supabase.co";
const SUPABASE_KEY = "sb_publishable_znrEnsO2YyzxsR5gBGrObQ_IAuOo05E";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "méthode non autorisée" });
  try {
    const auth = req.headers.authorization || "";
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: SUPABASE_KEY } });
    if (!auth || !u.ok) return res.status(401).json({ error: "non connecté" });
    if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: "GEMINI_API_KEY manquante sur Vercel" });

    const { audio, mime, prompt } = req.body || {};
    if (!audio || !prompt) return res.status(400).json({ error: "audio manquant" });
    if (String(audio).length > 3_000_000) return res.status(413).json({ error: "enregistrement trop long" });

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: String(prompt).slice(0, 2000) }, { inline_data: { mime_type: mime || "audio/wav", data: audio } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 2048, ...(/2\.5-flash/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || "Gemini " + r.status });
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    return res.status(200).json({ text: parts.map((p) => p.text || "").join("").trim() });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
