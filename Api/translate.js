// À placer dans : /api/translate.js
// Variable d'environnement sur Vercel : GEMINI_API_KEY

const SUPABASE_URL = "https://mifbkqeoeoeusejmgcrk.supabase.co";
const SUPABASE_KEY = "sb_publishable_znrEnsO2YyzxsR5gBGrObQ_IAuOo05E";
const GEMINI_MODEL = "gemini-3.5-flash-lite";

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "méthode non autorisée" });
  }

  try {
    const auth = req.headers.authorization || "";
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { Authorization: auth, apikey: SUPABASE_KEY },
    });
    if (!auth || !u.ok) {
      return res.status(401).json({ error: "non connecté" });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "GEMINI_API_KEY manquante sur Vercel" });
    }

    const { prompt } = req.body || {};
    if (!prompt) {
      return res.status(400).json({ error: "prompt manquant" });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
    const r = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: String(prompt).slice(0, 8000) }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });

    const j = await r.json();
    if (!r.ok) {
      return res.status(502).json({
        error: (j.error && j.error.message) || "Erreur API Gemini",
      });
    }

    const rawText =
      (j.candidates &&
        j.candidates[0] &&
        j.candidates[0].content &&
        j.candidates[0].content.parts &&
        j.candidates[0].content.parts[0] &&
        j.candidates[0].content.parts[0].text) ||
      "";

    if (!rawText) {
      return res.status(502).json({ error: "Réponse vide de Gemini" });
    }

    return res.status(200).json({ text: rawText });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
};
```[cite: 5, 7]

2. **Enregistre (`Commit changes`) sur GitHub** et attends que Vercel termine le redéploiement automatique (environ 30 secondes dans **Vercel > Deployments**).
   * *Vérification :* Le statut du déploiement sur Vercel passe à **Ready** avec le dernier commit.

3. **Teste une traduction dans l'application :**
   * Recharge `[https://translet-kinois-wmhb.vercel.app/](https://translet-kinois-wmhb.vercel.app/)`, écris « Mbote » (Lingala → Français) et clique sur **Traduire**[cite: 5].
   * *Vérification :* Le résultat « Bonjour » s'affiche sans l'erreur « réponse IA inattendue »[cite: 5].

<ElicitationsGroup message="Si l'erreur persiste après la mise à jour de api/translate.js :">
  <Elicitation label="Voir la réponse exacte dans F12" query="Comment regarder dans l'onglet Réseau (F12) ce que /api/translate renvoie exactement ?"/>
  <Elicitation label="Tester un autre modèle Gemini" query="Le modèle gemini-3.5-flash-lite renvoie une erreur. Quel autre modèle Gemini gratuit mettre dans api/translate.js ?"/>
  <Elicitation label="Passer à l'installation mobile (APK)" query="La traduction fonctionne maintenant ! Comment installer l'application et créer l'APK pour Android ?"/>
</ElicitationsGroup>
