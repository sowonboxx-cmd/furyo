// CORS pour les sites amis (lovecraft.furyogang.com, Will 07/12/2026) : voir lib/cors.js.
// Seules quelques routes sont ouvertes, et seulement à une liste fixe d'origines ; rien ne change pour furyogang.com.
import { origineOk, entetesCors, ROUTES_CORS } from "../../lib/cors.js";
export async function onRequest({ request, next }) {
  const o = request.headers.get("origin"), p = new URL(request.url).pathname;
  if (!o || !origineOk(o) || !ROUTES_CORS.test(p)) return next();
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: entetesCors(o) });
  const r = await next(), out = new Response(r.body, r);
  for (const [k, v] of Object.entries(entetesCors(o))) out.headers.set(k, v);
  return out;
}
