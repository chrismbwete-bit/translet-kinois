// Vercel : /api/ice.js — fournit les serveurs STUN/TURN pour les appels vocaux.
// Sans serveur TURN, beaucoup d'appels entre deux téléphones en 3G/4G échouent.
//
// Configurez UNE de ces options dans Vercel > Settings > Environment Variables :
//   Option A (Metered)    : METERED_DOMAIN (ex. monapp.metered.live) + METERED_API_KEY
//   Option B (Cloudflare) : CF_TURN_KEY_ID + CF_TURN_API_TOKEN
//   Option C (autre TURN) : TURN_URL (ex. turn:turn.exemple.com:3478), TURN_USERNAME, TURN_CREDENTIAL

const SUPABASE_URL = "https://mifbkqeoeoeusejmgcrk.supabase.co";
const SUPABASE_KEY = "sb_publishable_znrEnsO2YyzxsR5gBGrObQ_IAuOo05E";

module.exports = async (req, res) => {
  try {
    const auth = req.headers.authorization || "";
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: SUPABASE_KEY } });
    if (!auth || !u.ok) return res.status(401).json({ error: "non connecté" });

    const stun = { urls: ["stun:stun.l.google.com:19302", "stun:global.stun.twilio.com:3478"] };
    let extra = null;
    const e = process.env;
    if (e.METERED_DOMAIN && e.METERED_API_KEY) {
      const r = await fetch(`https://${e.METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${encodeURIComponent(e.METERED_API_KEY)}`);
      if (r.ok) extra = await r.json();
    } else if (e.CF_TURN_KEY_ID && e.CF_TURN_API_TOKEN) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${e.CF_TURN_KEY_ID}/credentials/generate`, {
        method: "POST",
        headers: { Authorization: "Bearer " + e.CF_TURN_API_TOKEN, "content-type": "application/json" },
        body: JSON.stringify({ ttl: 86400 }),
      });
      if (r.ok) extra = (await r.json()).iceServers;
    } else if (e.TURN_URL) {
      extra = [{ urls: e.TURN_URL.split(","), username: e.TURN_USERNAME, credential: e.TURN_CREDENTIAL }];
    }
    const list = Array.isArray(extra) ? extra : extra ? [extra] : [];
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ iceServers: [stun, ...list] });
  } catch (err) {
    return res.status(500).json({ error: String(err.message || err) });
  }
};
