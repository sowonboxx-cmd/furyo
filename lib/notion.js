// Petits outils partagés pour lire les bases Notion depuis les fonctions Cloudflare Pages.
// Ancien site Akita fermé le 22/11/2026 : les couvertures www.akitashoten.co.jp/comics/<ISBN-10>/cover renvoient une 404
// (Will 06/12/2026 : couvertures Crows × Worst disparues). Nouvelle adresse : le CDN du nouveau site, par ISBN-13.
const isbn13 = i10 => { const b = "978" + i10.slice(0, 9); let s = 0; for (let k = 0; k < 12; k++) s += +b[k] * (k % 2 ? 3 : 1); return b + ((10 - s % 10) % 10); };
export const couvAkita = u => typeof u === "string" && u.indexOf("akitashoten.co.jp/comics/") >= 0
  ? u.replace(/https?:\/\/www\.akitashoten\.co\.jp\/comics\/(\d{9}[\dXx])\/cover\b/g, (m, i) => "https://d1xf7u1a37nxei.cloudfront.net/book_entities/" + isbn13(i.toUpperCase()) + "/cover-1.jpg")
  : u;
export const text = p => {
  if (!p) return "";
  const arr = p.title || p.rich_text;
  if (arr) return couvAkita(arr.map(t => t.plain_text).join("").trim());
  if (p.select) return p.select.name || "";
  if (p.multi_select) return p.multi_select.map(o => o.name).join(", ");
  if (p.url !== undefined) return couvAkita(p.url || "");
  if (p.number !== undefined) return p.number;
  return "";
};
export const num = p => (p && typeof p.number === "number" ? p.number : null);
export const date = p => (p && p.date && p.date.start) || "";
export const check = p => !!(p && p.checkbox);
export const rel = p => (p && p.relation ? p.relation.map(r => r.id.replace(/-/g, "")) : []);
export const list = p => (p && p.multi_select ? p.multi_select.map(o => o.name) : []);

// Interroge une base (API data_sources récente, sinon ancienne API databases), toutes les pages.
// max : arrête la pagination dès qu'on a assez de lignes (Will, 12/12/2026 : /api/prepub parcourait toute la base, 9 s,
// et sa mise à jour en arrière-plan échouait, le Goraku du 11/12 n'apparaissait pas).
export async function queryAll(token, { dataSource, database, body = {}, max = 0 }) {
  const attempts = [
    { url: `https://api.notion.com/v1/data_sources/${dataSource}/query`, version: "2025-09-03" },
    { url: `https://api.notion.com/v1/databases/${database}/query`, version: "2022-06-28" },
  ];
  let lastErr = "";
  for (const a of attempts) {
    const rows = [];
    let cursor, ok = true;
    do {
      // Notion limite à ~3 requêtes/s : sur « 429 » ou « 5xx », on réessaie (jusqu'à 3 fois) après la pause demandée.
      let res;
      for (let k = 0; k < 4; k++) {
        res = await fetch(a.url, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Notion-Version": a.version, "Content-Type": "application/json" },
          body: JSON.stringify({ page_size: 100, ...body, ...(cursor ? { start_cursor: cursor } : {}) }),
        });
        if (res.status !== 429 && res.status < 500) break;
        const wait = Math.min(4000, (Number(res.headers.get("Retry-After")) || 0.6 * (k + 1)) * 1000);
        await new Promise(f => setTimeout(f, wait));
      }
      if (!res.ok) { ok = false; lastErr = `${res.status} ${await res.text()}`; break; }
      const j = await res.json();
      rows.push(...j.results);
      cursor = j.has_more && !(max && rows.length >= max) ? j.next_cursor : undefined;
    } while (cursor);
    if (ok) return rows;
  }
  throw new Error(lastErr);
}

// Réponse JSON mise en cache à la périphérie. Après « seconds », la version en cache est encore servie
// tout de suite pendant que la nouvelle se prépare en arrière-plan (pas d'attente pour le visiteur).
// ?refresh force une reconstruction immédiate.
export async function cached(request, waitUntil, key, seconds, build) {
  const cache = caches.default;
  const k = new Request(new URL(key, request.url).toString());
  // Une réponse d'erreur ({ error }) n'est jamais mise en cache : statut 404/503 et « no-store » (Will, 20/11/2026 :
  // un « introuvable » passager restait 7 jours en cache pour Bremen et A-BOUT!, l'Ultimate Dashboard ne voyait que le T1).
  const erreur = data => new Response(JSON.stringify({ synced: new Date().toISOString(), ...data, status: undefined }), {
    status: data.status || 404, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  const make = async () => {
    const data = await build();
    if (data && data.error) return erreur(data);
    const body = JSON.stringify({ synced: new Date().toISOString(), ...data });
    const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60, s-maxage=604800", "X-Built": String(Date.now()) };
    await cache.put(k, new Response(body, { headers }));
    return new Response(body, { headers });
  };
  if (!new URL(request.url).searchParams.has("refresh")) {
    const hit = await cache.match(k);
    // Une erreur enregistrée avant ce correctif est ignorée et effacée.
    const vieilleErreur = hit && Number(hit.headers.get("content-length") || 0) < 400 && /^\{"synced":"[^"]*","error":/.test(await hit.clone().text());
    if (vieilleErreur) waitUntil(cache.delete(k).catch(() => {}));
    else if (hit) {
      const age = (Date.now() - Number(hit.headers.get("X-Built") || 0)) / 1000;
      // Une seule reconstruction à la fois par clé (Will, 12/12/2026) : chaque visiteur en lançait une, Notion répondait
      // « trop de requêtes » (429) et la version en cache restait vieille de plusieurs jours.
      if (age > seconds) waitUntil((async () => {
        const verrou = new Request(k.url + (k.url.includes("?") ? "&" : "?") + "__verrou=1");
        if (await cache.match(verrou)) return;
        await cache.put(verrou, new Response("1", { headers: { "Cache-Control": "public, max-age=90" } }));
        try { await make(); } catch (e) { console.log("cached: échec de la reconstruction de " + key + " : " + (e && e.message || e)); }
        finally { await cache.delete(verrou).catch(() => {}); }
      })().catch(() => {}));
      return hit;
    }
  }
  try { return await make(); }
  catch (e) {
    return new Response(JSON.stringify({ error: String(e.message || e).slice(0, 400) }), { status: 502, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  }
}

// Adresse d'une série : le titre français s'il existe (série publiée en France), sinon le titre officiel. Jamais de traduction maison.
export const slugSerie = p => slugify(text(p["Titre FR"]) || text(p["SERIES"]));
export const slugify = s => String(s || "").replace(/œ/g, "oe").replace(/Œ/g, "OE").replace(/æ/g, "ae").replace(/Æ/g, "AE").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Ancien site Akita (www.akitashoten.co.jp/<magazine>/<année>/<n°>) fermé le 22/11/2026 : les liens de numéro
// renvoient vers les numéros précédents du nouveau site magazines.akitashoten.co.jp (Will).
export const akitaLien = u => (u || "")
  .replace(/^https?:\/\/www\.akitashoten\.co\.jp\/(w-champion|m-champion|youngchampion|bessatsu-yc|red|b-champion)\/[^?#]+$/, "https://magazines.akitashoten.co.jp/$1/backnumber")
  .replace(/^https?:\/\/www\.akitashoten\.co\.jp\/(w-champion|m-champion|youngchampion|bessatsu-yc|red|b-champion)\/?$/, "https://magazines.akitashoten.co.jp/$1");
