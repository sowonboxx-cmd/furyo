// Prépublication en story (Will, 23/11/2026) : les chapitres sortis ou à paraître (d'aujourd'hui → 7 jours après ; les numéros déjà passés ne sont plus proposés, Will 23/11/2026),
// pour la ligne « Prépublication » du calendrier éditorial. Chaque ligne : la série, le magazine, le numéro, le chapitre,
// la couverture du DERNIER tome paru de la série (jamais la couverture du magazine) et l'état de la story (file igq).
//   GET /api/admin/prepubstory → { items: [{ id, serie, slug, magazine, numero, chapitre, date, avant, cover, story }] }
import { text, date, num, rel, list, queryAll, slugSerie } from "../../../lib/notion.js";
import { json, isAdmin } from "../../../lib/admin.js";

const PREPUB = { dataSource: "e4e66558-3cf0-41f1-afc2-5147566cbf3e", database: "f0b7c0f91f4d442597cbbb169b7abbda" };
const EDITIONS = { dataSource: "ab76d47e-6580-4eab-abb5-87012c3b81a9", database: "c87f41f89f8142e5b45bb21f66416f6f" };
const TOMES = { dataSource: "bb621014-699d-4209-b488-18f5e53dd3df", database: "8bebb5bd70554da9b2801c132181a521" };
const nid = id => String(id || "").replace(/-/g, "");
const jour = d => d.toLocaleDateString("sv", { timeZone: "Europe/Paris" });

// Chargement rapide (Will, 09/12/2026 : le calendrier mettait longtemps à montrer les chapitres) : la partie Notion
// (chapitres, séries, couvertures, une dizaine d'appels) est gardée en cache et renvoyée tout de suite, puis refaite
// en arrière-plan si elle a plus de 2 minutes ; l'état des stories (file igq, dans le KV) est toujours lu en direct.
// La Validation efface ce cache quand un chapitre change (veille.js).
const CLE_PPS = "https://furyogang.com/cache/admin/prepubstory-v7";
const FRAIS = 120;

export async function onRequestGet({ request, env, waitUntil }) {
  if (!(await isAdmin(request, env))) return json({ error: "connexion requise" }, 401);
  const debut = jour(new Date()), k = new Request(CLE_PPS);
  let data = null;
  if (!new URL(request.url).searchParams.has("refresh")) {
    const hit = await caches.default.match(k).catch(() => null);
    if (hit) { const d = await hit.json().catch(() => null); if (d && d.debut === debut && Array.isArray(d.items)) { data = d; if ((Date.now() - d.t) / 1000 > FRAIS) waitUntil(construire(env, k).catch(() => {})); } }
  }
  if (!data) data = await construire(env, k);
  const items = await Promise.all(data.items.map(async it => {
    const story = env.STATS ? await env.STATS.get("igq:" + it.id, "json") : null;
    return { ...it, story: story ? { quand: story.quand, fait: story.fait || "", err: story.err || "", ignore: !!story.ignore } : null };
  }));
  // Les chapitres sortis ces 3 derniers jours et pas encore programmés restent proposés (Will, 12/12/2026 : le Goraku du 11
  // avait disparu le lendemain, il voulait encore le publier). Au-delà, seulement ceux dont la story existe.
  const recent = jour(new Date(Date.now() - 3 * 864e5));
  const mags = await Promise.all((data.mags || []).filter(m => m.date >= jour(new Date(Date.now() - 7 * 864e5))).map(async m => {
    const q = env.STATS ? await env.STATS.get("igq:" + m.id, "json") : null;
    return { ...m, prog: q ? { quand: q.quand, fait: q.fait || "", xLien: q.xLien || "", err: q.xErr || q.err || "", ignore: !!q.ignore } : null };
  }));
  return json({ items: items.filter(it => (it.date || "") >= recent || (it.story && !it.story.ignore)), mags });
}

async function construire(env, k) {
  // Les chapitres déjà sortis restent dans la liste tant que leur story est programmée ou partie (Will, 09/12/2026 :
  // les stories des chapitres du 7-8 décembre programmées pour le 9 avaient disparu du calendrier le jour même).
  const debut = jour(new Date()), avant = jour(new Date(Date.now() - 14 * 864e5)), fin = jour(new Date(Date.now() + 7 * 864e5));
  const rows = await queryAll(env.NOTION_TOKEN, { ...PREPUB, body: { filter: { and: [
    { property: "Date de sortie", date: { on_or_after: avant } }, { property: "Date de sortie", date: { on_or_before: fin } },
    { or: [{ property: "Statut", select: { equals: "Paru" } }, { property: "Statut", select: { equals: "À paraître" } }, { property: "Statut", select: { equals: "Pause" } }] },
    { property: "Écarté", checkbox: { equals: false } }] }, sorts: [{ property: "Date de sortie", direction: "ascending" }] } }).catch(() => []);
  const sIds = [...new Set(rows.map(r => rel(r.properties["Série"])[0]).filter(Boolean))];
  // Titres des séries
  const series = {};
  await Promise.all(sIds.map(async id => {
    const p = await (await fetch(`https://api.notion.com/v1/pages/${id}`, { headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28" } })).json().catch(() => null);
    const pr = (p && p.properties) || {};
    series[id] = { t: text(pr["Titre FR"]) || text(pr["SERIES"]), slug: slugSerie(pr), cover1: text(pr["Couverture T1"]) };
  }));
  // Dernier tome paru de chaque série (édition japonaise d'abord), avec sa couverture.
  if (sIds.length) {
    const eds = await queryAll(env.NOTION_TOKEN, { ...EDITIONS, body: { filter: { or: sIds.slice(0, 100).map(id => ({ property: "Série", relation: { contains: id } })) } } }).catch(() => []);
    const ed = eds.map(e => ({ id: nid(e.id), serie: rel(e.properties["Série"])[0], jp: /japon/i.test(text(e.properties["Pays"])) }));
    const tomes = ed.length ? await queryAll(env.NOTION_TOKEN, { ...TOMES, body: { filter: { and: [
      { or: ed.slice(0, 100).map(e => ({ property: "Édition", relation: { contains: e.id } })) },
      // Tome à paraître compris dès que sa couverture est connue (Will, 18/12/2026 : Matsuoka T.05 du 25/12 plutôt que le T.04).
      { property: "Date de sortie", date: { on_or_before: jour(new Date(Date.now() + 60 * 864e5)) } }] } } }).catch(() => []) : [];
    const best = {};
    for (const t of tomes) {
      const e = ed.find(x => x.id === rel(t.properties["Édition"])[0]); if (!e) continue;
      const cov = text(t.properties["Couverture"]) || (t.properties["Couverture"] && t.properties["Couverture"].url) || ""; if (!cov) continue;
      const n = num(t.properties["N°"]) || 0, sc = (e.jp ? 1e6 : 0) + n, cur = best[e.serie];
      if (!cur || sc > cur.sc) best[e.serie] = { sc, cover: cov, n };
    }
    for (const id of sIds) if (series[id]) { series[id].cover = (best[id] && best[id].cover) || series[id].cover1 || ""; series[id].tome = best[id] ? best[id].n : null; }
  }
  const items = await Promise.all(rows.map(async r => {
    const p = r.properties, sid = rel(p["Série"])[0], s = series[sid] || {};
    const id = nid(r.id);
    return { id, serie: s.t || text(p["Titre au sommaire"]) || text(p["Entrée"]).split(" · ")[0], slug: s.slug || "", magazine: text(p["Magazine"]), numero: text(p["Numéro"]),
      chapitre: num(p["Chapitre"]), date: date(p["Date de sortie"]), statut: text(p["Statut"]), avant: list(p["Mise en avant"]),
      // Jamais la couverture d'un numéro du magazine (Will, 18/12/2026) : série sans tome -> « Couverture T1 » de la fiche série.
      cover: s.cover || "", tome: s.tome,
      // Will, 23/11/2026 : page couleur / couverture du prochain tome à la place du dernier tome, et une ligne d'info sous le titre.
      visuel: (p["Visuel story"] && p["Visuel story"].url) || "", sousTitre: text(p["Sous-titre story"]),
      couvNumero: (p["Couverture du numéro"] && p["Couverture du numéro"].url) || "" };
  }));
  // Post X par magazine (Will, 22/12/2026) : un post par numéro paru (magazines papier, pas les plateformes en ligne),
  // séries en pause comprises (grisées sur le visuel). Les pauses ne vont pas dans les stories.
  const mags = {};
  for (const it of items) {
    if (!it.magazine || /en ligne/i.test(it.magazine) || !it.date || it.date > debut) continue;
    const k = "magx-" + (it.magazine + "-" + it.numero + "-" + it.date).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    const m = mags[k] = mags[k] || { id: k, magazine: it.magazine, numero: it.numero, date: it.date, cover: "", series: [] };
    if (!m.cover && it.couvNumero) m.cover = it.couvNumero;
    m.series.push({ t: it.serie, slug: it.slug, ch: it.chapitre, pause: it.statut === "Pause", cover: it.cover });
  }
  const data = { debut, t: Date.now(), items: items.filter(it => it.statut !== "Pause"), mags: Object.values(mags) };
  await caches.default.put(k, new Response(JSON.stringify(data), { headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" } }));
  return data;
}
