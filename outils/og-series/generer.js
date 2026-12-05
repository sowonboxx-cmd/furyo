// Cartes de partage des fiches séries (Will, 05/12/2026) : 1200 × 630, crème, deux couvertures en éventail,
// planches de l'extrait en fond. Rien d'écrit dans les 150 px du bas (X y pose le titre du lien).
// Usage : node outils/og-series/generer.js [slug…]   (sans argument : toutes les séries publiées)
// Sortie : img/og/f/serie-<slug>.jpg (servie par functions/series/[slug].js).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const RACINE = path.join(__dirname, "..", ".."), SITE = "https://furyogang.com";
const SORTIE = process.env.SORTIE || path.join(RACINE, "img/og/f");
const GENERIQUES = ["Drame", "Comédie", "Action", "Lycée", "Romance", "Tranche de vie", "Thriller", "Psychologique", "Historique", "Seinen", "Shonen"];
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const couv = u => !u ? "" : /^https?:\/\/(furyogang\.com|furyo\.pages\.dev)\//.test(u) ? u : SITE + "/api/couv?u=" + encodeURIComponent(u);
const typeFR = t => ({ Shonen: "Shōnen", Seinen: "Seinen", Shojo: "Shōjo" }[t] || t || "Manga");

function extraitPages(id, slug) {
  const src = fs.readFileSync(path.join(RACINE, "lib/extraits.js"), "utf8");
  const dossier = (src.match(new RegExp('"' + id + '"[^\\n]*?/img/extraits/([\\w-]+)/')) || src.match(new RegExp('"' + slug + '"[^\\n]*?/img/extraits/([\\w-]+)/')) || [])[1];
  if (!dossier) return [];
  const d = path.join(RACINE, "img/extraits", dossier);
  return fs.existsSync(d) ? fs.readdirSync(d).filter(f => /\.jpe?g$/i.test(f)).sort().map(f => SITE + "/img/extraits/" + dossier + "/" + f) : [];
}

function donnees(s, editions) {
  const fr = editions.find(e => e.pays === "France" && e.tomes && e.tomes.length);
  const jp = editions.filter(e => e.pays === "Japon" && e.tomes && e.tomes.length).sort((a, b) => b.tomes.length - a.tomes.length)[0];
  const ed = fr || jp || { tomes: [] };
  const covs = ed.tomes.map(t => t.cover).filter(Boolean);
  const g = (s.genres || []).find(x => GENERIQUES.indexOf(x) < 0) || (s.genres || [])[0] || "";
  const sc = String(s.scen || "").replace(/\s*\(.*?\)/g, "").trim(), de = String(s.dess || "").replace(/\s*\(.*?\)/g, "").trim();
  const aut = sc && de && sc !== de ? sc + " · " + de : sc || de;
  const nb = s.tomesJP || (jp ? jp.tomes.length : 0);
  const fini = /termin/i.test(s.stJP || "");
  let pages = extraitPages(s.id, s.slug);
  if (!pages.length) pages = (jp || ed).tomes.map(t => t.cover).filter(Boolean).slice(0, 9).map(couv);
  return { t: s.t, jp: s.jp && s.jp.toLowerCase() !== String(s.t).toLowerCase() ? s.jp : "", kick: [typeFR(s.type), g].filter(Boolean).join(" · "), aut,
    tomes: nb ? nb + (nb > 1 ? " tomes" : " tome") : "", etat: fini ? "Série terminée" : "En cours", c1: couv(covs[0]), c2: couv(covs[1] || ""), pages };
}

function html(d) {
  const mz = []; for (let i = 0; i < 9; i++) mz.push(d.pages.length ? d.pages[i % d.pages.length] : "");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:A;src:url(${SITE}/fonts/Antonio.ttf)}@font-face{font-family:I;src:url(${SITE}/fonts/Inter.ttf)}@font-face{font-family:J;src:url(${SITE}/fonts/NotoSansJP.ttf)}
*{box-sizing:border-box;margin:0}html,body{width:1200px;height:630px}
.c{width:1200px;height:630px;position:relative;overflow:hidden;font-family:I;background:#F2EFE9;color:#0c0c0e}
.mz{position:absolute;right:0;top:0;bottom:0;width:640px;display:grid;grid-template-columns:repeat(3,1fr);gap:5px;filter:grayscale(1);opacity:.5}
.mz img{width:100%;height:208px;object-fit:cover;display:block;background:#ddd}
.mz:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#F2EFE9,rgba(242,239,233,0) 45%)}
.logo{position:absolute;left:56px;top:40px;height:44px}
.in{position:absolute;left:56px;top:110px;width:640px}
.kick{display:inline-flex;align-items:center;height:50px;padding:0 20px 2px;border-radius:6px;background:#BC002D;color:#fff;font:700 30px/1 A;letter-spacing:.08em;text-transform:uppercase}
h1{font:700 128px/.95 A;text-transform:uppercase;margin-top:18px;white-space:nowrap}
.jp{font:700 36px J;color:rgba(12,12,14,.6);margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:560px}
.au{margin-top:18px;font:700 30px/1.3 I;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:600px}
.inf{margin-top:14px;font:700 34px/1.15 A;text-transform:uppercase;letter-spacing:.03em}.inf em{font-style:normal;color:#BC002D}
.cov{position:absolute;border:8px solid #fff;object-fit:cover;display:block;box-shadow:0 14px 40px rgba(0,0,0,.35);background:#ddd}
.c1{right:70px;top:40px;width:320px;height:448px;transform:rotate(4deg)}
.c2{right:270px;top:80px;width:270px;height:378px;transform:rotate(-6deg);filter:brightness(.92)}
</style></head><body><div class="c">
<div class="mz">${mz.map(u => u ? `<img src="${esc(u)}">` : "<i></i>").join("")}</div>
<img class="logo" src="${SITE}/img/social/logo-noir.png">
<div class="in"><span class="kick">${esc(d.kick)}</span><h1>${esc(d.t)}</h1>${d.jp ? `<div class="jp">${esc(d.jp)}</div>` : ""}
${d.aut ? `<div class="au">${esc(d.aut)}</div>` : ""}<div class="inf">${d.tomes ? `<em>${esc(d.tomes)}</em> · ` : ""}${esc(d.etat)}</div></div>
${d.c2 ? `<img class="cov c2" src="${esc(d.c2)}">` : ""}${d.c1 ? `<img class="cov c1" src="${esc(d.c1)}">` : ""}
</div></body></html>`;
}

(async () => {
  let slugs = process.argv.slice(2);
  // --manquantes : seulement les séries publiées qui n'ont pas encore leur carte (tâche GitHub quotidienne).
  const manq = slugs[0] === "--manquantes"; if (manq) slugs = [];
  if (!slugs.length) { const j = await (await fetch(SITE + "/api/series?v=6")).json(); slugs = (j.series || j.items || j).map(s => s.slug).filter(Boolean);
    if (manq) slugs = slugs.filter(sl => !fs.existsSync(path.join(SORTIE, "serie-" + sl + ".jpg"))); }
  if (!slugs.length) { console.log("rien à faire"); return; }
  fs.mkdirSync(SORTIE, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (let slug of slugs) {
    try {
      // Fiche pas encore publiée : données fournies dans un fichier JSON { serie, editions } (chemin à la place du slug).
      const j = /\.json$/.test(slug) ? JSON.parse(fs.readFileSync(slug, "utf8")) : await (await fetch(SITE + "/api/serie?s=" + encodeURIComponent(slug))).json();
      if (j.serie && !j.serie.slug) j.serie.slug = slug;
      slug = (j.serie && j.serie.slug) || slug;
      if (!j.serie) { console.log("absent", slug); continue; }
      await p.setContent(html(donnees(j.serie, j.editions || [])), { waitUntil: "networkidle", timeout: 60000 });
      // Titre trop long : la police rétrécit jusqu'à tenir avant les couvertures (mesuré une fois les polices chargées).
      await p.evaluate(async max => { await document.fonts.ready; const h = document.querySelector("h1"), lg = () => { const r = document.createRange(); r.selectNodeContents(h); return r.getBoundingClientRect().width; };
        let f = 128; while (f > 88 && lg() > max) { f -= 4; h.style.fontSize = f + "px"; }
        // Toujours trop long : le titre passe sur deux lignes, et rétrécit jusqu'à tenir (Will, 05/12/2026).
        if (lg() > max) { h.style.whiteSpace = "normal"; h.style.lineHeight = "1.06"; h.style.width = max + "px"; f = 92; h.style.fontSize = f + "px";
          while (f > 48 && (h.scrollWidth > max || h.getBoundingClientRect().height > f * .95 * 2 + 6)) { f -= 4; h.style.fontSize = f + "px"; } } }, 580);
      await p.screenshot({ path: path.join(SORTIE, "serie-" + slug + ".jpg"), type: "jpeg", quality: 88 });
      console.log("ok", slug);
    } catch (e) { console.log("erreur", slug, e.message); }
  }
  await b.close();
})();
