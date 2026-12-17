// lib/vapid.js — clés VAPID créées automatiquement au premier usage et gardées dans Supabase
// (table server_secrets, inaccessible depuis le navigateur). Aucune configuration manuelle.
const SUPABASE_URL = "https://mifbkqeoeoeusejmgcrk.supabase.co";
let cache = null;

module.exports = async function getVapid() {
  if (cache) return cache;
  const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SERVICE) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante");
  const h = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "content-type": "application/json" };
  const read = async () => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/server_secrets?k=eq.vapid&select=v`, { headers: h });
    const rows = r.ok ? await r.json() : [];
    return rows[0] ? JSON.parse(rows[0].v) : null;
  };
  let keys = await read();
  if (!keys) {
    const webpush = require("web-push");
    await fetch(`${SUPABASE_URL}/rest/v1/server_secrets`, {
      method: "POST",
      headers: { ...h, Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ k: "vapid", v: JSON.stringify(webpush.generateVAPIDKeys()) }),
    });
    keys = await read(); // relit : gère deux créations simultanées
  }
  if (!keys) throw new Error("clés VAPID indisponibles (exécutez 10-push-auto.sql)");
  cache = keys;
  return keys;
};
