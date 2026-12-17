// Vercel : /api/vapid.js — renvoie la clé publique d'envoi des notifications (push)
const getVapid = require("../lib/vapid");

module.exports = async (req, res) => {
  try {
    const publicKey = process.env.VAPID_PUBLIC_KEY || (await getVapid()).publicKey;
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.status(200).json({ publicKey });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
