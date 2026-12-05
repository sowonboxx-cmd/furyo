// GET /api/admin/series : toutes les séries de la base, avec leur avancement et la liste des éléments obligatoires (back-office, connecté seulement).
// Une fiche n'est jamais déclarée « complète » toute seule : la liste dit ce qui est fait, Will valide.
import { enteteFiche } from "../../../lib/fiche-leg.js";
import { tousTomes, toutesEditions } from "../../../lib/memo.js";
import { text, num, date, check, rel, list, queryAll, slugify, slugSerie, cached } from "../../../lib/notion.js";
import { json, isAdmin } from "../../../lib/admin.js";
import { estVisible, statut, PUBLIC } from "../../../lib/site.js";
import { handle, mentionList, syncMentions } from "../../../lib/mentions.js";
import { BASES, contexte, obligatoires, reseaux, extraitFR } from "../../../lib/oblig.js";

const SERIES = { dataSource: "3ebb5e1a-634f-8051-9faf-000be2dabb16", database: "3ebb5e1a634f80f998e3c0fe5b75b6ea" };
const { EDITIONS, TOMES, AUTEURS } = BASES;
const EDITEURS = { dataSource: "16e967fc-8e7b-4b7c-ab98-6a25cbdcd75a", database: "c9dc1efdf33d4ad09711d20d55860d52" };
const rt = s => ({ rich_text: s ? [{ type: "text", text: { content: String(s).slice(0, 1900) } }] : [] });
const nid = id => id.replace(/-/g, "");

// Vitesse (Will, 07/10/2026) : la liste est gardée prête (cache Cloudflare, lu seulement après la vérification admin),
// servie tout de suite et reconstruite en arrière-plan si elle a plus de 30 s. Une modification de fiche vide ce cache.
export const CLE_ADMIN_SERIES = "/__cache/admin-series-v2";
export async function onRequestGet({ request, env, waitUntil }) {
  if (!(await isAdmin(request, env))) return json({ error: "connexion requise" }, 401);
  const r = await cached(request, waitUntil, CLE_ADMIN_SERIES, 30, () => construire(env, waitUntil));
  return new Response(r.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
async function construire(env, waitUntil) {
  const [rows, eRows, tRows, aRows, pRows] = await Promise.all([
    queryAll(env.NOTION_TOKEN, { ...SERIES }),
    toutesEditions(env, waitUntil),
    tousTomes(env, waitUntil),
    queryAll(env.NOTION_TOKEN, { ...AUTEURS }),
    queryAll(env.NOTION_TOKEN, { ...EDITEURS }).catch(() => []),
  ]);
  // Comptes officiels (X, Instagram, TikTok) des auteurs et des éditeurs / magazines, pour les @ des légendes.
  const acc = q => ({ x: handle(text(q["X (Twitter)"])), ig: handle(text(q["Instagram"])), tt: handle(text(q["TikTok"])) });
  const comptes = {};
  for (const a of aRows) comptes[nid(a.id)] = acc(a.properties);
  for (const e of pRows) comptes[nid(e.id)] = { ...acc(e.properties), fr: text(e.properties["Type"]) === "Éditeur FR", mag: /Magazine|Plateforme/.test(text(e.properties["Type"])) };
  const aMettreAJour = [];
  const ctx = contexte(eRows, tRows, aRows), eds = ctx.eds;
  // Couverture d'illustration : le plus petit tome qui en a une, France avant Japon (parus ou à paraître).
  const best = {};
  for (const t of tRows) {
    const q = t.properties, ed = eds[rel(q["Édition"])[0]], c = text(q["Couverture"]); if (!ed || !ed.serie || !c) continue;
    const sc = (num(q["N°"]) ?? 999) * 2 + (ed.pays === "France" ? 0 : 1);
    if (!best[ed.serie] || sc < best[ed.serie].sc) best[ed.serie] = { sc, c };
  }
  // Prochaine sortie de chaque série (France ou Japon), pour ranger « À publier » dans l'ordre (Will, 18/10/2026) :
  // une fiche dont un tome sort bientôt passe en premier, elle arrive au moment où on en parle.
  const auj = new Date().toISOString().slice(0, 10), proch = {};
  for (const t of tRows) {
    const q = t.properties, ed = eds[rel(q["Édition"])[0]], d = date(q["Date de sortie"]); if (!ed || !ed.serie || !d || d < auj) continue;
    if (!proch[ed.serie] || d < proch[ed.serie].d) proch[ed.serie] = { d, pays: ed.pays === "France" ? "FR" : "JP", n: num(q["N°"]) };
  }
  const items = rows.map(r => {
    const p = r.properties || {}, t = text(p["SERIES"]), id = nid(r.id);
    const stFR = text(p["Statut France"]);
    const oblig = obligatoires(p, id, ctx);
    const aut = rel(p["Auteurs"]);
    // Légendes : la ligne de @ suit toujours les comptes actuels des auteurs puis des éditeurs.
    // Si un compte a été ajouté ou changé depuis, la légende est corrigée ici et réenregistrée dans Notion.
    const cs = [...aut, ...rel(p["Éditeurs (fiches)"])].map(k => comptes[k]).filter(Boolean);
    const leg = { ig: text(p["Légende Instagram"]), tt: text(p["Légende TikTok"]), x: text(p["Légende X"]) };
    const NOMS = { ig: "Légende Instagram", tt: "Légende TikTok", x: "Légende X" }, maj = {};
    // X : une ligne, auteurs, magazine puis éditeur français (jamais l'éditeur japonais ; magazine ajouté par Will le 16/10/2026).
    const autC = aut.map(k => comptes[k]).filter(Boolean), frC = rel(p["Éditeurs (fiches)"]).map(k => comptes[k]).filter(c => c && c.fr);
    const magC = rel(p["Éditeurs (fiches)"]).map(k => comptes[k]).filter(c => c && c.mag && c.x);
    // Compte officiel de la série (Twitter Serie / Author / Artist, Will 19/10/2026) : cité comme un auteur, à la suite,
    // pour les séries sans compte perso d'auteur (ex. Dustland → @cxwxd_official). Vaut aussi pour les news, pas que les sorties.
    const twSerie = [text(p["Twitter Author"]), text(p["Twitter Artist"]), text(p["Twitter Serie"])].map(handle).filter(Boolean);
    const mX = { aut: [...autC.map(c => c.x), ...twSerie], fr: frC.map(c => c.x), mag: magC.slice(0, 1).map(c => c.x) };
    for (const k of ["ig", "tt", "x"]) { const n = syncMentions(leg[k], k, k === "x" ? mX : mentionList(cs, k)); if (n !== leg[k]) { leg[k] = n; maj[NOMS[k]] = rt(n); } }
    // Jamais de hashtag sur X (Will, 29/10/2026) : retirés de la légende et réenregistrés dans Notion.
    { const sx = String(leg.x || "").replace(/(^|[ \t]+)#[\p{L}\p{N}_]+/gmu, "").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
      if (sx !== String(leg.x || "").trim()) { leg.x = sx; maj[NOMS.x] = rt(sx); } }
    // En-tête « FICHE N°… » à la place de « Nouvelle fiche » dès que la série a un numéro (Will, 26/11/2026), réenregistré dans Notion.
    { const nf = num(p["N° fiche"]); for (const k of ["ig", "tt", "x"]) { const e = enteteFiche(leg[k], nf); if (e !== leg[k]) { leg[k] = e; maj[NOMS[k]] = rt(e); } } }
    // Programmée (N° de fiche) = plus en coup de cœur (Will, 05/12/2026) : décochée aussi dans Notion.
    const programmee = !!num(p["N° fiche"]);
    if (programmee && check(p["Prochaine à traiter"])) maj["Prochaine à traiter"] = { checkbox: false };
    if (Object.keys(maj).length) aMettreAJour.push([r.id, maj]);
    return {
      // Date de création de la fiche dans Notion, pour le tri « Récemment ajoutées » (Will, 19/10/2026).
      cree: r.created_time || null,
      id, notion: r.url, t, fr: text(p["Titre FR"]), jp: text(p["Titre Original"]), slug: slugSerie(p),
      statut: statut(p), publier: statut(p) === PUBLIC, visible: estVisible(p), date: date(p["Date de publication"]),
      leg,
      coeur: check(p["Prochaine à traiter"]) && !programmee, promo: check(p["Promo"]), promoLe: date(p["Promo faite le"]), editions: rel(p["Éditions"]).length,
      // Pour générer l'image « Nouvelle fiche » depuis le back-office.
      resume: text(p["Résumé"]), resumeImg: text(p["Résumé image"]), num: num(p["N° fiche"]), scen: text(p["Scénariste"]), dess: text(p["Dessinateur"]), genres: list(p["Genre"]), pubFR: list(p["Éditeur Français"]).join(", "),
      sns: reseaux(p, ctx), exFR: extraitFR(p), oblig: oblig.map(([k, ok]) => ({ k, ok })), manque: oblig.filter(o => !o[1]).map(o => o[0]),
      next: proch[id] || null,
      cover: best[id]?.c || text(p["Couverture T1"]), type: text(p["Type"]), y1: num(p["Année Début"]), y2: num(p["Année Fin"]), stJP: text(p["Statut Japon"]), stFR,
    };
  }).filter(s => s.t).sort((a, b) => a.t.localeCompare(b.t, "fr"));
  if (aMettreAJour.length) {
    const save = Promise.all(aMettreAJour.map(([id, properties]) => fetch(`https://api.notion.com/v1/pages/${id}`, {
      method: "PATCH", headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "content-type": "application/json" },
      body: JSON.stringify({ properties }) }).catch(() => null)));
    waitUntil ? waitUntil(save) : await save;
  }
  return { items };
}
