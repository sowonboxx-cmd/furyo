// GET /api/magazines-prochains : adresse « fantôme » en lecture seule pour l'Ultimate Dashboard de Will (21/12/2026).
// Pour chaque magazine suivi par la veille « Prépublication magazines » : le dernier numéro paru (date, numéro, chapitres de nos séries)
// et le prochain (date et numéro s'ils sont connus, sinon une date estimée d'après le rythme). Jamais de chapitre à venir (règle prépub).
// Pas de lien dans le menu du site, pas d'index ; aucune donnée privée. CORS ouvert pour que le dashboard puisse lire.
import { text, num, date, queryAll, cached } from "../../lib/notion.js";
import { MAG_LINK } from "./prepub.js";

const PREPUB = { dataSource: "e4e66558-3cf0-41f1-afc2-5147566cbf3e", database: "f0b7c0f91f4d442597cbbb169b7abbda" };
const jour = d => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10); // date du jour au Japon
const plus = (s, n) => jour(new Date(Date.parse(s + "T00:00:00+09:00") + n * 864e5));
const ecart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// Young Champion 2027 No.2 (22/12/2026) : « 新年No.3 » annoncé pour le mardi 12/01/2027 (pas de numéro le 5 janvier).
const ANNONCES = { "Young Champion": { apres: "2026-12-22", date: "2027-01-12", numero: "2027年No.3" } };

export async function onRequestGet({ env, request, waitUntil }) {
  const cors = { "access-control-allow-origin": "*", "x-robots-tag": "noindex" };
  if (!env.NOTION_TOKEN) return new Response(JSON.stringify({ error: "indisponible" }), { status: 503, headers: cors });
  const res = await cached(request, waitUntil, "/api/magazines-prochains", 600, async () => {
    const auj = jour(new Date());
    const rows = await queryAll(env.NOTION_TOKEN, { ...PREPUB, body: {
      filter: { and: [
        { property: "Date de sortie", date: { on_or_after: plus(auj, -90) } },
        { property: "Écarté", checkbox: { equals: false } },
      ] },
      sorts: [{ property: "Date de sortie", direction: "ascending" }], page_size: 100,
    }, max: 600 });
    const mags = {}, SER = {};
    for (const r of rows) {
      const p = r.properties || {}, mag = text(p["Magazine"]), d = date(p["Date de sortie"]);
      if (!mag || !d) continue;
      const m = mags[mag] = mags[mag] || { magazine: mag, numeros: {} };
      const n = m.numeros[d] = m.numeros[d] || { date: d, numero: text(p["Numéro"]), lien: text(p["Lien du numéro"]), series: [] };
      if (!n.numero) n.numero = text(p["Numéro"]);
      // Index par série (Will, 21/12/2026 : le dashboard suit aussi des séries seules, ex. ドゥーム, NINE PEAKS).
      const nom = (text(p["Entrée"]) || "").split(" · ")[0];
      if (nom) { const sr = SER[nom] = SER[nom] || { serie: nom, titreJp: text(p["Titre au sommaire"]), magazine: mag, sorties: [], futur: null };
        if (d <= auj && text(p["Statut"]) === "Paru") sr.sorties.push({ date: d, chapitre: num(p["Chapitre"]) || null, numero: text(p["Numéro"]), lecture: text(p["Lecture en ligne"]) || "" });
        else if (d > auj && !sr.futur) sr.futur = d; }
      if (d <= auj) n.series.push({ serie: (text(p["Entrée"]) || "").split(" · ")[0], titreJp: text(p["Titre au sommaire"]), chapitre: num(p["Chapitre"]) || null, statut: text(p["Statut"]) || "", lecture: text(p["Lecture en ligne"]) || "" });
    }
    const out = Object.values(mags).map(m => {
      const dates = Object.keys(m.numeros).sort(), passees = dates.filter(d => d <= auj), futures = dates.filter(d => d > auj);
      const der = passees.length ? m.numeros[passees[passees.length - 1]] : null;
      // Rythme : écart médian entre les numéros parus (7 = hebdo, 14 = bimensuel, ~30 = mensuel).
      const ec = passees.slice(1).map((d, i) => ecart(passees[i], d)).filter(x => x > 0).sort((a, b) => a - b);
      const rythme = ec.length ? ec[Math.floor(ec.length / 2)] : null;
      let prochain = null;
      if (futures.length) { const f = m.numeros[futures[0]]; prochain = { date: f.date, numero: f.numero || "", estime: false }; }
      else if (der && rythme) { let d = der.date; while (d <= auj) d = plus(d, rythme); prochain = { date: d, numero: "", estime: true }; }
      // Prochain numéro annoncé par le magazine lui-même (sommaire « 次号 »), plus fiable que le rythme (fêtes de fin d'année…).
      const an = ANNONCES[m.magazine]; if (an && an.apres === (der && der.date) && an.date > auj) prochain = { date: an.date, numero: an.numero, estime: false };
      const site = MAG_LINK[Object.keys(MAG_LINK).find(k => m.magazine.toLowerCase().startsWith(k.toLowerCase())) || ""] || "";
      return {
        magazine: m.magazine, site, rythmeJours: rythme,
        dernier: der ? { date: der.date, numero: der.numero, lien: der.lien || site, series: der.series } : null,
        prochain,
      };
    }).sort((a, b) => ((a.prochain && a.prochain.date) || "9").localeCompare((b.prochain && b.prochain.date) || "9"));
    const series = Object.values(SER).filter(sr => sr.sorties.length || sr.futur).map(sr => {
      const l = sr.sorties, der = l[l.length - 1] || null;
      const ec = l.slice(1).map((x, i) => ecart(l[i].date, x.date)).filter(x => x > 0).sort((a, b) => a - b);
      const rythme = ec.length ? ec[Math.floor(ec.length / 2)] : null;
      let prochain = null;
      if (sr.futur) prochain = { date: sr.futur, estime: false };
      else if (der && rythme) { let d = der.date; while (d <= auj) d = plus(d, rythme); prochain = { date: d, estime: true }; }
      // Pas avant le prochain numéro du magazine (numéros doubles, fêtes de fin d'année).
      const mp = (out.find(x => x.magazine === sr.magazine) || {}).prochain;
      if (prochain && prochain.estime && mp && mp.date > prochain.date) prochain = { date: mp.date, estime: mp.estime };
      return { serie: sr.serie, titreJp: sr.titreJp, magazine: sr.magazine, rythmeJours: rythme, dernier: der, prochain };
    }).sort((a, b) => a.serie.localeCompare(b.serie));
    return { maj: new Date().toISOString(), aujourdhuiJapon: auj, series, note: "Chapitres seulement pour les numéros parus. « estime » = date déduite du rythme, pas annoncée.", magazines: out };
  });
  const h = new Headers(res.headers); for (const [k, v] of Object.entries(cors)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}
