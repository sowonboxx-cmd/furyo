// Back-office « Validation » : tout ce que Will doit relire dans la base Veille (statut « À valider »).
// GET /api/admin/veille            → { items: [...], counts: { cat: n } }
// GET /api/admin/veille?count=1    → { n } (pastille verte de l'en-tête du site)
// POST /api/admin/veille {id, statut, texte?, categorie?} → change le statut (voir STATUTS) et, si fournis, le texte de la news
// (« Résumé site ») et sa catégorie.
import { text, date, num, rel, list, queryAll, slugSerie } from "../../../lib/notion.js";
import { handle } from "../../../lib/mentions.js";
import { json, isAdmin } from "../../../lib/admin.js";
const CLE_PPS = "https://furyogang.com/cache/admin/prepubstory-v5"; // cache de /api/admin/prepubstory (même clé)
import { CATEGORIES, categorie, categoriesDe, pays } from "../../../lib/categories.js";
import { proposerCouvertures } from "../../../lib/couvprops.js";
import { publierNewsIG } from "../../../lib/meta.js";

const AUTEURS = { dataSource: "22b1c097-0ff0-496c-9540-26953780c522", database: "bbefc8a1431247788b2445de4265d36b" };
const PREPUB = { dataSource: "e4e66558-3cf0-41f1-afc2-5147566cbf3e", database: "f0b7c0f91f4d442597cbbb169b7abbda" };
const SERIES = { dataSource: "3ebb5e1a-634f-8051-9faf-000be2dabb16", database: "3ebb5e1a634f80f998e3c0fe5b75b6ea" };
const EDITIONS = { dataSource: "ab76d47e-6580-4eab-abb5-87012c3b81a9", database: "c87f41f89f8142e5b45bb21f66416f6f" };
const TOMES = { dataSource: "bb621014-699d-4209-b488-18f5e53dd3df", database: "8bebb5bd70554da9b2801c132181a521" };
const EDITEURS = { dataSource: "16e967fc-8e7b-4b7c-ab98-6a25cbdcd75a", database: "c9dc1efdf33d4ad09711d20d55860d52" };
const VEILLE = { dataSource: "d748cac9-fdb0-4d44-87e8-cef34669f0b2", database: "50ef27c3205646baa1be24f4a6fc25d3" };
// Statuts de la base Veille (renommés le 04/10/2026, Will) :
//   « Publié sur le site » : la news est en ligne ; « À appliquer à la fiche » : changement de fiche approuvé, Claude l'applique
//   puis passe la ligne en « Appliqué » ; « Vu » : gardé mais pas publié ; « Rejeté » : écarté.
const STATUTS = ["Publié sur le site", "À appliquer à la fiche", "Vu", "Rejeté", "À valider"];
const rt = s => ({ rich_text: s ? [{ type: "text", text: { content: String(s).slice(0, 1900) } }] : [] });
const nid = id => id.replace(/-/g, "");

// Catégories : celles de Notion (lib/categories.js), plus les lignes internes (mise à jour de fiche, nouvelle série
// à créer) et les prépublications.
const INTERNES = { fiche: ["Mise à jour de fiche", "#98989D"], serie: ["Nouvelle série à créer", "#C49BF0"], prepub: ["Prépublication", "#E58AD1"] };
const CATS = Object.fromEntries([...CATEGORIES.map(c => [c.k, c.nom]), ...Object.entries(INTERNES).map(([k, v]) => [k, v[0]])]);
const COLS = Object.fromEntries([...CATEGORIES.map(c => [c.k, c.c]), ...Object.entries(INTERNES).map(([k, v]) => [k, v[1]])]);

// Titre court sur une ligne : sans les préfixes « News : », « Couverture dévoilée : »…
// (le nom de la catégorie est déjà en tête des légendes : on ne le répète pas dans le titre).
const court = prop => String(prop || "").replace(/^\s*(news|annonce|anime|licence fr|nouvelle licence[^:]*|nouvelle série[^:]*|fin de série|pause|adaptation|sortie (?:française|japonaise)|couverture (?:française|japonaise))\s*:\s*/i, "").replace(/^couverture dévoilée\s*:\s*/i, "").trim();

async function lister(env) {
  return queryAll(env.NOTION_TOKEN, { ...VEILLE, body: {
    // « Vu » : news gardées de côté (pas publiées), qu'on peut encore publier plus tard depuis le back-office.
    // « Publié sur le site » : les news déjà en ligne restent modifiables (texte, image, vidéo, catégorie).
    filter: { or: [{ property: "Statut", select: { equals: "À valider" } }, { property: "Statut", select: { equals: "Vu" } }, { property: "Statut", select: { equals: "Publié sur le site" } }] },
    sorts: [{ property: "Date de la news", direction: "descending" }],
  } });
}
// Prépublications (sorties en magazine) pas encore validées ni écartées.
async function listerPrepub(env) {
  return queryAll(env.NOTION_TOKEN, { ...PREPUB, body: {
    filter: { and: [{ property: "Validé", checkbox: { equals: false } }, { property: "Écarté", checkbox: { equals: false } }] },
    sorts: [{ property: "Date de sortie", direction: "descending" }],
  } }).catch(() => []);
}

async function construire(request, env) {
  const [all, pRows0] = await Promise.all([lister(env), listerPrepub(env)]);
  // Prépublications « de routine » (Will, 22/11/2026) : un chapitre paru ou une absence, sans rien de spécial
  // (ni couverture, ni couleur, ni annonce, ni pause annoncée : « Mise en avant » vide). Elles sont validées
  // automatiquement et partent en brèves sur les fiches séries et dans les récaps ; Will ne voit dans « News et
  // veille » et dans le calendrier que les numéros où il se passe quelque chose (et les lignes « À vérifier »).
  const today = new Date().toISOString().slice(0, 10);
  const routine = r => { const p = r.properties || {}, st = text(p["Statut"]), d = date(p["Date de sortie"]);
    // « À paraître » sans rien de spécial aussi, sans attendre la sortie (Will, 23/11/2026).
    return !list(p["Mise en avant"]).length && (st === "Paru" || st === "Pause" || st === "À paraître"); };
  const auto = pRows0.filter(routine);
  if (auto.length) {
    const H = { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
    for (let i = 0; i < auto.length; i += 3) await Promise.allSettled(auto.slice(i, i + 3).map(r =>
      fetch(`https://api.notion.com/v1/pages/${r.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ properties: { "Validé": { checkbox: true } } }) })));
    await caches.default.delete(new Request(new URL("/api/prepub", request.url).toString())).catch(() => {});
    await caches.default.delete(new Request(CLE_PPS)).catch(() => {});
  }
  const pRows = pRows0.filter(r => !routine(r));
  // Propositions « Couverture dévoilée » désactivées (Will, 19/10/2026) : on ne met plus les couvertures seules dans
  // « News et veille ». Les couvertures sont gérées le jour de la sortie, via « Sorties du jour » (visuel + infos).
  // (Mettre COUV_PROPOSALS à true pour réactiver.)
  const COUV_PROPOSALS = false;
  const MARQ = new Request("https://furyogang.com/__cache/couvprops-v1");
  if (COUV_PROPOSALS && !(await caches.default.match(MARQ))) {
    await caches.default.put(MARQ, new Response("1", { headers: { "Cache-Control": "max-age=300" } }));
    try { all.push(...(await proposerCouvertures(env, all))); } catch (e) {}
  }
  const vu = r => text(r.properties["Statut"]) === "Vu", pub = r => text(r.properties["Statut"]) === "Publié sur le site";
  // Gardées de côté (« Vu, pas sur le site ») : les news et aussi les propositions internes marquées « Vu, rien à faire »,
  // pour pouvoir les reprendre plus tard (Will, 06/10/2026).
  const rows = all
    .filter((r, n, a) => !pub(r) || a.filter(pub).indexOf(r) < 40);
  // Séries liées : une seule requête sur la base Séries (pas une lecture par série : Cloudflare limite
  // le nombre de requêtes par appel, et au-delà les comptes des auteurs / éditeurs sautaient en silence).
  const ids = new Set([...rows, ...pRows].flatMap(r => rel(r.properties["Série"])));
  const series = {};
  if (ids.size) for (const r of await queryAll(env.NOTION_TOKEN, { ...SERIES }).catch(() => [])) {
    const id = nid(r.id); if (!ids.has(id)) continue;
    const p = r.properties || {};
    series[id] = {
      id, t: text(p["Titre FR"]) || text(p["SERIES"]), slug: slugSerie(p), jp: text(p["Titre Original"]), genres: list(p["Genre"]),
      resume: text(p["Résumé"]), resumeImg: text(p["Résumé image"]), resumeSortie: text(p["Résumé sortie"]),
      stJP: text(p["Statut Japon"]), stFR: text(p["Statut France"]), tomesJP: num(p["Tomes JP"]), tomesFR: num(p["Tomes FR"]),
      editeurs: rel(p["Éditeurs (fiches)"]), auteurs: rel(p["Auteurs"]), scen: text(p["Scénariste"]), dess: text(p["Dessinateur"]),
      // Comptes X notés directement sur la fiche (souvent remplis alors que la relation Auteurs est vide).
      twX: [text(p["Twitter Author"]), text(p["Twitter Artist"]), text(p["Twitter Serie"])].map(handle).filter(Boolean),
      essai: text(p["Lecture essai (試し読み)"]),
    };
  }
  const items = rows.map(r => {
    const p = r.properties || {};
    const type = text(p["Type"]), champ = text(p["Champ concerné"]), prop = text(p["Proposition"]);
    const vp = text(p["Valeur proposée"]), src = text(p["Source officielle"]);
    // News : une catégorie choisie dans Notion, ou une proposition de type « News ». Le reste est interne (fiche à mettre à jour).
    const catN = text(p["Catégorie"]), c = categorie({ cat: catN, type, champ, prop, vp, src });
    const news = !!catN || type === "News";
    const cat = c ? c.k : type === "Nouvelle série" ? "serie" : "fiche";
    const s = series[rel(p["Série"])[0]] || null;
    return {
      id: nid(r.id), notion: r.url, cat, label: CATS[cat], type, champ, titre: court(prop), prop,
      date: date(p["Date de la news"]), cree: (r.created_time || "").slice(0, 10), creeT: r.created_time || "",
      publie: (p["Publiée le"] && p["Publiée le"].date && p["Publiée le"].date.start) || "", // date de publication sur le site (Will, 22/10/2026)
      actuel: text(p["Valeur actuelle"]), propose: vp, texte: text(p["Résumé site"]), video: text(p["Vidéo"]),
      src, relais: text(p["Source relais"]), niveau: text(p["Niveau source"]),
      image: (vp.match(/https?:\/\/\S+?(?:\.(?:jpe?g|png|webp)|\/cover|snsbooks\/\d+)(?=[\s,)]|$)/i) || [])[0] || "",
      // Studio de la news (Will, 26/10/2026) : légendes modifiées à la main (vide = automatique) et jour/heure prévus.
      legX: text(p["Légende X"]), legIG: text(p["Légende Instagram"]), legTT: text(p["Légende TikTok"]),
      breve: !!(p["Brève"] && p["Brève"].checkbox),
      // Instagram automatique (Will, 23/11/2026) : case cochée = post + story à la mise en ligne.
      ig: !!(p["Instagram"] && p["Instagram"].checkbox), igStory: !!(p["Instagram story"] && p["Instagram story"].checkbox), igPoste: date(p["Instagram posté"]), igLien: (p["Instagram lien"] && p["Instagram lien"].url) || "", igErr: text(p["Instagram erreur"]),
      // Calendrier éditorial (Will, 27/10/2026) : « À traiter » tant que la case est vide, « À publier » (vert) une fois relue.
      prete: !!(p["Prête à publier"] && p["Prête à publier"].checkbox),
      planif: (p["Planifiée le"] && p["Planifiée le"].date && p["Planifiée le"].date.start) || "",
      // Carte (image de la news + partage du lien, Will 26/10/2026) : { couv, planches, cta, editeur, quand, pays }.
      carte: (() => { const t = (text(p["Carte"]) || "null").replace(/\\([{}\[\]])/g, "$1"); try { return JSON.parse(t); } catch (e) { try { return JSON.parse(t.replace(/'/g, '"')); } catch (e2) { return null; } } })(), // guillemets simples tolérés (saisie à la main dans Notion)
      serie: s, news, vu: vu(r), enLigne: pub(r), imageChoisie: text(p["Image"]), accroche: text(p["Accroche"]), cadrage: p["Cadrage"] && p["Cadrage"].number != null ? p["Cadrage"].number : null,
      cat2: (categoriesDe(catN)[1] || {}).k || "", // 2e catégorie (Notion en accepte plusieurs ; le back-office en gère deux)
    };
  });
  // Couvertures et sorties : la couverture et la date viennent de la base Tomes (comme le calendrier).
  // Titre court : « Série T.03 ». Deux requêtes en tout : les éditions des séries concernées, puis leurs tomes.
  const tomeItems = items.filter(i => /^(couv|sortie)-/.test(i.cat) && i.serie);
  for (const i of tomeItems) { const m = i.prop.match(/\bT\.?\s?0*(\d+)\b|\btome\s+0*(\d+)/i); i._n = m ? Number(m[1] || m[2]) : null; }
  const sIds = [...new Set(tomeItems.map(i => i.serie.id))];
  const eRows = sIds.length ? await queryAll(env.NOTION_TOKEN, { ...EDITIONS, body: { filter: { or: sIds.slice(0, 100).map(id => ({ property: "Série", relation: { contains: id } })) } } }).catch(() => []) : [];
  const eds = eRows.map(e => ({ id: nid(e.id), serie: rel(e.properties["Série"])[0], pays: text(e.properties["Pays"]), pub: text(e.properties["Éditeur"]), tomes: [] }));
  const edById = Object.fromEntries(eds.map(e => [e.id, e]));
  const besoins = [];
  for (const i of tomeItems) if (i._n != null) for (const e of eds) if (e.serie === i.serie.id) besoins.push({ e: e.id, n: i._n });
  const tRows = besoins.length ? await queryAll(env.NOTION_TOKEN, { ...TOMES, body: { filter: { or: besoins.slice(0, 100).map(b => ({ and: [{ property: "Édition", relation: { contains: b.e } }, { property: "N°", number: b.n === 1 ? { less_than_or_equal_to: 1 } : { equals: b.n } }] })) } } }).catch(() => []) : [];
  for (const t of tRows) { const q = t.properties || {}, e = edById[rel(q["Édition"])[0]]; if (e) e.tomes.push({ n: num(q["N°"]) || 1, date: date(q["Date de sortie"]), prec: text(q["Précision date"]) || "Jour", cover: text(q["Couverture"]) }); }
  // « Tomes en circulation » (1re ou 2e catégorie) : on attache TOUTES les couvertures des tomes de la série,
  // pour générer le visuel dans la fenêtre Validation (le dernier tome en avant). Marche même pour une fiche non publique.
  const circItems = items.filter(i => i.serie && ["tirage", "extrait"].some(k => i.cat === k || i.cat2 === k)); // + extraits : la couverture du tome 1
  if (circItems.length) {
    const cIds = [...new Set(circItems.map(i => i.serie.id))];
    const cEr = await queryAll(env.NOTION_TOKEN, { ...EDITIONS, body: { filter: { or: cIds.slice(0, 100).map(id => ({ property: "Série", relation: { contains: id } })) } } }).catch(() => []);
    const cEd = cEr.map(e => ({ id: nid(e.id), serie: rel(e.properties["Série"])[0], tomes: [] }));
    const cEdById = Object.fromEntries(cEd.map(e => [e.id, e]));
    const cTr = cEd.length ? await queryAll(env.NOTION_TOKEN, { ...TOMES, body: { filter: { or: cEd.slice(0, 50).map(e => ({ property: "Édition", relation: { contains: e.id } })) } } }).catch(() => []) : [];
    for (const t of cTr) { const q = t.properties || {}, e = cEdById[rel(q["Édition"])[0]]; const c = text(q["Couverture"]); if (e && c) e.tomes.push({ n: num(q["N°"]) || 1, cover: c }); }
    for (const i of circItems) {
      let best = [];
      for (const e of cEd.filter(e => e.serie === i.serie.id)) { const ts = e.tomes.slice().sort((a, b) => a.n - b.n); if (ts.length > best.length) best = ts; }
      i.tomes = best;
    }
  }
  // Comptes des éditeurs (pour la ligne « X @… » et le 📣 d'Instagram / TikTok).
  // Comptes chargés dès qu'une ligne est reliée à une série : toutes les news (et prépublications) citent auteurs et éditeur (Will, 05/10/2026).
  const avecSerie = items.some(i => i.serie) || pRows.some(r => rel(r.properties["Série"]).length);
  const [edRows, auRows] = avecSerie ? await Promise.all([
    queryAll(env.NOTION_TOKEN, { ...EDITEURS }).catch(() => []),
    queryAll(env.NOTION_TOKEN, { ...AUTEURS }).catch(() => []),
  ]) : [[], []];
  const auteurs = {};
  for (const a of auRows) { const q = a.properties || {};
    auteurs[nid(a.id)] = { x: handle(text(q["X (Twitter)"])), ig: handle(text(q["Instagram"])), tt: handle(text(q["TikTok"])), site: text(q["Site officiel"]) }; }
  const editeurs = {};
  for (const e of edRows) { const q = e.properties || {};
    editeurs[nid(e.id)] = { nom: text(q["Nom"]), type: text(q["Type"]), x: handle(text(q["X (Twitter)"])), ig: handle(text(q["Instagram"])), tt: handle(text(q["TikTok"])) }; }
  const norm = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const i of tomeItems) {
    const n = i._n; delete i._n;
    const pays = /-fr$/.test(i.cat) ? "France" : "Japon";
    if (n != null) i.titre = `${i.serie.t} T.${String(n).padStart(2, "0")}`;
    let t = null, pub = "";
    for (const e of eds.filter(e => e.serie === i.serie.id && e.pays === pays)) { const x = e.tomes.find(y => y.n === n && y.cover) || e.tomes.find(y => y.n === n); if (x && (!t || (!t.cover && x.cover))) { t = x; pub = e.pub; } }
    if (t) { if (t.cover) i.image = t.cover; i.sortie = t.date || ""; i.prec = t.prec; }
    // Premier ou dernier tome : seules infos ajoutées au post de sortie.
    const total = pays === "France" ? i.serie.tomesFR : i.serie.tomesJP, statut = pays === "France" ? i.serie.stFR : i.serie.stJP;
    const fin = /final|dernier|完結|termin/i.test(`${i.prop} ${i.champ} ${i.propose} ${i.texte}`) || (/termin/i.test(statut || "") && n && total && n === total);
    i.tome = { n, pays, pub: (pub || "").replace(/\s*\(.*$/, ""), flag: n === 1 ? "premier" : fin ? "dernier" : "" };
    // Éditeur du pays concerné (France → éditeur français, Japon → éditeur japonais).
    const cand = i.serie.editeurs.map(k => editeurs[k]).filter(Boolean).filter(e => pays === "France" ? /FR/.test(e.type) : /JP/.test(e.type));
    const ed = cand.find(e => norm(e.nom) && norm(pub).includes(norm(e.nom))) || cand.find(e => norm(e.nom) && norm(e.nom).includes(norm(pub).slice(0, 5))) || cand[0];
    // Comptes cités en fin de post : les auteurs d'abord, puis l'éditeur français s'il existe (jamais l'éditeur japonais).
    const frs = i.serie.editeurs.map(k => editeurs[k]).filter(e => e && /FR/.test(e.type));
    const fr = (pays === "France" && ed && /FR/.test(ed.type)) ? ed : frs[0];
    const aut = i.serie.auteurs.map(k => auteurs[nid(k)]).filter(Boolean);
    const uniq = l => [...new Set(l.filter(Boolean))];
    // Magazine (ou plateforme web) de prépublication : cité sur X entre les auteurs et l'éditeur français (Will, 16/10/2026).
    const mags = i.serie.editeurs.map(k => editeurs[k]).filter(e => e && /Magazine|Plateforme/.test(e.type) && e.x);
    i.comptes = {
      x: uniq([...aut.map(c => c.x), ...(i.serie.twX || [])]), xFR: fr && fr.x ? [fr.x] : [], xJP: i.serie.editeurs.map(k => editeurs[k]).filter(e => e && /JP/.test(e.type) && e.x).slice(0, 1).map(e => e.x), xMag: mags.slice(0, 1).map(e => e.x),
      ig: uniq([...aut.map(c => c.ig), fr && fr.ig]), tt: uniq([...aut.map(c => c.tt), fr && fr.tt]),
    };
  }
  // Prépublications : une carte par entrée de magazine (numéro, chapitre, mise en avant).
  for (const r of pRows) {
    const p = r.properties || {};
    items.push({
      id: nid(r.id), notion: r.url, cat: "prepub", label: CATS.prepub, base: "prepub", type: "Prépublication",
      titre: text(p["Entrée"]), prop: text(p["Entrée"]), date: date(p["Date de sortie"]), cree: (r.created_time || "").slice(0, 10), creeT: r.created_time || "",
      texte: text(p["Annonce du magazine"]), tweet: text(p["Tweet"]), src: text(p["Lien du numéro"]), relais: text(p["Page de la série"]),
      image: (p["Visuel story"] && p["Visuel story"].url) || text(p["Couverture du numéro"]), serie: series[rel(p["Série"])[0]] || null, news: false,
      prepub: { mag: text(p["Magazine"]), num: text(p["Numéro"]), statut: text(p["Statut"]), ch: num(p["Chapitre"]), hl: list(p["Mise en avant"]), jp: text(p["Titre au sommaire"]), lire: text(p["Lecture en ligne"]) },
    });
  }
  // News sans tome (fin de série, anime, cap d'exemplaires…) et prépublications : mêmes comptes que les sorties,
  // les auteurs d'abord, puis l'éditeur français s'il existe (sinon l'éditeur japonais, s'il a un compte).
  for (const i of items) {
    if (i.comptes || !i.serie) continue;
    const uniq = l => [...new Set(l.filter(Boolean))];
    const eds2 = i.serie.editeurs.map(k => editeurs[k]).filter(Boolean);
    const fr = eds2.find(e => /FR/.test(e.type)), jp = eds2.find(e => /JP/.test(e.type) && (e.x || e.ig));
    const ed = fr || jp;
    const aut = i.serie.auteurs.map(k => auteurs[nid(k)]).filter(Boolean);
    const mag = eds2.find(e => /Magazine|Plateforme/.test(e.type) && e.x);
    const jpX = eds2.find(e => /JP/.test(e.type) && e.x);
    i.comptes = { x: uniq([...aut.map(c => c.x), ...(i.serie.twX || [])]), xFR: ed && ed.x ? [ed.x] : [], xJP: jpX && jpX !== ed ? [jpX.x] : [], xMag: mag ? [mag.x] : [], ig: uniq([...aut.map(c => c.ig), ed && ed.ig]), tt: uniq([...aut.map(c => c.tt), ed && ed.tt]) };
  }
  // Liens directs pour vérifier (Will, 16/10/2026) : lecture en ligne, lecture d'essai, site du magazine / de la plateforme.
  for (const i of items) {
    const L = [], vu = new Set([i.src, i.relais].filter(Boolean));
    const add = (n, u) => { if (u && /^https?:\/\//.test(u) && !vu.has(u)) { vu.add(u); L.push({ n, u }); } };
    if (i.prepub) add("Lecture en ligne", i.prepub.lire);
    if (i.serie) {
      add("Lecture d'essai", i.serie.essai);
      for (const e of i.serie.editeurs.map(k => editeurs[k]).filter(e => e && /Magazine|Plateforme/.test(e.type))) add(e.nom, e.site);
    }
    i.liens = L;
  }
  // Ordre chronologique de repérage (date où la veille a trouvé l'info), jamais la date de sortie (Will, 04/10/2026).
  items.sort((a, b) => String(b.creeT || b.cree).localeCompare(String(a.creeT || a.cree)));
  const counts = {};
  items.forEach(i => { counts[i.cat] = (counts[i.cat] || 0) + 1; });
  return { items, counts, cats: CATS, cols: COLS };
}

async function traiter(request, env) {
  if (!(await isAdmin(request, env))) return json({ error: "connexion requise" }, 401);
  await etape("admin ok");
  let b = {}; try { b = await request.json(); } catch (e) {}
  await etape("json ok");
  if (!/^[0-9a-f]{32}$/.test(b.id || "")) return json({ error: "élément inconnu" }, 400);
  // Prépublication : « Validé » coche la case Validé, « Vu » ou « Rejeté » coche Écarté.
  if (b.base === "prepub") {
    if (!["Validé", "Vu", "Rejeté"].includes(b.statut)) return json({ error: "statut inconnu" }, 400);
    const pp = b.statut === "Validé" ? { "Validé": { checkbox: true } } : { "Écarté": { checkbox: true } };
    if (typeof b.texte === "string") pp["Annonce du magazine"] = rt(b.texte.trim());
    const r = await fetch(`https://api.notion.com/v1/pages/${b.id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
      body: JSON.stringify({ properties: pp }),
    });
    if (!r.ok) return json({ error: "Notion a refusé : " + (await r.text()).slice(0, 300) }, 400);
    await caches.default.delete(new Request(new URL("/api/prepub", request.url).toString()));
    await caches.default.delete(new Request(CLE_PPS)).catch(() => {}); // liste des stories de prépublication du calendrier
    // « Mettre à jour + créer une news » (Will, 05/10/2026) : une ligne News « À valider » dans la Veille, reprise du chapitre.
    if (b.news && b.statut === "Validé") {
      const pg = await (await fetch(`https://api.notion.com/v1/pages/${b.id}`, { headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28" } })).json();
      const q = pg.properties || {}, src = text(q["Lien du numéro"]) || text(q["Page de la série"]) || text(q["Lecture en ligne"]), img = (q["Visuel story"] && q["Visuel story"].url) || text(q["Couverture du numéro"]), d = date(q["Date de sortie"]);
      const serie = rel(q["Série"]), texte = typeof b.texte === "string" ? b.texte.trim() : text(q["Annonce du magazine"]);
      const props = {
        "Proposition": { title: [{ type: "text", text: { content: text(q["Entrée"]).slice(0, 1900) || "Prépublication" } }] },
        "Type": { select: { name: "News" } }, "Catégorie": { multi_select: [{ name: "News" }] }, "Statut": { select: { name: "À valider" } },
        "Résumé site": rt(texte), ...(serie.length ? { "Série": { relation: serie.slice(0, 1).map(id => ({ id })) } } : {}),
        ...(d ? { "Date de la news": { date: { start: d } } } : {}), ...(src ? { "Source officielle": { url: src }, "Niveau source": { select: { name: "1 · Officielle avec lien" } } } : {}),
        ...(/^https:\/\//.test(img) ? { "Image": { url: img } } : {}),
      };
      const c = await fetch("https://api.notion.com/v1/pages", { method: "POST", headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" }, body: JSON.stringify({ parent: { database_id: VEILLE.database }, properties: props }) });
      if (!c.ok) return json({ error: "Magazines mis à jour, mais la news n'a pas pu être créée : " + (await c.text()).slice(0, 200) }, 400);
    }
    return json({ ok: true });
  }
  const props = {};
  if (b.statut) {
    if (!STATUTS.includes(b.statut)) return json({ error: "statut inconnu" }, 400);
    props["Statut"] = { select: { name: b.statut } };
    // Date de publication (Will, 22/10/2026) : la news prend sa place dans le fil le jour où elle est publiée,
    // pas le jour où la veille l'a repérée. Gardée si elle existe déjà (une news republiée ne remonte pas).
    if (b.statut === "Publié sur le site") {
      await etape("lecture page");
      const cur = await (await fetch(`https://api.notion.com/v1/pages/${b.id}`, { headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28" } })).json().catch(() => ({}));
      if (!cur.properties?.["Publiée le"]?.date?.start) props["Publiée le"] = { date: { start: new Date().toISOString() } };
    }
  }
  if (typeof b.texte === "string") props["Résumé site"] = rt(b.texte.trim());
  for (const [k, nom] of [["legX", "Légende X"], ["legIG", "Légende Instagram"], ["legTT", "Légende TikTok"], ["accroche", "Accroche"]])
    if (typeof b[k] === "string") props[nom] = rt(b[k].trim().slice(0, 2000));
  if (typeof b.breve === "boolean") props["Brève"] = { checkbox: b.breve };
  if (typeof b.prete === "boolean") props["Prête à publier"] = { checkbox: b.prete };
  if (typeof b.ig === "boolean") props["Instagram"] = { checkbox: b.ig };
  if (typeof b.igStory === "boolean") props["Instagram story"] = { checkbox: b.igStory };
  if (b.carte !== undefined) {
    const c = b.carte && typeof b.carte === "object" ? b.carte : null, u = x => /^(https:\/\/|\/)\S+$/.test(String(x || "")) ? String(x).slice(0, 500) : "";
    const o = c ? { couv: u(c.couv), planches: (Array.isArray(c.planches) ? c.planches : []).map(u).filter(Boolean).slice(0, 12), cta: String(c.cta || "").slice(0, 60), editeur: String(c.editeur || "").slice(0, 40), quand: String(c.quand || "").slice(0, 60), lire: /^https:\/\/\S+$/.test(String(c.lire || "")) ? String(c.lire).slice(0, 600) : "", pays: c.pays === "Japon" ? "Japon" : "France" } : null;
    // Bannière dessinée (Will, 27/10/2026) : version téléphone, visuels Instagram / TikTok, titre de la news.
    for (const k of ["desktop", "fond"]) if (o && u(c[k])) o[k] = u(c[k]);
    // Tomes en circulation (Will, 27/10/2026) : chiffre en jaune après le titre, image téléphone 16:9 et visuels réseaux.
    if (o && String(c.chiffre || "").trim()) o.chiffre = String(c.chiffre).trim().slice(0, 30);
    if (o && u(c.og)) o.og = u(c.og);
    if (o && Array.isArray(c.tomes)) o.tomes = c.tomes.map(u).filter(Boolean).slice(0, 6);
    if (o && !c.banniere) for (const k of ["mobile", "ig", "tt"]) if (u(c[k])) o[k] = u(c[k]);
    // Images Instagram préparées par le studio (JPEG hébergés chez nous) : post (1 à 20) et story.
    if (o && c.igPub) o.igPub = (Array.isArray(c.igPub) ? c.igPub : [c.igPub]).map(u).filter(Boolean).slice(0, 20);
    if (o && u(c.igStory)) o.igStory = u(c.igStory);
    if (o && c.fondPos) o.fondPos = String(c.fondPos).slice(0, 20);
    if (o && c.collection) o.collection = String(c.collection).slice(0, 40);
    if (o && c.auteurs) o.auteurs = String(c.auteurs).slice(0, 120);
    if (o && String(c.ogTitre || "").trim()) o.ogTitre = String(c.ogTitre).trim().slice(0, 140);
    if (o && String(c.ogDesc || "").trim()) o.ogDesc = String(c.ogDesc).trim().slice(0, 300);
    if (o && c.banniere) Object.assign(o, { banniere: true, mobile: u(c.mobile), ig: u(c.ig), tt: u(c.tt), titre: String(c.titre || "").slice(0, 160), jp: String(c.jp || "").slice(0, 80) });
    props["Carte"] = rt(o ? JSON.stringify(o) : "");
  }
  if (b.planif !== undefined) {
    const v = String(b.planif || "");
    if (v && !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)?)?$/.test(v)) return json({ error: "date de planification invalide" }, 400);
    props["Planifiée le"] = { date: v ? { start: v, time_zone: /T/.test(v) && !/[+-]\d{2}:\d{2}$|Z$/.test(v) ? "Europe/Paris" : undefined } : null };
  }
  if (typeof b.image === "string") {
    const v = b.image.trim();
    if (v && !/^https:\/\//.test(v)) return json({ error: "L'image doit être une adresse https." }, 400);
    props["Image"] = { url: v || null };
  }
  // Cadrage de l'image en 16:9 sur ordinateur (0 = haut, 100 = bas).
  if (b.cadrage !== undefined) props["Cadrage"] = { number: b.cadrage === null || b.cadrage === "" ? null : Math.max(0, Math.min(100, Math.round(Number(b.cadrage)))) };
  if (typeof b.video === "string") {
    const v = b.video.trim();
    // YouTube, ou une vidéo MP4 hébergée sur le site (PV envoyé par Will, 23/11/2026).
    if (v && !/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(v) && !/^(https:\/\/furyogang\.com)?\/img\/\S+\.mp4$/i.test(v)) return json({ error: "La vidéo doit être un lien YouTube ou une vidéo MP4 du site." }, 400);
    props["Vidéo"] = { url: v || null };
  }
  // Catégorie : choix multiple dans Notion (la première est la principale). Accepte un nom ou une liste de noms.
  if (b.categorie) {
    const noms = [...new Set((Array.isArray(b.categorie) ? b.categorie : [b.categorie]).filter(Boolean))];
    if (!noms.length || noms.some(n => !CATEGORIES.some(c => c.nom === n))) return json({ error: "catégorie inconnue" }, 400);
    props["Catégorie"] = { multi_select: noms.map(name => ({ name })) };
  }
  if (!Object.keys(props).length) return json({ error: "rien à changer" }, 400);
  await etape("PATCH Notion : " + Object.keys(props).join(","));
  const r = await fetch(`https://api.notion.com/v1/pages/${b.id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
    body: JSON.stringify({ properties: props }),
  });
  await etape("Notion a répondu " + r.status);
  if (!r.ok) return json({ error: "Notion a refusé : " + (await r.text()).slice(0, 300) }, 400);
  // News publiée = fiche à jour en même temps (Will, 06/10/2026) : les « Mise à jour fiche » en attente pour la même série sont appliquées.
  // « À appliquer à la fiche » (écran Mises à jour de fiche) applique aussi tout de suite, sans attendre une news (Will, 19/10/2026).
  let fiche = [];
  if (b.statut === "Publié sur le site" || b.statut === "À appliquer à la fiche") fiche = await appliquerFiche(env, b.id).catch(() => []);
  // Une news validée apparaît tout de suite sur le site.
  const c = caches.default;
  await Promise.all(["/api/news?v=9", "/api/news?v=20", "/api/news?v=21", "/api/crows", "/api/series?v=6", "/api/series?v=6&admin=1", "/api/calendrier", ...(/^[a-z0-9-]+$/.test(b.slug || "") ? ["/api/serie?s=" + b.slug] : [])].map(k => c.delete(new Request(new URL(k, request.url).toString()))));
  // Instagram : part tout de suite si la news est en ligne et la case cochée (rien sinon ; les planifiées partent à l'heure).
  let ig = null;
  if (b.statut === "Publié sur le site" || ((b.ig === true || b.igStory === true) && !b.planif)) { // une news planifiée ne tente rien maintenant : elle part à l'heure (Will, 21/12/2026)
    await etape("Instagram"); ig = await publierNewsIG(env, b.id).catch(e => ({ ok: false, err: String(e && e.message || e) })); }
  return json({ ok: true, fiche, ig });
}

// Applique à la fiche série les propositions « Mise à jour fiche » encore en attente (À valider / À appliquer à la fiche)
// reliées à la même série que la news publiée, puis les passe en « Appliqué ». Renvoie la liste de ce qui a été fait.
// Champs gérés : toute propriété de la fiche de type select, nombre, texte ou case à cocher (ex. Statut Japon « Terminé (8 tomes) »
// → Statut Japon = Terminé et, si un nombre de tomes est donné, Tomes JP = 8). Les autres restent à appliquer à la main.
async function appliquerFiche(env, newsId) {
  const H = { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
  const news = await (await fetch(`https://api.notion.com/v1/pages/${newsId}`, { headers: H })).json();
  const sid = rel(news.properties && news.properties["Série"])[0];
  if (!sid) return [];
  const rows = await queryAll(env.NOTION_TOKEN, { ...VEILLE, body: { filter: { and: [
    { property: "Série", relation: { contains: sid } },
    { property: "Type", select: { equals: "Mise à jour fiche" } },
    { or: [{ property: "Statut", select: { equals: "À valider" } }, { property: "Statut", select: { equals: "À appliquer à la fiche" } }] },
  ] } } });
  const serie = await (await fetch(`https://api.notion.com/v1/pages/${sid}`, { headers: H })).json();
  const sp = serie.properties || {}, done = [];
  for (const row of rows) {
    const q = row.properties, champ = text(q["Champ concerné"]).trim(), val = text(q["Valeur proposée"]).trim();
    const prop = sp[champ]; if (!prop || !val) continue;
    const props = {}, simple = val.replace(/\s*\(.*\)\s*$/, "").trim(), n = (val.match(/(\d+)\s*tomes?/i) || [])[1];
    if (prop.type === "select") props[champ] = { select: { name: simple } };
    else if (prop.type === "status") props[champ] = { status: { name: simple } };
    else if (prop.type === "number") { const x = parseFloat(val.replace(",", ".")); if (isNaN(x)) continue; props[champ] = { number: x }; }
    else if (prop.type === "rich_text") props[champ] = rt(val);
    else if (prop.type === "checkbox") props[champ] = { checkbox: !/^(non|no|false|0)$/i.test(simple) };
    else continue;
    // « Terminé (8 tomes) » sur un statut : on met aussi le nombre de tomes du même pays.
    if (n && /^Statut (Japon|France)$/.test(champ)) { const t = champ === "Statut Japon" ? "Tomes JP" : "Tomes FR"; if (sp[t] && sp[t].type === "number") props[t] = { number: +n }; }
    const u = await fetch(`https://api.notion.com/v1/pages/${sid}`, { method: "PATCH", headers: H, body: JSON.stringify({ properties: props }) });
    if (!u.ok) continue;
    await fetch(`https://api.notion.com/v1/pages/${row.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ properties: { "Statut": { select: { name: "Appliqué" } } } }) });
    done.push(champ + " → " + val);
  }
  // Filet de sécurité : une news « Fin de série » publiée sans proposition de fiche met quand même la série en « Terminé ».
  const np = news.properties || {}, cats = (np["Catégorie"] && np["Catégorie"].multi_select || []).map(x => x.name);
  if (cats.includes("Fin de série") && !done.some(d => /^Statut /.test(d))) {
    const champ = pays(text(np["Proposition"]), text(np["Source officielle"])) === "fr" ? "Statut France" : "Statut Japon", prop = sp[champ];
    const cur = prop && (prop.select || prop.status || {}).name;
    if (prop && (prop.type === "select" || prop.type === "status") && !/termin/i.test(cur || "")) {
      const u = await fetch(`https://api.notion.com/v1/pages/${sid}`, { method: "PATCH", headers: H, body: JSON.stringify({ properties: { [champ]: { [prop.type]: { name: "Terminé" } } } }) });
      if (u.ok) done.push(champ + " → Terminé");
    }
  }
  return done;
}

// Rapidité (Will, 07/10/2026) : construire la liste demande une dizaine de lectures Notion (5 à 10 s).
// On garde la dernière liste prête dans le cache Cloudflare et on la sert tout de suite ; si elle a plus de 20 s,
// elle est reconstruite en arrière-plan pour le chargement suivant. Chaque action (valider, rejeter…) la reconstruit aussi.
// Le cache n'est lu qu'après la vérification admin : la liste n'est jamais servie à quelqu'un d'autre.
const CLE = "https://furyogang.com/__cache/admin-veille-v1";
// Diagnostic temporaire (502 sur « Brève », 27/10/2026) : chaque étape de l'enregistrement est notée dans KV (sans contenu), lisible sur /api/diag-veille.
let TRACE = null;
async function etape(nom) {
  if (!TRACE) return; const n = ++TRACE.n;
  try { await TRACE.env.STATS.put(`dbg:v:${TRACE.id}:${String(n).padStart(2, "0")}`, JSON.stringify({ t: Date.now() - TRACE.t0, e: String(nom).slice(0, 300) }), { expirationTtl: 172800 }); } catch (e) {}
}
async function reconstruire(request, env) {
  const data = await construire(request, env);
  // Badge « Actualités et veille » : on ne compte que les vraies actus (pas couvertures, pas sorties, pas mises à jour de fiche — écrans à part, Will 19/10/2026).
  const n = (data.items || []).filter(i => !i.vu && !i.enLigne && i.cat !== "fiche" && !/^(couv|sortie)/.test(i.cat || "")).length;
  const body = JSON.stringify({ ...data, n, construit: Date.now() });
  await caches.default.put(new Request(CLE), new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=86400" } }));
  return JSON.parse(body);
}
export async function onRequestGet({ request, env, waitUntil }) {
  if (!(await isAdmin(request, env))) return json({ error: "connexion requise" }, 401);
  // Une seule news, lue directement dans Notion (studio, Will 30/11/2026) : image et visuels à jour même si la liste en cache est ancienne.
  const une = (new URL(request.url).searchParams.get("id") || "").replace(/[^0-9a-f]/g, "");
  if (une.length === 32) {
    const r = await fetch(`https://api.notion.com/v1/pages/${une}`, { headers: { Authorization: `Bearer ${env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28" } });
    if (!r.ok) return json({ error: "news introuvable" }, 404);
    const p = (await r.json()).properties || {};
    const t = (text(p["Carte"]) || "null").replace(/\\([{}\[\]])/g, "$1");
    let carte = null; try { carte = JSON.parse(t); } catch (e) { try { carte = JSON.parse(t.replace(/'/g, '"')); } catch (e2) {} }
    return json({ id: une, carte, imageChoisie: text(p["Image"]) });
  }
  const count = new URL(request.url).searchParams.has("count"), frais = new URL(request.url).searchParams.has("refresh");
  let data = null;
  if (!frais) { const hit = await caches.default.match(new Request(CLE)); if (hit) data = await hit.json().catch(() => null); }
  if (data) { if (Date.now() - (data.construit || 0) > 20e3) waitUntil(reconstruire(request, env).catch(() => {})); }
  else data = await reconstruire(request, env);
  return count ? json({ n: data.n }) : json(data);
}
export async function onRequestPost({ request, env, waitUntil }) {
  TRACE = { env, id: new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14) + Math.random().toString(36).slice(2, 5), n: 0, t0: Date.now() };
  await etape("début");
  const b = await request.clone().json().catch(() => ({}));
  await etape("corps lu : " + Object.keys(b).join(","));
  // Toujours une réponse JSON lisible, même si quelque chose plante (sinon le studio n'affiche que « Erreur réseau »).
  let r;
  try { r = await traiter(request, env); }
  catch (e) { await etape("plantage : " + String((e && e.message) || e)); return json({ error: "Le serveur a planté : " + String((e && e.message) || e).slice(0, 200) }, 500); }
  await etape("réponse " + r.status);
  if (r.ok) {
    // Corrige tout de suite la liste en cache (même règle que l'écran), puis la reconstruit en arrière-plan.
    try {
      const hit = await caches.default.match(new Request(CLE));
      if (hit) {
        const d = await hit.json();
        if (b.statut === "Vu" && b.base !== "prepub") d.items.forEach(i => { if (i.id === b.id) { i.vu = true; if (typeof b.texte === "string") i.texte = b.texte; } });
        else if (b.statut) d.items = d.items.filter(i => i.id !== b.id);
        d.n = d.items.filter(i => !i.vu && !i.enLigne).length; d.construit = 0;
        await caches.default.put(new Request(CLE), new Response(JSON.stringify(d), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=86400" } }));
      }
    } catch (e) {}
    waitUntil(reconstruire(request, env).catch(() => {}));
  }
  return r;
}
