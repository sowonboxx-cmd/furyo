// Calendrier éditorial du QG (/hq/#calendrier), réservé aux admins (Will, 18-19/10/2026).
// Tout ce qu'il y a à publier (site + réseaux), en vue liste par semaine ou par mois, avec une pastille par type.
// Stocké dans le KV STATS, clé hq:calendrier : { sv, types:[{id,nom,couleur}], events:[...] }.
//   GET  /api/admin/calendrier                         → { ok, types, events }
//   POST { addType:{nom,couleur} }                     → crée une pastille
//   POST { ev:{id?,titre,type,date?,repeat?,jour?,lien?,note?,imp?,tirage?,visuels?,textes?} } → crée / modifie
//     jour : jour du mois (1-28) pour repeat "mois" ; lien : raccourci ouvert depuis l'événement (ex. /studio/mois/)
//   POST { id, fait }                                  → coche publié
//   POST { id, del:true }                              → supprime
// Un événement peut porter : imp (important), tirage (texte), visuels (liste d'URL), textes {ig,tw,tiktok}.
import { json, isAdmin } from "../../../lib/admin.js";
const CLE = "hq:calendrier";
const SEED_V = 21; // bump → rejoue la migration des rendez-vous de départ (garde les ajouts de Will)
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Textes prêts à publier pour le concours figurine (validés avec Will, 18/10).
const CONCOURS_TEXTES = {
  ig: "🎁 CONCOURS — GAGNE LA FIGURINE 🎁\n\nHanaki Guriko, Crows×Worst — Flash Back Generation. Neuve, scellée, importée du Japon. 38 cm. Édition limitée Regulus.\n\n✅ Membre sur furyogang.com (avant le 30/11)\n✅ Like + partage · ✅ Mentionne un pote\n🎲 Tirage le 30 novembre · 📦 envoi offert\n\nInscris-toi maintenant… ou pleure plus tard. 🥀",
  tw: "🎁 CONCOURS 🎁 Gagne la figurine Hanaki Guriko — Crows×Worst. 38 cm, neuve, scellée, édition limitée.\n✅ Membre sur furyogang.com (avant 30/11) · 🔁 RT + ❤️ · 🎲 Tirage le 30/11",
  tiktok: "🎁 CONCOURS FURYOGANG 🎁\nUne figurine Hanaki Guriko (Crows×Worst), 38 cm, neuve et scellée, à gagner.\nPour participer : abonne-toi, like, et va t'inscrire sur furyogang.com (gratuit) avant le 30/11.\nTirage le 30 novembre. 📦 envoi offert.\n#crows #worst #furyo #manga #figurine #concours",
};

// Pastilles et rendez-vous de départ (Will). Will les complète ensuite via Claude.
const DEPART = {
  sv: SEED_V,
  types: [
    { id: "qn-sem", nom: "News de la semaine", couleur: "#4C9BFF" },
    { id: "qn-mois", nom: "Sorties du mois", couleur: "#B38CFF" },
    { id: "prepub-sem", nom: "Prépublication de la semaine", couleur: "#E5483A" },
    { id: "sorties-sem", nom: "Sorties de la semaine", couleur: "#E8590C" },
    { id: "couv", nom: "Couvertures", couleur: "#BC002D" },
    { id: "fiche", nom: "Fiches du mois", couleur: "#F2B33D" },
    { id: "maj", nom: "Fiches mises à jour", couleur: "#7BC67E" },
    { id: "mangaka", nom: "Fiche mangaka", couleur: "#C77DD6" },
    { id: "membre", nom: "Membre à l'honneur", couleur: "#F08AC0" },
    { id: "article", nom: "Article", couleur: "#E0955F" },
    { id: "concours", nom: "Concours", couleur: "#E54839" },
    { id: "video", nom: "Vidéo", couleur: "#4DAB9A" },
    { id: "autre", nom: "Autre", couleur: "#98989D" },
  ],
  events: [
    { id: "ev-qn-sem", titre: "News de la semaine", type: "qn-sem", repeat: "lun", note: "Chaque lundi : le carrousel des news de la semaine d'avant (Instagram + X) et sa story. Tout est prêt dans l'aperçu : relire, corriger si besoin, programmer." },
    { id: "ev-prepub-sem", titre: "Prépublication de la semaine", type: "prepub-sem", repeat: "dim", heure: "10:00", note: "Chaque dimanche matin : le carrousel des chapitres de la semaine dans les magazines japonais (Instagram + X) et sa story. Tout est prêt dans l'aperçu : relire, programmer." },
    // Rattrapage exceptionnel (Will, 13/12/2026) : sorties de la semaine reprogrammées le dimanche avec les Hanma Baki oubliés, post X plein écran.
    { id: "ev-ratt-sorties-1213", titre: "Sorties de la semaine · rattrapage", type: "sorties-sem", date: "2026-12-13", heure: "12:00", note: "Exceptionnel : les sorties du 7 au 13 décembre reprogrammées avec les Hanma Baki oubliés (format X plein écran). Régler l'heure, ne cocher que X si Instagram a déjà eu le carrousel samedi." },
    { id: "ev-sorties-sem", titre: "Sorties de la semaine", type: "sorties-sem", repeat: "sam", note: "Chaque samedi : le carrousel des sorties manga de la semaine, Japon et France (Instagram + X) et sa story. Tout est prêt dans l'aperçu : relire, programmer." },
    { id: "ev-qn-mois", titre: "Sorties du mois", type: "qn-mois", repeat: "mois", jour: 10, heure: "12:00", note: "Le 10 de chaque mois : le carrousel des sorties manga du mois précédent, Japon et France (Instagram + X, 20 images au plus) et sa story. Tout est prêt dans l'aperçu : relire, programmer." },
    { id: "ev-cxw", titre: "Vidéo Crows×Worst", type: "video", date: "2026-10-20", imp: true, note: "Finir la version 25-30 s (téléphone, bordures) et la publier." },
    // Annonce de la Manga Database (Will, 26/11/2026) : post (Instagram + X) et 3 stories, programmés depuis l'événement.
    {
      id: "ev-annonce-mdb", titre: "Annonce · Manga Database", type: "autre", date: "2026-11-26", imp: true, prog: true,
      note: "Annonce des fiches : le post (Instagram + X) et les 3 stories. Programmer à 17 h.",
      visuels: ["/img/annonce/manga-database/post.jpg"],
      stories: ["/img/annonce/manga-database/story-1.jpg", "/img/annonce/manga-database/story-2.jpg", "/img/annonce/manga-database/story-3.jpg"],
      textes: { ig: "📢 NOUVEAU SUR FURYOGANG : LA MANGA DATABASE 📚\n\nVous pouviez déjà gérer votre collection sur le site. Place maintenant aux fiches 🗂️\n\nFuryoGang devient une vraie base de données des mangas furyō, yakuza et pègre. Des nouvelles fiches chaque semaine, à partir du 1er décembre :\n📖 le résumé\n📚 tous les tomes, au Japon et en France\n📅 les prochaines sorties\n👀 un extrait\n🎬 les adaptations\n\nPremière fiche mardi. Vous devinez laquelle ? 🐦‍⬛\n\n#FuryoGang #manga #furyo #yakuza #mangafr", tw: "La Manga Database · début mardi\n\n▪️ Base de données manga furyō, yakuza, pègre\n▪️ Résumé, tomes, sorties, extraits, adaptations\n▪️ Des nouvelles fiches chaque semaine", tiktok: "" },
    },
    // « Plus que 3 places dans les 100 premiers » (Will, 30/11/2026) : story Instagram + post X, à midi.
    {
      id: "ev-100-premiers", titre: "Plus que 3 places · 100 premiers", type: "autre", date: "2026-11-30", imp: true, prog: true, heure: "12:00", postOff: true,
      note: "Story Instagram + post X (pas de post Instagram). Programmer à midi.",
      visuels: ["/img/annonce/100-premiers/post.jpg"],
      stories: ["/img/annonce/100-premiers/story.jpg"],
      textes: { ig: "", tw: "Plus que 3 places pour faire partie des 100 premiers membres du gang.\n\nLes 100 premiers auront droit à un concours qui leur est réservé : mangas et figurines à gagner.\n\nUne fois les 100 atteints, c'est fermé pour toujours. Le cercle des premiers, c'est maintenant ou jamais.", tiktok: "" },
    },
    // Rokudenashi BLUES ─Onikazura─ (Will, 17/12/2026) : chapitre 1 dans le Grand Jump n° 6 du 17/02/2027 ; rien ne fuitera avant, tout se joue le jour J.
    {
      id: "ev-onikazura-ch1", titre: "Rokudenashi BLUES ─Onikazura─ · chapitre 1", type: "autre", date: "2027-02-17", imp: true,
      note: "Sortie du chapitre 1 de Rokudenashi BLUES ─Onikazura─ (ろくでなしBLUES ─鬼葛─) dans le Grand Jump n° 6, mercredi 17 février. Scénario Masanori Morita, dessin Yūki Yoshimoto (à la place de Boichi). Histoire : ce qui mène au combat entre Onizuka (roi de Shibuya) et Kasai (roi d'Ikebukuro), deux des Quatre Rois Célestes. Rien ne fuitera avant : tout se fait le jour même.\n\nÀ faire le 17 :\n1. Dès le matin, guetter les comptes X du Grand Jump (GrandJump) et de Masanori Morita (HITMANmorita), et la page du n° 6 sur le site du Grand Jump : couverture du magazine, page couleur, premières planches, éventuelle vidéo.\n2. Faire la news « Prépublication » (modèle Annonce ou prépub du jour) avec le visuel officiel du jour, et le post X, Instagram et story.\n3. Mettre à jour la fiche série : statut Japon « En cours », début de prépublication le 17/02/2027, magazine Grand Jump, premier visuel.\n4. Relayer le tweet de Morita s'il en poste un.\n5. Rappel France : Rokudenashi Blues et Rokudenashi Mini Blues sont chez Pika.\n\nNews d'annonce déjà publiée : celle du 15/12/2026 (Grand Jump + tweet de Morita).",
    },
    // ATOM n°39 (Will, 15/12/2026) : prévente Ulule le 16/12 à 18 h, story Instagram (+ X si Will le garde), une heure avant.
    {
      id: "ev-atom-39", titre: "ATOM n°39 · prévente Ulule", type: "autre", date: "2026-12-16", imp: true, prog: true, heure: "17:00", postOff: true,
      note: "Le magazine ATOM n°39 (spécial Leiji Matsumoto, 50 ans d'Albator) ouvre sa prévente sur Ulule mercredi 16 décembre à 18 h. Story Instagram à programmer avant 18 h ; ajouter le lien Ulule en sticker et mentionner le compte d'ATOM. Décocher X si on ne veut que la story.",
      visuels: ["/img/annonce/atom-39/story.jpg"],
      stories: ["/img/annonce/atom-39/story.jpg"],
      textes: { ig: "", tw: "ATOM n°39 arrive : spécial Leiji Matsumoto, 50 ans d'Albator et de Galaxy Express 999\n\n▪️ Avec Rintaro, Thomas Bangalter, Alex Alice, Jérôme Alquié\n▪️ Souple 13 €, cartonnée 22 €, collector 25 € (350 ex.)\n▪️ Prévente sur Ulule ce soir à 18 h", tiktok: "" },
    },
    {
      id: "ev-concours", titre: "Concours figurine", type: "concours", date: "2026-10-21", imp: true,
      note: "Publier le visuel du concours (fiche prête). Lot : figurine Hanaki Guriko, Crows×Worst, édition limitée.",
      tirage: "30 novembre", visuels: ["/hq/concours/poster.jpg", "/hq/concours/car1.jpg", "/hq/concours/car2.jpg"],
      textes: CONCOURS_TEXTES,
    },
  ],
};

const RJ = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim", "mois", "sem"];
function nettEv(e, old) {
  old = old || {};
  const rep = RJ.includes(e.repeat) ? e.repeat : null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : null;
  const textes = e.textes && typeof e.textes === "object"
    ? { ig: String(e.textes.ig || "").slice(0, 2000), tw: String(e.textes.tw || "").slice(0, 2000), tiktok: String(e.textes.tiktok || "").slice(0, 2000) }
    : (old.textes || null);
  const stories = Array.isArray(e.stories) ? e.stories.map(u => String(u || "").slice(0, 300)).filter(Boolean).slice(0, 8) : (old.stories || null);
  const visuels = Array.isArray(e.visuels) ? e.visuels.map(u => String(u || "").slice(0, 300)).filter(Boolean).slice(0, 8) : (old.visuels || null);
  // Jour du mois pour une récurrence mensuelle (1 à 28, défaut 1). Lien direct (studio, page…) ouvert depuis l'événement.
  const jourIn = Number.isInteger(e.jour) && e.jour >= 1 && e.jour <= 28 ? e.jour : null;
  const jour = jourIn != null ? jourIn : (old.jour || null);
  const lien = typeof e.lien === "string" ? (/^(\/|https?:\/\/)/.test(e.lien) ? e.lien.slice(0, 300) : (e.lien === "" ? null : (old.lien || null))) : (old.lien || null);
  return {
    id: old.id || uid(),
    titre: String(e.titre).slice(0, 160),
    type: e.type || old.type || "autre",
    date, repeat: date ? null : rep,
    jour: (!date && rep === "mois") ? jour : null,
    lien,
    note: String(e.note != null ? e.note : (old.note || "")).slice(0, 600),
    imp: "imp" in e ? !!e.imp : !!old.imp,
    tirage: String(e.tirage != null ? e.tirage : (old.tirage || "")).slice(0, 80),
    visuels, textes, stories, prog: "prog" in e ? !!e.prog : !!old.prog,
    heure: /^\d{2}:\d{2}$/.test(e.heure || "") ? e.heure : (old.heure || null), postOff: "postOff" in e ? !!e.postOff : !!old.postOff,
    fait: "fait" in e ? !!e.fait : !!old.fait,
    // Rendez-vous qui se répète : « publié » noté par date (Will, 29/11/2026), sinon une semaine cochée les cochait toutes.
    faits: Array.isArray(old.faits) ? old.faits.slice(-120) : [],
  };
}

// Migration NON DESTRUCTIVE (Will, 20/10/2026) : on garde TOUT ce que Will a réglé sur un rendez-vous
// existant (date, jour de répétition, jour du mois, « publié », notes…). On ajoute seulement les nouveaux
// rendez-vous manquants et les NOUVEAUX champs (lien, jour) encore absents. Un bump de SEED_V ne doit plus
// jamais remettre ses déplacements en place.
function migrer(d) {
  // « Fiches mises à jour — récap » retiré (Will, 26/11/2026 : plus besoin).
  d.events = d.events.filter(e => e.id !== "ev-maj");
  // Rendez-vous répétés : l'ancien « publié » global (une coche valait pour toutes les semaines) est remis à zéro (Will, 29/11/2026).
  for (const e of d.events) if (e.repeat && e.fait && !Array.isArray(e.faits)) { e.fait = false; e.faits = []; }
  const parId = new Map(d.events.map(e => [e.id, e]));
  for (const seed of DEPART.events) {
    const ex = parId.get(seed.id);
    if (!ex) { d.events.push(JSON.parse(JSON.stringify(seed))); continue; }
    if (ex.lien == null && seed.lien != null) ex.lien = seed.lien;
    if (ex.jour == null && seed.jour != null && ex.repeat === "mois") ex.jour = seed.jour;
  }
  // « Récap du mois » : titre et note alignés tant que Will ne les a pas personnalisés (ancienne note « vers le 15 »).
  const rm = parId.get("ev-qn-mois"), seedRm = DEPART.events.find(e => e.id === "ev-qn-mois");
  if (rm && seedRm && /vers le 15/.test(rm.note || "")) { rm.titre = seedRm.titre; rm.note = seedRm.note; }
  // « Quoi de neuf dans le gang » devient « Récap hebdo » (Will, 21/10/2026), sauf si Will l'a déjà renommé autrement.
  const rh = parId.get("ev-qn-sem"), seedRh = DEPART.events.find(e => e.id === "ev-qn-sem");
  if (rh && seedRh && /quoi de neuf/i.test(rh.titre || "")) { rh.titre = seedRh.titre; rh.note = seedRh.note; if (!rh.lien) rh.lien = seedRh.lien; }
  // Carrousels hebdo générés dans le calendrier (Will, 25/11/2026) : plus de studio, nouveau titre et nouvelle note.
  // Sorties du mois préparées dans le calendrier, comme les carrousels hebdo (Will, 10/12/2026 : plus de studio).
  { const ex = parId.get("ev-qn-mois"), sd = DEPART.events.find(e => e.id === "ev-qn-mois"); if (ex && sd && ex.lien) { ex.titre = sd.titre; ex.note = sd.note; ex.lien = null; if (!ex.heure) ex.heure = sd.heure; } }
  for (const id of ["ev-qn-sem", "ev-prepub-sem"]) { const ex = parId.get(id), sd = DEPART.events.find(e => e.id === id); if (ex && sd) { ex.titre = sd.titre; ex.note = sd.note; ex.lien = null; if (id === "ev-prepub-sem") ex.heure = "10:00"; } } // prépublication de la semaine à 10 h le dimanche (Will, 05/12/2026)
  // Types : ajoute les manquants + met à jour les noms (cosmétique, aucune donnée de Will).
  const typById = new Map(d.types.map(t => [t.id, t]));
  for (const t of DEPART.types) { const ex = typById.get(t.id); if (ex) ex.nom = t.nom; else d.types.push(JSON.parse(JSON.stringify(t))); }
  // Annonce Manga Database : textes corrigés (« Des nouvelles fiches chaque semaine », Will 26/11/2026) tant qu'elle n'est pas publiée.
  const an = parId.get("ev-annonce-mdb"), sAn = DEPART.events.find(e => e.id === "ev-annonce-mdb");
  if (an && sAn && !an.fait) { an.textes = sAn.textes; an.stories = sAn.stories; an.prog = true; }
  d.sv = SEED_V;
  return d;
}

async function lire(env) {
  let d = null; try { d = JSON.parse((await env.STATS.get(CLE)) || "null"); } catch (e) {}
  if (!d || !Array.isArray(d.types) || !Array.isArray(d.events)) {
    d = JSON.parse(JSON.stringify(DEPART));
    await env.STATS.put(CLE, JSON.stringify(d));
    return d;
  }
  if (d.sv !== SEED_V) { d = migrer(d); await env.STATS.put(CLE, JSON.stringify(d)); }
  return d;
}

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "réservé aux admins" }, 401);
  if (!env.STATS) return json({ error: "stockage indisponible" }, 503);
  const d = await lire(env);
  return json({ ok: true, types: d.types, events: d.events });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "réservé aux admins" }, 401);
  if (!env.STATS) return json({ error: "stockage indisponible" }, 503);
  const b = await request.json().catch(() => ({}));
  const d = await lire(env);
  if (b.addType && b.addType.nom) {
    d.types.push({ id: uid(), nom: String(b.addType.nom).slice(0, 40), couleur: /^#[0-9a-fA-F]{6}$/.test(b.addType.couleur) ? b.addType.couleur : "#98989D" });
  } else if (b.ev && b.ev.titre) {
    const e = b.ev, old = e.id ? d.events.find(x => x.id === e.id) : null;
    const o = nettEv(e, old);
    const i = d.events.findIndex(x => x.id === o.id);
    if (i >= 0) d.events[i] = o; else d.events.push(o);
  } else if (b.id && b.del) {
    d.events = d.events.filter(x => x.id !== b.id);
  } else if (b.id && "fait" in b) {
    const x = d.events.find(y => y.id === b.id);
    if (x && x.repeat && /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ""))) {
      const l = new Set(Array.isArray(x.faits) ? x.faits : []); if (b.fait) l.add(b.date); else l.delete(b.date); x.faits = [...l].sort().slice(-120);
    } else if (x) x.fait = !!b.fait;
  } else return json({ error: "requête vide" }, 400);
  await env.STATS.put(CLE, JSON.stringify(d));
  return json({ ok: true });
}
