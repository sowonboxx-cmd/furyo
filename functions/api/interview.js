// /api/interview : questions des membres pour les interviews de mangakas (Will, 08/12/2026).
// Première interview : Ryū Itō (King of Ants), publiée en janvier 2027.
// Règles (Will, 15/12/2026) : réservé aux 100 premiers membres. Depuis le 21/12/2026 : ouvert à tous les membres connectés, Premium en priorité.
// Parmi eux, les Premium passent en priorité au moment du tri.
// 3 questions au plus chacun, jusqu'au lundi 21 décembre 2026 inclus (fermeture à minuit). Will regroupe les questions proches dans QG > Interview
// (/hq/interview/), en garde une sélection et cite le pseudo de leur auteur dans l'interview.
//   GET  ?id=ryu-ito            → { interview, connecte, moi, mes, total }  (+ tout: [...] pour l'admin)
//   POST { id, texte }          → ajoute une question (membre connecté)
//   POST { id, textes: [q1,q2,q3] } → formulaire à 3 champs : remplace toutes les questions du membre (champs vides ignorés)
//   POST { id, cle, groupe?, garde? } → (admin) range une question dans un groupe / la garde pour l'interview
//   DELETE ?id=ryu-ito&q=<clé>  → retire une de ses questions (ou n'importe laquelle pour l'admin)
import { membre } from "../../lib/auth.js";
import { json, isAdmin } from "../../lib/admin.js";
import { lirePage, premiumActif, numMembre } from "../../lib/membres.js";

export const INTERVIEWS = {
  "ryu-ito": { id: "ryu-ito", auteur: "Ryū Itō", jp: "伊藤龍", serie: "King of Ants", serieJp: "蟻の王", slug: "king-of-ants", sortie: "janvier 2027", ouvert: true, fin: "", finTexte: "" } /* Ouvert à tous les membres, sans date affichée : « ça ferme bientôt », Will ferme quand il veut avec ouvert:false (21/12/2026). */,
};
const MAX = 3, PRIO = 100;
export const estOuvert = it => !!it.ouvert && (!it.fin || Date.now() < Date.parse(it.fin));
// Qui peut poser des questions : n° 1 à 100 (Premium en priorité), et les admins pour tester. Lu dans Notion (numéro et Premium à jour).
export async function droits(u, env, adm) {
  const r = { num: (u && u.k) || null, cent: false, premium: false, admin: !!adm };
  if (u && u.m && env.NOTION_TOKEN) {
    try { const page = await lirePage(env.NOTION_TOKEN, String(u.m).replace(/-/g, "")); if (page) { r.num = numMembre(page.properties) || r.num; r.premium = premiumActif(page.properties); } } catch (e) {}
  }
  r.cent = !!(r.num && r.num <= PRIO);
  r.autorise = !!u || r.admin; // ouvert à tous les membres connectés (Will, 21/12/2026)
  r.rang = r.premium ? 2 : (r.cent ? 1 : 0);
  return r;
}
const vue = it => ({ ...it, ouvert: estOuvert(it) });
const pref = id => "iq:" + id + ":";

async function liste(env, id) {
  const out = []; let cursor;
  do {
    const r = await env.STATS.list({ prefix: pref(id), cursor });
    for (const k of r.keys) { const v = await env.STATS.get(k.name, "json"); if (v) out.push({ cle: k.name.slice(pref(id).length), ...v }); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => ((b.prio || 0) - (a.prio || 0)) || String(a.le).localeCompare(String(b.le)));
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url), id = url.searchParams.get("id"), it = INTERVIEWS[id];
  if (!it) return json({ error: "interview inconnue" }, 404);
  if (!env.STATS) return json({ error: "stockage indisponible" }, 503);
  const [u, adm] = await Promise.all([membre(request, env), isAdmin(request, env)]);
  const toutes = await liste(env, id);
  const r = { interview: vue(it), connecte: !!u, total: toutes.length, max: MAX, prioritaires: PRIO };
  if (u) { const d = await droits(u, env, adm); r.moi = { pseudo: u.n, num: d.num, cent: d.cent, premium: d.premium, autorise: d.autorise, prioritaire: d.rang > 0 }; r.mes = toutes.filter(q => q.m === u.m).map(q => ({ cle: q.cle, texte: q.texte, le: q.le })); }
  if (adm) r.tout = toutes;
  return json(r);
}

export async function onRequestPost({ request, env }) {
  const b = await request.json().catch(() => ({})), it = INTERVIEWS[b.id];
  if (it && b.cle) return ranger(request, env, it, b);
  if (it && Array.isArray(b.textes)) return enregistrer(request, env, it, b.textes);
  if (!it) return json({ error: "interview inconnue" }, 404);
  if (!estOuvert(it)) return json({ error: "Les questions sont fermées pour cette interview." }, 400);
  const u = await membre(request, env);
  if (!u || !u.m) return json({ error: "Connectez-vous avec votre compte FuryoGang pour poser une question." }, 401);
  const d = await droits(u, env, await isAdmin(request, env));
  if (!d.autorise) return json({ error: "Connecte-toi avec ton compte membre pour poser tes questions." }, 403);
  const texte = String(b.texte || "").replace(/\s+/g, " ").trim();
  if (texte.length < 10) return json({ error: "Question trop courte." }, 400);
  if (texte.length > 400) return json({ error: "400 caractères au plus." }, 400);
  const miennes = (await liste(env, it.id)).filter(q => q.m === u.m);
  if (miennes.length >= MAX) return json({ error: "Vous avez déjà posé " + MAX + " questions : retirez-en une pour en poser une autre." }, 400);
  const le = new Date().toISOString(), cle = le.replace(/[^0-9]/g, "") + "-" + String(u.m).slice(0, 12);
  const q = { m: u.m, pseudo: u.n || "", slug: u.s || "", num: d.num, prio: d.rang, premium: d.premium, texte, le };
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
  if (!estOuvert(it)) return json({ error: "Les questions sont fermées pour cette interview." }, 400);
  const u = await membre(request, env);
  if (!u || !u.m) return json({ error: "Connectez-vous avec votre compte FuryoGang pour poser vos questions." }, 401);
  const d = await droits(u, env, await isAdmin(request, env));
  if (!d.autorise) return json({ error: "Connecte-toi avec ton compte membre pour poser tes questions." }, 403);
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
    await env.STATS.put(pref(it.id) + cle, JSON.stringify({ m: u.m, pseudo: u.n || "", slug: u.s || "", num: d.num, prio: d.rang, premium: d.premium, texte: qs[i], le, n: i + 1, groupe: (miennes.find(q => q.texte === qs[i]) || {}).groupe || "", garde: !!(miennes.find(q => q.texte === qs[i]) || {}).garde }));
    out.push({ cle, texte: qs[i], le });
  }
  return json({ ok: true, questions: out });
}

// QG > Interview (Will, 15/12/2026) : l'admin range chaque question dans un groupe (questions qui se ressemblent) et marque celles qu'il garde.
async function ranger(request, env, it, b) {
  if (!(await isAdmin(request, env))) return json({ error: "réservé aux admins" }, 401);
  const cle = String(b.cle || "");
  if (!/^[0-9]+-[0-9a-f-]+$/.test(cle)) return json({ error: "question inconnue" }, 404);
  const k = pref(it.id) + cle, q = await env.STATS.get(k, "json");
  if (!q) return json({ error: "question inconnue" }, 404);
  if ("groupe" in b) q.groupe = String(b.groupe || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if ("garde" in b) q.garde = !!b.garde;
  await env.STATS.put(k, JSON.stringify(q));
  return json({ ok: true, question: { cle, ...q } });
}
