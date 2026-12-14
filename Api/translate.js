// À placer dans : /api/translate.js
// Variable d'environnement sur Vercel : GEMINI_API_KEY

const SUPABASE_URL = "https://mifbkqeoeoeusejmgcrk.supabase.co";
const SUPABASE_KEY = "sb_publishable_znrEnsO2YyzxsR5gBGrObQ_IAuOo05E";
const GEMINI_MODEL = "gemini-3.8-flash";

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "méthode non autorisée" });
  }

  try {
    // 1. Vérifie que l'utilisateur est connecté via Supabase Auth
    const auth = req.headers.authorization || "";
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { Authorization: auth, apikey: SUPABASE_KEY },
    });
    if (!auth || !u.ok) {
      return res.status(401).json({ error: "non connecté" });
    }

    // 2. Vérifie la présence de la clé Gemini côté serveur
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "GEMINI_API_KEY manquante sur le serveur" });
    }

    const { prompt } = req.body || {};
    if (!prompt) {
      return res.status(400).json({ error: "prompt manquant" });
    }

    // 3. Appel à l'API Gemini
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${gemini-3.8-flash}:generateContent`;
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
      }),
    });

    const j = await r.json();
    if (!r.ok) {
      return res.status(502).json({
        error: (j.error && j.error.message) || "Erreur API Gemini",
      });
    }

    const text =
      (j.candidates &&
        j.candidates[0] &&
        j.candidates[0].content &&
        j.candidates[0].content.parts &&
        j.candidates[0].content.parts[0] &&
        j.candidates[0].content.parts[0].text) ||
      "";

    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
};
```[cite: 5, 7]

---

### Étape 2 : Rendre Translet Kinois installable sur tous les téléphones

Tu as déjà un `sw.js` (Service Worker)[cite: 6]. Pour que l'application puisse s'installer sur l'écran d'accueil des téléphones comme une application (PWA), il suffit d'ajouter un fichier `manifest.json` à la racine (à côté de `index.html` et `sw.js`) et de le relier dans `index.html`[cite: 5, 6].

Voici un `manifest.json` prêt pour **Translet Kinois**[cite: 5] :

```json
{
  "name": "Translet Kinois",
  "short_name": "Translet Kinois",
  "description": "Traduction vocale et écrite en lingala, kiswahili, français, anglais et kikongo avec chat intégré.",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#0d0d0d",
  "theme_color": "#0d0d0d",
  "icons": [
    {
      "src": "icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
