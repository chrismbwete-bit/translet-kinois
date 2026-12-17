// Vercel : /api/translate.js (à côté de index.html)
// Variables d'environnement Vercel :
//   GEMINI_API_KEY  = votre clé Google Gemini (obligatoire)
//   GEMINI_MODEL    = facultatif, par défaut gemini-2.5-flash
// Même domaine que l'application => aucun problème CORS.

const SUPABASE_URL = "https://mifbkqeoeoeusejmgcrk.supabase.co";
const SUPABASE_KEY = "sb_publishable_znrEnsO2YyzxsR5gBGrObQ_IAuOo05E";

async function gemini(prompt) {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: String(prompt).slice(0, 8000) }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 8192, responseMimeType: "application/json", ...(/2\.5-flash/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || "Gemini " + r.status), { status: 502 });
  const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
  const text = parts.map((p) => p.text || "").join("");
  if (!text) {
    const why = (j.promptFeedback && j.promptFeedback.blockReason) || (j.candidates && j.candidates[0] && j.candidates[0].finishReason) || "réponse vide";
    throw Object.assign(new Error("Gemini : " + why), { status: 502 });
  }
  return text;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "méthode non autorisée" });
  try {
    // L'appelant doit être un utilisateur connecté (compte ou connexion anonyme)
    const auth = req.headers.authorization || "";
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: SUPABASE_KEY } });
    if (!auth || !u.ok) return res.status(401).json({ error: "non connecté" });

    if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: "GEMINI_API_KEY manquante sur Vercel" });
    const { prompt } = req.body || {};
    if (!prompt) return res.status(400).json({ error: "prompt manquant" });
    return res.status(200).json({ text: await gemini(prompt) });
  } catch (e) {
    return res.status(e.status || 500).json({ error: String(e.message || e) });
  }
};
