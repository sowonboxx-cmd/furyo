// Planning des fiches séries (Will, 25/11/2026) : partagé entre Mangas Database (vue Ordre / Calendrier) et le calendrier du QG.
// Les séries qui ont un « N° fiche » passent dans l'ordre des numéros, sur les jours de publication choisis.
//   GET  /api/admin/fiches          → { ok, cal:{jours,depart,heure}, items:[{id,slug,t,jp,num,promo,promoLe,cover,leg:{ig,x,tt}}] }
//   POST { cal:{jours,depart,heure} } → enregistre les réglages (KV STATS, clé hq:fiches-cal-v2)
//   POST { extrait:{ id, pages:[url], fin:"grille"|"eventail" } } → pages d'extrait choisies pour le carrousel de la fiche (KV fx:<id>)
// Chaque item porte aussi son extrait : { pages, fin } ou null.
import { enteteFiche } from "../../../lib/fiche-leg.js";
import { json, isAdmin } from "../../../lib/admin.js";
import { text, num, date, check, rel, queryAll, slugSerie } from "../../../lib/notion.js";
import { toutesEditions } from "../../../lib/memo.js";
import { DEPART_EX, DEPART_EX_SLUG } from "../../../lib/extraits.js";
const SERIES = { dataSource: "3ebb5e1a-634f-8051-9faf-000be2dabb16", database: "3ebb5e1a634f80f998e3c0fe5b75b6ea" };
const TOMES = { dataSource: "bb621014-699d-4209-b488-18f5e53dd3df", database: "8bebb5bd70554da9b2801c132181a521" };
const CLE = "hq:fiches-cal-v3"; // v3 : mardi, jeudi, samedi à 10 h (Will, 05/12/2026) ; v2 relu une fois, heure passée à 10 h
// Mardi, jeudi et samedi à 10 h (Will, 05/12/2026 ; 18 h avant) ; jours et heure réglables dans Mangas Database (vue Calendrier).
// Jours sautés (sauf) : 24 et 31 décembre, veilles de fête (Will, 26/11/2026).
const DEFAUT = { jours: [2, 4, 6], depart: "2026-12-01", heure: "10 h", sauf: ["2026-12-24", "2026-12-31"] };

function nettCal(c) {
  c = c || {};
  const jours = Array.isArray(c.jours) ? [...new Set(c.jours.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))] : DEFAUT.jours;
  const depart = /^\d{4}-\d{2}-\d{2}$/.test(c.depart || "") ? c.depart : DEFAUT.depart;
  const heure = /^\d{1,2} h( \d{2})?$/.test(c.heure || "") ? c.heure : DEFAUT.heure;
  const sauf = Array.isArray(c.sauf) ? [...new Set(c.sauf.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(-200) : DEFAUT.sauf;
  return { jours, depart, heure, sauf };
}
// Fiche déplacée à la main (jour + heure), affichée ainsi dans les calendriers ; rien ne part tout seul (Will la publie depuis la fiche).
// Hell Dogs (n°30) : 10 h → midi le 22/12/2026 (Will, 22/12/2026).
// Baku-kun (n°11) : jeudi 24/12/2026, jour sauté (Noël) mais Will la veut aujourd'hui (Will, 24/12/2026).
const PLACE = { "3ebb5e1a634f80e895d5ee07b38792c1": "2026-12-22T12:00", "3ebb5e1a634f808db721ea3590ce7b2e": "2026-12-24T15:00" };
async function lireCal(env) { const c = await lireCal0(env); return { ...c, place: { ...PLACE } }; }
async function lireCal0(env) {
  try {
    const v3 = JSON.parse((await env.STATS.get(CLE)) || "null"); if (v3) return nettCal(v3);
    const v2 = JSON.parse((await env.STATS.get("hq:fiches-cal-v2")) || "null");
    return nettCal(v2 ? { ...v2, heure: DEFAUT.heure } : DEFAUT);
  } catch (e) { return { ...DEFAUT }; }
}

// Liste des fiches gardée dans KV (Will, 01/12/2026 : long sur ordinateur, vide sur téléphone) : réponse immédiate depuis la
// dernière liste connue, rafraîchie en arrière-plan si elle a plus de 2 min ; ?frais=1 force la relecture de Notion.
async function construire(env, waitUntil) {
  let rows = null;
  try { rows = await queryAll(env.NOTION_TOKEN, { ...SERIES, body: { filter: { property: "N° fiche", number: { is_not_empty: true } } } }); } catch (e) { rows = null; }
  if (!rows) throw new Error("Notion indisponible");
  const items = rows.map(r => {
    const p = r.properties || {};
    return { id: r.id.replace(/-/g, ""), slug: slugSerie(p), t: text(p["Titre FR"]) || text(p["SERIES"]), jp: text(p["Titre Original"]), num: num(p["N° fiche"]),
      promo: check(p["Promo"]), promoLe: date(p["Promo faite le"]), cover: text(p["Couverture T1"]),
      resume: text(p["Résumé image"]) || text(p["Résumé"]),
      leg: { ig: enteteFiche(text(p["Légende Instagram"]), num(p["N° fiche"])), x: enteteFiche(text(p["Légende X"]), num(p["N° fiche"])), tt: enteteFiche(text(p["Légende TikTok"]), num(p["N° fiche"])) } };
  }).filter(s => s.num).sort((a, b) => a.num - b.num);
  // Couverture : « Couverture T1 » de Notion, sinon le plus petit tome des éditions (France avant Japon), comme /api/series
  // (A-BOUT! n'avait pas d'image dans le calendrier, Will 26/11/2026).
  if (items.some(s => !s.cover)) {
    const [eRows, tRows] = await Promise.all([
      toutesEditions(env, waitUntil).catch(() => []),
      queryAll(env.NOTION_TOKEN, { ...TOMES, body: { filter: { property: "N°", number: { less_than_or_equal_to: 1 } } } }).catch(() => []),
    ]);
    const eds = {}, best = {};
    for (const e of eRows) eds[e.id.replace(/-/g, "")] = { pays: text(e.properties["Pays"]), serie: rel(e.properties["Série"])[0] };
    for (const t of tRows) {
      const q = t.properties, ed = eds[rel(q["Édition"])[0]], cov = text(q["Couverture"]); if (!ed || !ed.serie || !cov) continue;
      const sc = (num(q["N°"]) ?? 999) * 2 + (ed.pays === "France" ? 0 : 1);
      if (!best[ed.serie] || sc < best[ed.serie].sc) best[ed.serie] = { sc, cover: cov };
    }
    for (const s of items) if (!s.cover && best[s.id]) s.cover = best[s.id].cover;
  }
  if (env.STATS) await Promise.all(items.map(async s => { s.extrait = await env.STATS.get("fx:" + s.id, "json").catch(() => null); }));
  // Pages déjà fournies par Will (posées par Claude), tant qu'il n'en a pas choisi d'autres dans le calendrier.
  for (const s of items) if (!s.extrait && (DEPART_EX[s.id] || DEPART_EX_SLUG[s.slug])) s.extrait = DEPART_EX[s.id] || DEPART_EX_SLUG[s.slug];
  return items;
}
async function rafraichir(env, waitUntil) {
  const items = await construire(env, waitUntil);
  if (env.STATS && items.length) await env.STATS.put("fiches:dernier", JSON.stringify({ t: Date.now(), items }));
  return items;
}
export async function onRequestGet({ request, env, waitUntil }) {
  if (!(await isAdmin(request, env))) return json({ error: "réservé aux admins" }, 401);
  const cal = env.STATS ? await lireCal(env) : { ...DEFAUT };
  const frais = new URL(request.url).searchParams.has("frais");
  const last = env.STATS && !frais ? await env.STATS.get("fiches:dernier", "json").catch(() => null) : null;
  if (last && last.items && last.items.length) {
    if (!last.t || Date.now() - last.t > 120000) { const w = rafraichir(env, waitUntil).catch(() => {}); if (waitUntil) waitUntil(w); }
    return json({ ok: true, cal, items: last.items, t: last.t || 0 });
  }
  try { return json({ ok: true, cal, items: await rafraichir(env, waitUntil) }); }
  catch (e) { return json({ error: e.message || "Notion indisponible" }, 503); }
}

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "réservé aux admins" }, 401);
  if (!env.STATS) return json({ error: "stockage indisponible" }, 503);
  const b = await request.json().catch(() => ({}));
  if (b.extrait && /^[0-9a-f]{32}$/.test(b.extrait.id || "")) {
    const pages = (Array.isArray(b.extrait.pages) ? b.extrait.pages : []).map(String).filter(u => /^(https:\/\/[^\s]+|\/[^\s]*)$/.test(u)).slice(0, 8);
    const x = { pages, fin: b.extrait.fin === "eventail" ? "eventail" : "grille" };
    if (pages.length) await env.STATS.put("fx:" + b.extrait.id, JSON.stringify(x)); else await env.STATS.delete("fx:" + b.extrait.id);
    // Liste en cache : l'extrait choisi y est remis tout de suite.
    const last = await env.STATS.get("fiches:dernier", "json").catch(() => null);
    if (last && last.items) { const it = last.items.find(i => i.id === b.extrait.id); if (it) { it.extrait = pages.length ? x : null; await env.STATS.put("fiches:dernier", JSON.stringify(last)); } }
    return json({ ok: true, extrait: pages.length ? x : null });
  }
  if (!b.cal) return json({ error: "requête vide" }, 400);
  const cal = nettCal(b.cal);
  await env.STATS.put(CLE, JSON.stringify(cal));
  return json({ ok: true, cal });
}
