// Catégories des news : les mêmes noms et les mêmes couleurs dans Notion (propriété « Catégorie » de la base Veille),
// sur le site, dans le back-office et sur X / Instagram / TikTok. Couleurs : celles de Notion (thème sombre).
export const CATEGORIES = [
  { k: "licence-fr", nom: "Nouvelle licence FR", c: "#529CCA" },
  { k: "licence-jp", nom: "Nouvelle série au Japon", c: "#FF7369" }, // libellé « Nouvelle série au Japon » partout (Will, 27/10/2026) ; « Nouvelle série JP » reste le nom dans Notion
  { k: "couv-fr", nom: "Couverture française", c: "#9A6DD7" },
  { k: "couv-jp", nom: "Couverture japonaise", c: "#4DAB9A" },
  { k: "sortie-fr", nom: "Sortie française", c: "#E255A1" },
  { k: "sortie-jp", nom: "Sortie japonaise", c: "#FFA344" },
  { k: "fin", nom: "Fin de série", c: "#BA856F" },
  { k: "pause", nom: "Pause", c: "#9B9A97" },
  { k: "anime", nom: "Anime", c: "#FFDC49" },
  { k: "adaptation", nom: "Adaptation", c: "#9B9A97" },
  { k: "bande-annonce", nom: "Bande Annonce", c: "#9A6DD7" },
  { k: "tirage", nom: "Tomes en circulation", c: "#529CCA" },
  { k: "extrait", nom: "Extrait", c: "#E5483A" }, // premier chapitre / extrait en ligne (Will, 24/10/2026)
  { k: "hommage", nom: "Hommage", c: "#E5E5EA" }, // décès d'un mangaka (Will, 27/10/2026)
  { k: "dedicace", nom: "Dédicace", c: "#F2B33D" }, // séance de dédicace / événement (Will, 27/10/2026)
  { k: "remake", nom: "Remake", c: "#F2B33E" }, // remake / reprise d'une série : pastille noire, contour et texte jaunes (Will, 27/10/2026) — #F2B33E sert de repère au CSS
  { k: "annonce", nom: "Annonce", c: "#D9480F" }, // annonce d'une série à venir (Will, 24/11/2026)
  { k: "arc", nom: "Nouvel arc", c: "#4DAB9A" }, // début d'un nouvel arc en prépublication (Will, 24/11/2026)
  { k: "interview", nom: "Interview", c: "#BC002D" }, // interviews FuryoGang de mangakas : catégorie à part entière (Will, 15/12/2026)
  { k: "news", nom: "News", c: "#E5483B" }, // gris illisible → pastille noire, contour et texte rouges (Will, 27/10/2026) — #E5483B sert de repère au CSS
];
export const PAR_NOM = Object.fromEntries(CATEGORIES.map(c => [c.nom, c]));
// « Annonce » redevient une catégorie à part (Will, 24/11/2026) : annonce d'une future série, avant la news « Nouvelle série » du jour J.
PAR_NOM["Nouvelle série JP"] = CATEGORIES[1]; PAR_NOM["Nouvelle licence (France)"] = CATEGORIES[0]; PAR_NOM["Nouvelle série (Japon)"] = CATEGORIES[1]; // anciens noms (renommées le 05/10/2026)
export const PAR_CLE = Object.fromEntries(CATEGORIES.map(c => [c.k, c]));
// « Catégorie » est un choix multiple dans Notion (« News, Tomes en circulation ») : toutes les catégories connues, dans l'ordre.
export const categoriesDe = cat => String(cat || "").split(/\s*,\s*/).map(n => PAR_NOM[n]).filter(Boolean).filter((c, i, a) => a.indexOf(c) === i);

// Pays d'une proposition : mention explicite, sinon le site de la source officielle.
export function pays(prop, src) {
  if (/\(France\)|\bFR\b|VF/.test(prop)) return "fr";
  if (/\(Japon\)|\bJP\b/.test(prop)) return "jp";
  let h = ""; try { h = new URL(src).hostname; } catch (e) {}
  if (/\.jp$|bookwalker|prtimes/.test(h)) return "jp";
  if (/\.fr$|kana|akata|pika|meian|ki-oon|kioon|delcourt|panini|mangetsu|kazemanga|glenat|kurokawa/.test(h)) return "fr";
  return "jp";
}

// Catégorie d'une ligne de veille : la propriété « Catégorie » si elle est remplie, sinon une proposition déduite
// du type et du titre (null = proposition interne, une simple mise à jour de fiche qui n'est pas une news).
export function categorie({ cat, type, champ = "", prop = "", vp = "", src = "" }) {
  const choisies = categoriesDe(cat);
  if (choisies.length) return choisies[0];
  const p = pays(prop, src), all = `${champ} ${prop}`;
  const k = (() => {
    if (/nouvelle série|新連載/i.test(all) && type === "News") return "licence-jp";
    if (/licence/i.test(all)) return /japon|\bJP\b/i.test(all) ? "licence-jp" : "licence-fr";
    if (/couverture/i.test(prop)) return "couv-" + p;
    if (/termin|final|完結/i.test(`${prop} ${type === "Mise à jour fiche" ? vp : ""}`)) return "fin";
    if (/\bpause\b|hiatus|休載/i.test(prop)) return "pause";
    if (/anime|アニメ/i.test(prop)) return "anime";
    if (/film|drama|oav|adaptation/i.test(prop)) return "adaptation";
    if (type === "Nouvelle édition / tome") return /couverture/i.test(all) ? "couv-" + p : "sortie-" + p;
    if (type === "News") return "news";
    return null;
  })();
  return k ? PAR_CLE[k] : null;
}
