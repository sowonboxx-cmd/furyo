// GET /api/lovecraft/collectionneurs : les collectionneurs de « Les Chefs-d'œuvre de Lovecraft » (site lovecraft.furyogang.com, Will 07/12/2026).
// Lit « Ma collection » des membres (KV STATS, clés bib:<membre>) : c = possédés, q = « Je cherche », d = en double.
// Mêmes règles que la page Membres de FuryoGang :
//   - sans connexion : seulement les chiffres (nombre de collectionneurs, et pour chaque tome combien l'ont / le cherchent) ;
//   - membre connecté : la liste (pseudo, identifiant, photo, n° de membre, badges) avec leurs tomes. Jamais l'e-mail,
//     jamais les membres « Masqué » dans Notion.
// Mis en cache 5 minutes (la liste complète), la réponse est ensuite filtrée selon la connexion.
import { membre } from "../../../lib/auth.js";
import { queryAll, check } from "../../../lib/notion.js";
import { MEMBRES, fiche } from "../../../lib/membres.js";
import { estAdminEmail } from "../../../lib/auth.js";
import { catalogue } from "../../../lib/badges.js";

export const LOVECRAFT = "3eeb5e1a634f819d8bfad5d72acd219f"; // fiche Série Notion « Les Chefs-d'œuvre de Lovecraft »
const ID = /^[0-9a-f]{32}$/;
const lireJ = async (env, k) => { try { return JSON.parse((await env.STATS.get(k)) || "null") || {}; } catch (e) { return {}; } };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" } });

async function construire(env) {
  const cles = []; let cursor;
  do { const r = await env.STATS.list({ prefix: "bib:", cursor }); for (const k of r.keys) cles.push(k.name); cursor = r.list_complete ? null : r.cursor; } while (cursor);
  const parMembre = (await Promise.all(cles.map(async k => {
    const id = k.slice(4); if (!ID.test(id)) return null;
    const b = await lireJ(env, k), a = [], q = [], d = [];
    for (const [t, s] of Object.entries(b.c || {})) if (s === LOVECRAFT) a.push(t);
    for (const [t, s] of Object.entries(b.q || {})) if (s === LOVECRAFT) q.push(t);
    for (const [t, s] of Object.entries(b.d || {})) if (s === LOVECRAFT && (b.c || {})[t]) d.push(t);
    return a.length || q.length ? { id, a, q, d } : null;
  }))).filter(Boolean);
  const [rows, cat] = await Promise.all([queryAll(env.NOTION_TOKEN, { ...MEMBRES }), catalogue(env.NOTION_TOKEN).catch(() => [])]);
  const fiches = {};
  for (const r of rows) { if (check(r.properties["Masqué"])) continue; fiches[r.id.replace(/-/g, "")] = fiche(r, { admin: await estAdminEmail(r.properties["Email"]?.email, env), cat }); }
  const items = parMembre.filter(x => fiches[x.id]).map(x => { const f = fiches[x.id];
    return { id: f.id, pseudo: f.pseudo, slug: f.slug, photo: f.photo, num: f.num, badges: f.badges, possede: x.a, cherche: x.q, doubles: x.d || [] }; });
  items.sort((x, y) => y.possede.length - x.possede.length || (x.num || 1e9) - (y.num || 1e9));
  const tomes = {};
  const T = t => (tomes[t] = tomes[t] || { a: 0, q: 0, d: 0 });
  for (const x of items) { for (const t of x.possede) T(t).a++; for (const t of x.cherche) T(t).q++; for (const t of x.doubles) T(t).d++; }
  return { serie: LOVECRAFT, total: items.length, tomes, items, maj: new Date().toISOString() };
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.STATS) return J({ error: "stockage indisponible" }, 503);
  const k = new Request(new URL("/api/lovecraft/collectionneurs?cache", request.url).toString()), cache = caches.default;
  let data; const hit = !new URL(request.url).searchParams.has("refresh") && await cache.match(k);
  if (hit) data = await hit.json();
  else { data = await construire(env); waitUntil(cache.put(k, new Response(JSON.stringify(data), { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } }))); }
  const u = await membre(request, env).catch(() => null);
  if (u && u.m) return J({ ...data, connecte: true });
  const { items, ...chiffres } = data;
  return J({ ...chiffres, items: [], connecte: false });
}
