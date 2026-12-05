// POST /api/admin/update {id, statut?, coeur? (= Prochaine à traiter), resume?, legIG?, legTT?, legX?} : modifie la série dans Notion (back-office, connecté seulement).
// statut = « À valider » | « Validé · admins » | « En ligne · public » (colonne Statut). Passer « En ligne · public » remplit
// la date de publication si elle est vide. Les caches publics sont vidés.
import { json, isAdmin } from "../../../lib/admin.js";
import { STATUTS, PUBLIC, A_VALIDER } from "../../../lib/site.js";
const rt = s => ({ rich_text: s ? [{ type: "text", text: { content: String(s).slice(0, 1900) } }] : [] });

// Toute erreur repart en JSON : avant, une exception renvoyait la page d'erreur HTML de Cloudflare et Safari affichait
// « The string did not match the expected pattern » sans la vraie cause (Will, 14/10/2026).
export async function onRequestPost(ctx) {
  try { return await maj(ctx); } catch (e) { return json({ error: "erreur serveur : " + String(e && e.message || e).slice(0, 200) }, 500); }
}
async function maj({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "connexion requise" }, 401);
  let b = {}; try { b = await request.json(); } catch (e) {}
  if (!/^[0-9a-f]{32}$/.test(b.id || "")) return json({ error: "série inconnue" }, 400);
  // Film (page « À l'écran ») : seul le statut change, depuis le site (Will, 12/10/2026).
  if (b.kind === "film") {
    if (!STATUTS.includes(b.statut)) return json({ error: "statut inconnu" }, 400);
    const rf = await fetch(`https://api.notion.com/v1/pages/${b.id}`, { method: "PATCH",
      headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
      body: JSON.stringify({ properties: { "Statut": { select: { name: b.statut } } } }) });
    if (!rf.ok) return json({ error: "Notion a refusé : " + (await rf.text()).slice(0, 300) }, 400);
    await Promise.all(["/api/films?v=3", "/api/films?v=3&admin=1"].map(k => caches.default.delete(new Request(new URL(k, request.url).toString()))));
    return json({ ok: true, statut: b.statut });
  }
  const props = {};
  if (STATUTS.includes(b.statut)) {
    props["Statut"] = { select: { name: b.statut } };
    if (b.statut === PUBLIC && !b.date) props["Date de publication"] = { date: { start: new Date().toISOString().slice(0, 10) } };
  }
  if (typeof b.resume === "string") props["Résumé"] = rt(b.resume);
  // N° de fiche choisi par Will (vide = numéro attribué automatiquement).
  if ("num" in b) { const n = Number(b.num); props["N° fiche"] = { number: b.num === "" || b.num === null || !(n > 0) ? null : Math.round(n) }; }
  // Série programmée (N° de fiche) : le coup de cœur sert à repérer les prochaines à faire, il est retiré (Will, 05/12/2026).
  if (props["N° fiche"] && props["N° fiche"].number && b.coeur !== true) props["Prochaine à traiter"] = { checkbox: false };
  if (typeof b.resumeImg === "string") props["Résumé image"] = rt(b.resumeImg);
  // Résumé court commun à tous les posts de sortie de tome de la série (écran Validation).
  if (typeof b.resumeSortie === "string") props["Résumé sortie"] = rt(b.resumeSortie.trim());
  if (typeof b.coeur === "boolean") props["Prochaine à traiter"] = { checkbox: b.coeur };
  // Promo réseaux faite (post-fiche publié) — back-office uniquement, n'affecte pas le site (Will, 19/10/2026).
  if (typeof b.promo === "boolean") props["Promo"] = { checkbox: b.promo };
  // Promo réseaux cochée = fiche présentée : elle passe aussi « Sur le site » (Will, 26/11/2026), avec sa date de publication.
  if (b.promo === true && !STATUTS.includes(b.statut)) { props["Statut"] = { select: { name: PUBLIC } }; props["Date de publication"] = props["Date de publication"] || { date: { start: new Date().toISOString().slice(0, 10) } }; }
  // Date de la promo réseaux (Will, 11/11/2026) : remplie quand on coche, vidée quand on décoche (ou date choisie).
  if (typeof b.promo === "boolean") props["Promo faite le"] = { date: b.promo ? { start: /^\d{4}-\d{2}-\d{2}$/.test(b.promoLe || "") ? b.promoLe : new Date().toISOString().slice(0, 10) } : null };
  // Légendes des réseaux (depuis le Studio « Nouvelle fiche »).
  if (typeof b.legIG === "string") props["Légende Instagram"] = rt(b.legIG);
  if (typeof b.legTT === "string") props["Légende TikTok"] = rt(b.legTT);
  if (typeof b.legX === "string") props["Légende X"] = rt(b.legX);
  if (!Object.keys(props).length) return json({ error: "rien à changer" }, 400);
  const r = await fetch(`https://api.notion.com/v1/pages/${b.id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
    body: JSON.stringify({ properties: props }),
  });
  if (!r.ok) return json({ error: "Notion a refusé : " + (await r.text()).slice(0, 300) }, 400);
  // Le site se met à jour tout de suite : on jette les versions en cache des listes publiques.
  const c = caches.default;
  await Promise.all(["/api/series?v=6", "/api/series?v=6&admin=1", "/__cache/admin-series-v2", "/api/avancement", "/api/calendrier", "/api/serie-index", "/api/biblio?v=2", "/api/biblio?v=3", "/api/biblio?v=3&id=" + b.id, ...(/^[a-z0-9-]+$/.test(b.slug || "") ? ["/api/serie?s=" + b.slug, "/api/serie?s=" + b.slug + "&admin=1"] : [])].map(k => c.delete(new Request(new URL(k, request.url).toString())))).catch(() => {});
  const p = ((await r.json().catch(() => ({}))).properties) || {};
  const st = ((p["Statut"] || {}).select || {}).name || A_VALIDER;
  return json({ ok: true, statut: st, publier: st === PUBLIC, promo: !!((p["Promo"] || {}).checkbox), promoLe: ((p["Promo faite le"] || {}).date || {}).start || "", date: ((p["Date de publication"] || {}).date || {}).start || "" });
}
