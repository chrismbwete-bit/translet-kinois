// Vercel : /api/notify.js — alerte une personne HORS LIGNE par e-mail et/ou SMS
// (sans jamais envoyer le contenu du message).
//
// Variables d'environnement Vercel :
//   SUPABASE_SERVICE_ROLE_KEY  (obligatoire — secret, jamais dans le navigateur)
//   RESEND_API_KEY, NOTIFY_FROM          pour les e-mails  (resend.com ; NOTIFY_FROM = "Translet Kinois <noreply@votredomaine.com>")
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM   pour les SMS (twilio.com)

const SUPABASE_URL = "https://mifbkqeoeoeusejmgcrk.supabase.co";
const SUPABASE_KEY = "sb_publishable_znrEnsO2YyzxsR5gBGrObQ_IAuOo05E";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const rest = (path, opt = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...opt,
    headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "content-type": "application/json", ...(opt.headers || {}) },
  });

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "méthode non autorisée" });
  try {
    const auth = req.headers.authorization || "";
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: SUPABASE_KEY } });
    if (!auth || !u.ok) return res.status(401).json({ error: "non connecté" });
    const me = (await u.json()).id;

    const { to, kind } = req.body || {};
    if (!UUID.test(to || "") || !["message", "call"].includes(kind) || to === me) return res.status(400).json({ error: "requête invalide" });
    if (!SERVICE) return res.status(500).json({ error: "SUPABASE_SERVICE_ROLE_KEY manquante" });

    // 0) Notification push dans la barre de notification (même application fermée).
    //    Le contenu du message n'est jamais envoyé ; l'application ouverte l'ignore.
    let pushed = 0;
    let webpush = null;
    try { webpush = require("web-push"); } catch (e) {}
    let vk = null;
    try {
      vk = process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
        ? { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY }
        : await require("../lib/vapid")(); // clés créées automatiquement
    } catch (e) {}
    if (webpush && vk) {
      webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", vk.publicKey, vk.privateKey);
      const subs = await (await rest(`push_subs?uid=eq.${to}&select=endpoint,sub`)).json();
      for (const sb of Array.isArray(subs) ? subs : []) {
        try {
          await webpush.sendNotification(sb.sub, JSON.stringify({ kind }), { TTL: 3600, urgency: kind === "call" ? "high" : "normal" });
          pushed++;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) await rest(`push_subs?endpoint=eq.${encodeURIComponent(sb.endpoint)}`, { method: "DELETE" });
        }
      }
    }

    // 1) Le destinataire est-il en ligne ? (alors l'application le prévient déjà)
    const prof = await (await rest(`kv?collection=eq.profiles&id=eq.${to}&select=data`)).json();
    const pd = (prof[0] && prof[0].data) || {};
    if (pd.seen && Date.now() - pd.seen < 75000) return res.status(200).json({ skipped: "en ligne", push: pushed });

    // 2) Anti-spam : une alerte maximum toutes les 10 minutes par expéditeur et par type
    const since = new Date(Date.now() - 10 * 60000).toISOString();
    const log = await (await rest(`notif_log?sender=eq.${me}&recipient=eq.${to}&kind=eq.${kind}&ts=gte.${since}&select=ts&limit=1`)).json();
    if (log.length) return res.status(200).json({ skipped: "déjà prévenu", push: pushed });

    // 3) Préférences et coordonnées du destinataire
    const pc = (await (await rest(`private_contacts?uid=eq.${to}&select=*`)).json())[0] || { notify_email: true };
    const sp = await (await rest(`kv?collection=eq.profiles&id=eq.${me}&select=data`)).json();
    const who = (sp[0] && sp[0].data && (sp[0].data.dname || sp[0].data.pseudo)) || "Un contact";
    const text = kind === "call"
      ? `${who} essaie de vous appeler sur Translet Kinois.`
      : `${who} vous a envoyé un message sur Translet Kinois.`;
    const out = {};

    // 4) E-mail
    if (pc.notify_email && process.env.RESEND_API_KEY) {
      const ur = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${to}`, { headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE } });
      const email = (await ur.json()).email;
      if (email) {
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "content-type": "application/json" },
          body: JSON.stringify({
            from: process.env.NOTIFY_FROM || "Translet Kinois <onboarding@resend.dev>",
            to: [email],
            subject: kind === "call" ? "Appel entrant – Translet Kinois" : "Nouveau message – Translet Kinois",
            text: text + "\n\nOuvrez l'application pour répondre.",
          }),
        });
        out.email = r.ok ? "envoyé" : "échec " + r.status;
      }
    }

    // 5) SMS
    const sid = process.env.TWILIO_ACCOUNT_SID, tok = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_FROM;
    if (pc.notify_sms && pc.phone && sid && tok && from) {
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: { Authorization: "Basic " + Buffer.from(sid + ":" + tok).toString("base64"), "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: pc.phone, From: from, Body: text }),
      });
      out.sms = r.ok ? "envoyé" : "échec " + r.status;
    }

    await rest("notif_log", { method: "POST", body: JSON.stringify({ sender: me, recipient: to, kind }), headers: { Prefer: "return=minimal" } });
    return res.status(200).json({ ...out, push: pushed });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
