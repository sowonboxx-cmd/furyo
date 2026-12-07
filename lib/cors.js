// Sites amis autorisés à appeler l'API FuryoGang avec la session du membre (cookie fg_user envoyé).
// lovecraft.furyogang.com est sur le même site (furyogang.com) : le navigateur envoie le cookie SameSite=Lax
// quand la page Lovecraft fait fetch(..., { credentials: "include" }). Il faut seulement les en-têtes CORS ci-dessous.
export const ORIGINES = ["https://lovecraft.furyogang.com"];
// Routes ouvertes à ces sites (les autres restent réservées à furyogang.com).
export const ROUTES_CORS = /^\/api\/(auth\/me|collection|lovecraft|biblio)(\/|$)/;
export const origineOk = o => ORIGINES.includes(String(o || ""));
export function entetesCors(origin) {
  return { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type", "access-control-max-age": "600", "vary": "Origin" };
}
