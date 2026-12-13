// /api/interview : questions des membres pour les interviews de mangakas (Will, 08/12/2026).
// Première interview : Ryū Itō (King of Ants), publiée en janvier 2027.
// Règles : seuls les membres connectés posent des questions (3 au plus chacun) ; les 100 premiers inscrits (n° 1 à 100)
// sont prioritaires ; Will en choisit quelques-unes et cite le pseudo de leur auteur dans l'interview.
//   GET  ?id=ryu-ito            → { interview, connecte, moi, mes, total }  (+ tout: [...] pour l'admin)
//   POST { id, texte }          → ajoute une question (membre connecté)
//   POST { id, textes: [q1,q2,q3] } → formulaire à 3 champs : remplace toutes les questions du membre (champs vides ignorés)
//   DELETE ?id=ryu-ito&q=<clé>  → retire une de ses questions (ou n'importe laquelle pour l'admin)
import { membre } from "../../lib/auth.js";
import { json, isAdmin } from "../../lib/admin.js";

export const INTERVIEWS = {
  "ryu-ito": { id: "ryu-ito", auteur: "Ryū Itō", jp: "伊藤龍", serie: "King of Ants", serieJp: "蟻の王", slug: "king-of-ants", sortie: "janvier 2027", ouvert: true },
};
const MAX = 3, PRIO = 100;
const pref = id => "iq:" + id + ":";
const prio = u => !!(u && u.k && u.k <= PRIO);

async function liste(env, id) {
  const out = []; let cursor;
  do {
    const r = await env.STATS.list({ prefix: pref(id), cursor });
    for (const k of r.keys) { const v = await env.STATS.get(k.name, "json"); if (v) out.push({ cle: k.name.slice(pref(id).length), ...v }); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => (b.prio - a.prio) || String(a.le).localeCompare(String(b.le)));
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url), id = url.searchParams.get("id"), it = INTERVIEWS[id];
  if (!it) return json({ error: "interview inconnue" }, 404);
  if (!env.STATS) return json({ error: "stockage indisponible" }, 503);
  const [u, adm] = await Promise.all([membre(request, env), isAdmin(request, env)]);
  const toutes = await liste(env, id);
  const r = { interview: it, connecte: !!u, total: toutes.length, max: MAX, prioritaires: PRIO };
  if (u) { r.moi = { pseudo: u.n, num: u.k || null, prioritaire: prio(u) }; r.mes = toutes.filter(q => q.m === u.m).map(q => ({ cle: q.cle, texte: q.texte, le: q.le })); }
  if (adm) r.tout = toutes;
  return json(r);
}

export async function onRequestPost({ request, env }) {
  const b = await request.json().catch(() => ({})), it = INTERVIEWS[b.id];
  if (it && Array.isArray(b.textes)) return enregistrer(request, env, it, b.textes);
  if (!it) return json({ error: "interview inconnue" }, 404);
  if (!it.ouvert) return json({ error: "Les questions sont fermées pour cette interview." }, 400);
  const u = await membre(request, env);
  if (!u || !u.m) return json({ error: "Connectez-vous avec votre compte FuryoGang pour poser une question." }, 401);
  const texte = String(b.texte || "").replace(/\s+/g, " ").trim();
  if (texte.length < 10) return json({ error: "Question trop courte." }, 400);
  if (texte.length > 400) return json({ error: "400 caractères au plus." }, 400);
  const miennes = (await liste(env, it.id)).filter(q => q.m === u.m);
  if (miennes.length >= MAX) return json({ error: "Vous avez déjà posé " + MAX + " questions : retirez-en une pour en poser une autre." }, 400);
  const le = new Date().toISOString(), cle = le.replace(/[^0-9]/g, "") + "-" + String(u.m).slice(0, 12);
  const q = { m: u.m, pseudo: u.n || "", slug: u.s || "", num: u.k || null, prio: prio(u) ? 1 : 0, texte, le };
  await env.STATS.put(pref(it.id) + cle, JSON.stringify(q));
  return json({ ok: true, question: { cle, texte, le } });
}

export async function onRequestDelete({ request, env }) {
  const url = new URL(request.url), it = INTERVIEWS[url.searchParams.get("id")], cle = String(url.searchParams.get("q") || "");
  if (!it || !/^[0-9]+-[0-9a-f-]+$/.test(cle)) return json({ error: "question inconnue" }, 404);
  const [u, adm] = await Promise.all([membre(request, env), isAdmin(request, env)]);
  const k = pref(it.id) + cle, q = await env.STATS.get(k, "json");
  if (!q) return json({ ok: true });
  if (!adm && !(u && u.m === q.m)) return json({ error: "non autorisé" }, 403);
  await env.STATS.delete(k);
  return json({ ok: true });
}

// Formulaire à 3 champs (Will, 13/12/2026) : chaque envoi remplace les questions du membre.
async function enregistrer(request, env, it, textes) {
  if (!it.ouvert) return json({ error: "Les questions sont fermées pour cette interview." }, 400);
  const u = await membre(request, env);
  if (!u || !u.m) return json({ error: "Connectez-vous avec votre compte FuryoGang pour poser vos questions." }, 401);
  const qs = textes.slice(0, MAX).map(t => String(t || "").replace(/\s+/g, " ").trim()).filter(Boolean);
  for (const t of qs) {
    if (t.length < 10) return json({ error: "Une question est trop courte (10 caractères minimum)." }, 400);
    if (t.length > 400) return json({ error: "400 caractères au plus par question." }, 400);
  }
  const miennes = (await liste(env, it.id)).filter(q => q.m === u.m);
  await Promise.all(miennes.map(q => env.STATS.delete(pref(it.id) + q.cle)));
  const base = Date.now(), out = [];
  for (let i = 0; i < qs.length; i++) {
    const le = new Date(base + i).toISOString(), cle = le.replace(/[^0-9]/g, "") + "-" + String(u.m).slice(0, 12);
    await env.STATS.put(pref(it.id) + cle, JSON.stringify({ m: u.m, pseudo: u.n || "", slug: u.s || "", num: u.k || null, prio: prio(u) ? 1 : 0, texte: qs[i], le, n: i + 1 }));
    out.push({ cle, texte: qs[i], le });
  }
  return json({ ok: true, questions: out });
}
