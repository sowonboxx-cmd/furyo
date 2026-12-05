// Pages d'extrait d'une série (Will, 25-26/11/2026) : 5 pages du chapitre 1, choisies dans le calendrier du QG (KV fx:<id>).
// Servent au carrousel « Extrait » des fiches réseaux et à la partie Extrait de la fiche série sur le site.
// Pages posées par Claude tant que Will n'en a pas choisi d'autres.
export const DEPART_EX = {
  "3ebb5e1a634f801aa127dbe7bfbe14d6": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/crows/${i}.jpg`), fin: "grille" },
  // Hell Dogs T.1 (Kana) : pages choisies par Will le 26/11/2026 (p. 6, 10, 13, 20 et la dernière page).
  "3ebb5e1a634f80e895d5ee07b38792c1": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/hell-dogs/${i}.jpg`), fin: "grille" },
  // Nora wo Tsuku T.1 (Nihon Bungeisha, VO) : pages choisies par Will le 26/11/2026 (p. 1, 3, 20, 22, 28).
  "3ebb5e1a634f80398e33c23c3562a294": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/nora-wo-tsuku/${i}.jpg`), fin: "grille" },
  // Mon vieux T.1 (Shōgakukan, VO) : pages choisies par Will le 26/11/2026 (1, 3, 5, 6 et 7 sur les 8 proposées).
  "3ebb5e1a634f803b9a4edec160757b49": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/mon-vieux/${i}.jpg`), fin: "grille" },
  // Anguilles démoniaques (Komikku) : 5 pages nettoyées par Will le 05/12/2026, harmonisées en 1200 × 1728 (ratio 1,44).
  "3ebb5e1a634f8087bdd8f9c7a08d5484": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/anguilles-demoniaques/${i}.jpg`), fin: "grille" },
  // Gokushou T.1 (Shōnen Gahosha, VO) : pages envoyées par Will le 05/12/2026 (ouverture du ch. 2 en premier, puis p. 56, 57, 62, 79),
  // bandes blanches de capture rognées, cadrage de la p. 57 appliqué à toutes, 1200 × 1662.
  "3ebb5e1a634f800eb723e69bca9a4f71": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/gokushou/${i}.jpg`), fin: "grille" },
  // Yankee of the Dead T.1 (Akita Shoten, VO) : pages envoyées par Will le 05/12/2026, dans l'ordre du tome (p. 5, 6, 48, 132, 178), 1200 × 1853.
  "3ebb5e1a634f80f0a30ad3e50c8527c0": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/yankee-of-the-dead/${i}.jpg`), fin: "grille" },
  // Bremen T.1 (Shūeisha, VO) : doubles pages coupées en deux, pages choisies par Will le 05/12/2026 (2, 1, 9, 12, 6 de la planche), 1200 × 1860.
  "3ebb5e1a634f80a9b2bbfae7b230cd27": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/bremen/${i}.jpg`), fin: "grille" },
  // Back Street Girls T.1 (Kōdansha, VO) : doubles pages coupées en deux, pages choisies par Will le 05/12/2026 (1, 2, 4, 6, 8 de la planche), 1200 × 1860.
  "3ebb5e1a634f8048818ac7a2023ec30d": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/back-street-girls/${i}.jpg`), fin: "grille" },
};
// Par adresse de la série, quand l'identifiant Notion n'est pas sous la main.
export const DEPART_EX_SLUG = {
  // A-BOUT! T.1 (Akita Shoten, VO) : pages choisies par Will le 26/11/2026, recadrées à la même taille (p. 17, 50, 100, 134, 188).
  "a-bout": { pages: [1, 2, 3, 4, 5].map(i => `/img/extraits/a-bout/${i}.jpg`), fin: "grille" },
};
export async function extraitDe(env, id, slug) {
  const k = String(id || "").replace(/-/g, "");
  const x = env.STATS ? await env.STATS.get("fx:" + k, "json").catch(() => null) : null;
  return x || DEPART_EX[k] || DEPART_EX_SLUG[slug] || null;
}
