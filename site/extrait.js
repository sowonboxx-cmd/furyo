// Carrousel « Extrait » d'une fiche série (Will, 25/11/2026, maquettes /modeles/extrait/maquettes.html, mise en page F validée).
// Après l'image de la fiche : les pages choisies (« EXTRAIT » en jaune, logo au centre, compteur, barre de progression,
// crédits dans le bandeau noir du bas, sans trait jaune), puis une image de fin qui renvoie vers la fiche :
//   fin « grille »   : tome 1 en grand et les tomes suivants (défaut) ; fin « eventail » : tomes en éventail.
//   Seulement le nom de la série au-dessus, pas d'éditeur ni d'année (le post reste, Will 26/11/2026).
// FG_EXTRAIT.slides(d, prog) → Promise<[dataURL JPEG 1080 × 1440]> (1080 × 1920 si d.story : stories à la suite)
// d = { titre, jp, credit, pages:[url], tomes:[url], fin:"grille"|"eventail", slug, story }
// Nécessite /site/fiche-card.js (polices) ; charge html-to-image si besoin.
(function () {
  var CSS = [
    '.fx{position:relative;overflow:hidden;width:1080px;height:1440px;background:#000;color:#fff;font-family:"FGInter",sans-serif;text-align:left;line-height:normal;letter-spacing:normal}',
    '.fx *{box-sizing:border-box}',
    '.fx .fx-top{position:absolute;left:0;right:0;top:0;height:110px;background:#000;display:flex;align-items:center;justify-content:center;z-index:5}',
    '.fx .fx-top img{width:200px;display:block}',
    // Sans transform (rendu iPhone : lettres rognées, Will 05/12/2026) : centrage vertical par top + line-height.
    '.fx .fx-g,.fx .fx-d{position:absolute;top:0;height:110px;line-height:110px;padding:0 4px;font-family:"FGAntonio";font-weight:700;font-size:34px;text-transform:uppercase;letter-spacing:.12em;white-space:nowrap}',
    '.fx .fx-g{left:56px;color:#F2C14E}.fx .fx-d{right:56px;color:#fff}.fx .fx-d span{color:rgba(255,255,255,.45)}',
    '.fx .fx-bas{position:absolute;left:0;right:0;bottom:0;height:90px;background:#000;display:flex;align-items:center;justify-content:center;z-index:5;font:600 24px "FGInter";color:rgba(255,255,255,.75);letter-spacing:.01em;padding:0 40px;white-space:nowrap}',
    '.fx .fx-bas b{color:#fff;font-weight:700;margin-right:10px}',
    '.fx .fx-prog{position:absolute;left:56px;right:56px;top:126px;display:flex;gap:10px;z-index:5}.fx .fx-prog i{flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.22)}.fx .fx-prog i.on{background:#F2C14E}',
    '.fx .fx-pg{position:absolute;left:125px;top:150px;height:1180px;width:830px;object-fit:contain;display:block}',
    '.fx .fx-mz{position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;transform:rotate(-4deg) scale(1.15);opacity:.22}',
    '.fx .fx-mz img{width:100%;height:480px;object-fit:cover;filter:grayscale(1) contrast(1.1)}',
    '.fx .fx-vl{position:absolute;inset:0;background:radial-gradient(ellipse 70% 55% at 50% 45%,rgba(0,0,0,.2),rgba(0,0,0,.85) 80%)}',
    '.fx .fx-tt{position:absolute;left:0;right:0;top:170px;text-align:center;z-index:3}',
    '.fx .fx-tt small{display:block;font:700 30px/1 "FGAntonio";text-transform:uppercase;letter-spacing:.3em;color:#F2C14E}',
    '.fx .fx-tt h2{margin:0;font:700 120px/.95 "FGAntonio";text-transform:uppercase;color:#fff}',
    '.fx .fx-fan{position:absolute;left:0;right:0;top:470px;height:560px;z-index:3}',
    '.fx .fx-fan img{position:absolute;border:8px solid #F2EFE9;object-fit:cover}',
    '.fx .fx-url{position:absolute;left:0;right:0;bottom:150px;text-align:center;z-index:4}',
    '.fx .fx-url small{display:block;font:600 30px "FGInter";color:rgba(255,255,255,.7)}',
    '.fx .fx-url b{display:block;white-space:nowrap;margin-top:14px;font:700 64px/1 "FGAntonio";text-transform:uppercase;letter-spacing:.04em;color:#fff}.fx .fx-url b em{font-style:normal;color:#F2C14E}',
    '.fx .fx-grille{position:absolute;left:150px;right:150px;top:430px;display:grid;grid-template-columns:repeat(4,1fr);gap:22px;z-index:3}',
    '.fx .fx-grille img{width:100%;aspect-ratio:7/10;object-fit:cover;border:6px solid #F2EFE9;display:block}',
    '.fx .fx-grille img.un{grid-column:span 2;grid-row:span 2;height:100%}',
    // Image de fin : bandes reprises de la fiche (/site/fiche-card.js).
    '.fx-fin .fx-fb{position:absolute;left:0;right:0;bottom:0;height:178px;background:#000;border-top:8px solid #F2C14E;text-align:center;padding-top:30px;z-index:5}',
    '.fx-fin .fx-fb img{display:none;width:420px;margin:0 auto 26px}',
    '.fx-fin .fx-fb small{display:block;font:600 26px "FGInter";color:rgba(255,255,255,.6)}',
    '.fx-fin .fx-fb b{display:block;white-space:nowrap;margin-top:10px;font:700 44px/1 "FGAntonio";text-transform:uppercase;letter-spacing:.06em;color:#fff}.fx-fin .fx-fb b em{font-style:normal;color:#F2C14E}',
    '.fx-fin .fx-tt{top:190px}.fx-fin .fx-jp{display:block;margin-top:14px;font:700 46px/1.3 "FGNotoJP","FGInter",sans-serif;color:#F2C14E}',
    '.fx-fin .fx-grille{top:470px;left:140px;right:140px}.fx-fin .fx-fan{top:500px}',
    '.fx.fx-fin.st .fx-top{top:0;height:150px}.fx-fin.st .fx-fb{height:380px;padding-top:56px}.fx-fin.st .fx-fb img{display:block}',
    '.fx.fx-fin.st .fx-tt{top:320px}.fx.fx-fin.st .fx-grille{top:605px;left:60px;right:60px}.fx.fx-fin.st .fx-fan{top:700px}',
    // Format story 9:16 (Will, 26/11/2026) : mêmes images, rien sous les barres d'Instagram (haut et bas).
    '.fx.st{height:1920px}',
    // Page à la largeur de la barre de progression (Will, 26/11/2026), crédits un peu sous la page.
    '.fx.st .fx-top{top:128px}.fx.st .fx-prog{top:250px}',
    // Image de fin en story : 9 tomes s'il y en a au moins 9 (tome 1 en grand, 4 à droite, 4 dessous).
    '.fx.st .fx-pg{top:280px;height:1525px;width:968px;object-position:center top}',
    '.fx.fx-fin .fx-grille.fx-deux{grid-template-columns:repeat(2,1fr);gap:30px;left:120px;right:120px}',
    '.fx.fx-fin.st .fx-grille.fx-deux{left:80px;right:80px}',
    '.fx.fx-fin.st.n2 .fx-tt{top:400px}.fx.fx-fin.st.n2 .fx-grille{top:690px}',
    '.fx.fx-fin.st.n9 .fx-tt{top:225px}.fx.fx-fin.st.n9 .fx-grille{top:510px;left:95px;right:95px}',
    '.fx.st .fx-bas{height:100px;align-items:flex-start;padding-top:0;background:transparent}',
    '.fx.st .fx-mz{grid-template-rows:repeat(4,1fr)}',
    '.fx.st .fx-tt{top:400px}.fx.st .fx-fan{top:760px}.fx.st .fx-grille{top:700px}',
    '.fx.st .fx-url{bottom:330px!important}',
    // Story : marge de sécurité sur les côtés (Will, 01/12/2026) : sur les iPhone récents, Instagram zoome la story et coupe
    // ~100 px à gauche et à droite (« EXTRAIT », compteur et crédits rognés). Tout le contenu reste entre 130 et 950 px.
    '.fx.st .fx-g{left:70px}.fx.st .fx-d{right:70px}.fx.st .fx-prog{left:70px;right:70px}',
    '.fx.st .fx-pg{width:940px;left:70px}', // page plus grande (Will, 05/12/2026 : trop petite à 820 px)
    '.fx.st .fx-bas{padding:0 140px}', // crédits dans la zone sûre 140–940 px (Will, 17/12/2026 : « Backstreet Girls » rogné à gauche)
    // Bas de la story : Instagram y pose le champ « Envoyer un message » (~220 px) ; l'adresse de l'image de fin remonte au-dessus (Will, 05/12/2026).
    '.fx.fx-fin.st .fx-fb{height:600px}',
    '.fx.fx-fin .fx-grille.fx-seul{display:flex;justify-content:center;left:0;right:0}.fx.fx-fin .fx-grille.fx-seul img{width:440px}.fx.fx-fin.st .fx-grille.fx-seul{left:0;right:0}.fx.fx-fin.st .fx-grille.fx-seul img{width:480px}',
    '.fx.fx-fin.st .fx-grille{left:130px;right:130px}.fx.fx-fin.st.n9 .fx-grille{left:130px;right:130px}.fx.fx-fin.st .fx-grille.fx-deux{left:140px;right:140px}'
    // Format X plein écran 1080 × 2092 (Will, 13/12/2026) : pages en grand, crédits sous la page sur le noir, fin remontée, 8 tomes + « +N ».
    ,'.fx.x{height:2092px}','.fx.st.x .fx-bas{padding:0 40px}',
    '.fx.x .fx-pg{top:285px;left:40px;width:1000px;height:1540px}',
    '.fx.x .fx-bas{top:1845px;bottom:auto;height:auto;padding:0 40px}',
    '.fx.fx-fin.x .fx-tt{top:200px}.fx.fx-fin.x.n9 .fx-tt{top:170px}.fx.fx-fin.x .fx-grille,.fx.fx-fin.x.n9 .fx-grille{top:450px;left:90px;right:90px}.fx.fx-fin.x .fx-fb{height:560px}',
    '.fx-plus{position:relative}.fx-plus img{width:100%;aspect-ratio:7/10;object-fit:cover;border:6px solid #F2EFE9;display:block;filter:grayscale(1) brightness(.3)}.fx-plus b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 80px/1 "FGAntonio";color:#fff}'
  ].join("\n");
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var LOGO = '<img src="/img/social/logo-blanc.png" alt="">';
  function top(g, d) { return '<div class="fx-top">' + (g || "") + LOGO + (d || "") + "</div>"; }
  function bas(d) { return '<div class="fx-bas"><b>' + esc(d.titre) + "</b>" + esc(d.credit || "") + "</div>"; }
  var cl = function (d) { return d.story ? "fx st" + (d.x ? " x" : "") : "fx"; };
  function page(d, i) {
    var n = d.pages.length, pr = "";
    for (var k = 0; k < n; k++) pr += '<i class="' + (k <= i ? "on" : "") + '"></i>';
    return '<div class="' + cl(d) + '">' + top('<span class="fx-g">Extrait</span>', '<span class="fx-d">' + (i + 1) + "<span> / " + n + "</span></span>") +
      '<div class="fx-prog">' + pr + '</div><img class="fx-pg" src="' + esc(d.pages[i]) + '" alt="">' + bas(d) + "</div>";
  }
  function fan(l) {
    // 1 à 3 tomes : réglages à part (Will, 06/12/2026 : avec 2 tomes ils se cachaient, avec 3 les côtés étaient minuscules).
    var img = function (u, x, y, w, rot, z, sombre) { return '<img src="' + esc(u) + '" style="left:' + Math.round(x - w / 2) + "px;top:" + y + "px;width:" + w + "px;height:" + Math.round(w * 1.42) + "px;z-index:" + z + ";transform:rotate(" + rot + "deg)" + (sombre ? ";filter:brightness(.85)" : "") + '">'; };
    if (l.length === 1) return img(l[0], 540, 0, 380, 0, 10);
    if (l.length === 2) return img(l[0], 540 - 205, 10, 360, -4, 10) + img(l[1], 540 + 205, 10, 360, 4, 9);
    if (l.length === 3) return img(l[0], 540, 0, 370, 0, 10) + img(l[1], 540 - 290, 50, 310, -6, 8, 1) + img(l[2], 540 + 290, 50, 310, 6, 8, 1);
    var n = l.length, pos = [], o = { gros: 340, petit: 230, pas: 230, ecart: 40, haut: 80 };
    for (var i = 0; i < n; i++) pos.push(i - (n - 1) / 2);
    var ordre = pos.slice().sort(function (a, b) { return Math.abs(a) - Math.abs(b) || a - b; });
    return l.map(function (u, k) {
      var dd = ordre[k], ad = Math.abs(dd), c = ad < .6, w = c ? o.gros : o.petit, h = Math.round(w * 1.42);
      return '<img src="' + esc(u) + '" style="left:' + Math.round(540 - w / 2 + dd * o.pas + (ad >= 1 ? Math.sign(dd) * o.ecart : 0)) + "px;top:" + (c ? 0 : o.haut) + "px;width:" + w + "px;height:" + h + "px;z-index:" + Math.round(10 - ad * 2) + ";transform:rotate(" + dd * 4 + "deg)" + (c ? "" : ";filter:brightness(.8)") + '">';
    }).join("");
  }
  // Image de fin (Will, 26/11/2026) : mêmes bandes que l'image de la fiche (haut noir, bas noir à trait jaune avec
  // « La fiche complète » et l'adresse ; logo dans le bas en story, en haut en post), pas de crédits ;
  // au milieu le titre, le titre japonais en jaune dessous, et les tomes.
  function fin(d) {
    var mz = ""; for (var j = 0; j < (d.story ? 15 : 12); j++) mz += '<img src="' + esc(d.pages[j % d.pages.length]) + '" alt="">';
    var nb = d.nbTomes || (d.story && d.tomes.length >= 9 && d.fin !== "eventail" ? 9 : 5), t = d.tomes.slice(0, nb), corps;
    if (d.fin === "eventail") corps = '<div class="fx-fan">' + fan(t) + "</div>";
    // 2 tomes seulement : côte à côte, même taille, en grand (Will, 26/11/2026).
    // 1 seul tome : centré, en grand (Will, 05/12/2026 : Gokushou était collé à gauche).
    else if (t.length === 1) corps = '<div class="fx-grille fx-seul"><img src="' + esc(t[0]) + '" alt=""></div>';
    else if (t.length === 2) corps = '<div class="fx-grille fx-deux">' + t.map(function (u) { return '<img src="' + esc(u) + '" alt="">'; }).join("") + "</div>";
    else if (d.x && d.tomes.length > 9 && nb === 9) corps = '<div class="fx-grille">' + d.tomes.slice(0, 8).map(function (u, i) { return '<img' + (i ? "" : ' class="un"') + ' src="' + esc(u) + '" alt="">'; }).join("") + '<div class="fx-plus"><img src="' + esc(d.tomes[d.tomes.length - 1]) + '" alt=""><b>+' + ((d.nbTomesTot || d.tomes.length) - 8) + "</b></div></div>";
    else corps = '<div class="fx-grille">' + t.map(function (u, i) { return '<img' + (i ? "" : ' class="un"') + ' src="' + esc(u) + '" alt="">'; }).join("") + "</div>";
    var jp = d.jp && String(d.jp).toLowerCase() !== String(d.titre || "").toLowerCase() ? '<span class="fx-jp" lang="ja">' + esc(d.jp) + "</span>" : "";
    return '<div class="' + cl(d) + ' fx-fin' + (nb === 9 ? " n9" : t.length === 2 ? " n2" : "") + '"><div class="fx-mz">' + mz + '</div><div class="fx-vl"></div>' + (d.story ? '<div class="fx-top"></div>' : top()) +
      '<div class="fx-tt"><h2>' + esc(d.titre) + "</h2>" + jp + "</div>" + corps +
      '<div class="fx-fb"><img src="/img/social/logo-blanc.png" alt=""><small>La fiche complète</small><b>furyogang.com<em>/series/' + esc(d.slug) + "</em></b></div></div>";
  }
  // Le milieu de l'image (là où sont la page ou les tomes) est-il presque noir ?
  function noire(u, h) {
    return new Promise(function (ok) {
      var im = new Image(); im.onload = function () {
        try {
          var w = 54, hh = Math.round(h / 20), c = document.createElement("canvas"); c.width = w; c.height = hh;
          var x = c.getContext("2d"); x.drawImage(im, 0, 0, w, hh);
          var y0 = Math.round(hh * .25), d = x.getImageData(4, y0, w - 8, Math.round(hh * .5)).data, t = 0;
          for (var i = 0; i < d.length; i += 4) t += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
          ok(t / (d.length / 4) < 10);
        } catch (e) { ok(false); }
      };
      im.onerror = function () { ok(false); }; im.src = u;
    });
  }
  function charger(src) { return new Promise(function (ok, ko) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
  function rendre(html, fcss, h) {
    h = h || 1440;
    var box = document.createElement("div");
    box.style.cssText = "position:fixed;left:-20000px;top:0;width:1080px;height:" + h + "px;overflow:hidden;pointer-events:none";
    box.innerHTML = html; document.body.appendChild(box);
    // Titre de l'image de fin : sur une ligne, la police rétrécit si besoin (sinon il chevauche les tomes).
    var h2 = box.querySelector(".fx-tt h2");
    if (h2) { h2.style.whiteSpace = "nowrap"; var lh2 = function () { var r = document.createRange(); r.selectNodeContents(h2); return r.getBoundingClientRect().width; }, f2 = 120, mx = box.querySelector(".fx.st") ? 800 : 980; while (f2 > 56 && lh2() > mx) { f2 -= 4; h2.style.fontSize = f2 + "px"; } }
    // Adresse : toujours sur une ligne (Will, 26/11/2026).
    var ub = box.querySelector(".fx-fb b");
    if (ub) { var lg = function () { var r = document.createRange(); r.selectNodeContents(ub); return r.getBoundingClientRect().width; }, fz = 44, mxu = box.querySelector(".fx.st") ? 800 : 980; while (fz > 22 && lg() > mxu) { fz -= 2; ub.style.fontSize = fz + "px"; } }
    // Images qui échouent (couvertures de la fin, Will 05/12/2026) : jusqu'à 3 nouvelles tentatives avant le rendu.
    var imgs = [].map.call(box.querySelectorAll("img"), function (im) {
      if (im.complete && im.naturalWidth) return null;
      return new Promise(function (ok) {
        var n = 0, src0 = im.getAttribute("src") || "";
        im.onload = ok;
        im.onerror = function () { if (++n > 3 || !src0) return ok(); setTimeout(function () { im.src = src0 + (src0.indexOf("?") < 0 ? "?" : "&") + "r=" + n + Date.now(); }, 300 * n); };
      });
    });
    // Images intégrées à l'avance en data URL (Will, 19/12/2026 : tomes absents de l'image de fin de Yankee of the Dead,
    // couvertures lourdes pas encore arrivées quand html-to-image les recopiait, surtout sous Safari). 3 essais par image.
    var integrer = function (im) {
      var src = im.getAttribute("src") || ""; if (!src || /^data:/.test(src)) return Promise.resolve();
      var essai = function (n) {
        return fetch(src, { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
          .then(function (bl) { return new Promise(function (ok, ko) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.onerror = ko; fr.readAsDataURL(bl); }); })
          .then(function (du) { return new Promise(function (ok) { im.onload = ok; im.onerror = ok; im.src = du; if (im.complete) ok(); }); })
          .catch(function (e) { if (n >= 3) throw new Error("Image impossible à charger pour le visuel (" + src.slice(0, 80) + "), réessayez."); return new Promise(function (ok) { setTimeout(ok, 600 * n); }).then(function () { return essai(n + 1); }); });
      };
      return essai(1);
    };
    var opts = { width: 1080, height: h, pixelRatio: 1, quality: .92, fontEmbedCSS: fcss, cacheBust: false, includeQueryParams: true, backgroundColor: "#000" };
    // Page posée à la main, sans object-fit (Will, 19/12/2026 : pages coupées sur X et Instagram — Safari ignore object-fit
    // dans le rendu html-to-image et étire ou rogne l'image). Taille « contain » calculée, centrée (en haut en story et X).
    var caler = function () {
      [].forEach.call(box.querySelectorAll(".fx-pg"), function (im) {
        if (!im.naturalWidth) return;
        var L = im.offsetLeft, T = im.offsetTop, W = im.offsetWidth, H = im.offsetHeight, r = im.naturalWidth / im.naturalHeight;
        var w = W, hh = W / r; if (hh > H) { hh = H; w = H * r; }
        var haut = !!box.querySelector(".fx.st");
        im.style.objectFit = "fill"; im.style.left = Math.round(L + (W - w) / 2) + "px"; im.style.top = Math.round(T + (haut ? 0 : (H - hh) / 2)) + "px";
        im.style.width = Math.round(w) + "px"; im.style.height = Math.round(hh) + "px";
      });
    };
    return Promise.all(imgs).then(function () { return Promise.all([].map.call(box.querySelectorAll("img"), integrer)); }).then(function () {
      caler();
      // Story : crédits collés sous la page, quelle que soit sa forme (Will, 26/11/2026).
      var pg = box.querySelector(".fx.st .fx-pg"), cr = box.querySelector(".fx.st .fx-bas");
      if (pg && cr && pg.naturalWidth) {
        var X = !!box.querySelector(".fx.x"), hh = X ? Math.min(1540, 1000 * pg.naturalHeight / pg.naturalWidth) : Math.min(1525, 940 * pg.naturalHeight / pg.naturalWidth);
        cr.style.top = Math.round((X ? 285 : 280) + hh + (X ? 18 : 14)) + "px"; cr.style.bottom = "auto"; cr.style.height = "auto";
        // Crédits réduits jusqu'à tenir dans la zone sûre (940 px).
        var lcr = function () { var r = document.createRange(); r.selectNodeContents(cr); return r.getBoundingClientRect().width; }, fc = 24;
        while (fc > 14 && lcr() > (X ? 940 : 800)) { fc -= 1; cr.style.fontSize = fc + "px"; }
      }
      // Image noire au milieu (Will, 19/12/2026 : fiche Yankee of the Dead, pages d'extrait et tomes noirs sur X) :
      // deux rendus noirs de même poids passaient pour « stables ». Un rendu noir est refait, avec une attente plus longue.
      // Page dessinée au canevas par-dessus le rendu (Will, 19/12/2026 : sous Safari, html-to-image étirait la page
      // et en coupait les coins, même sans object-fit). Le rendu HTML laisse la place vide, le canevas pose la page entière.
      var pages = [].map.call(box.querySelectorAll(".fx-pg"), function (im) {
        if (!im.naturalWidth) return null;
        var r = { im: im, x: im.offsetLeft, y: im.offsetTop, w: im.offsetWidth, h: im.offsetHeight };
        im.style.visibility = "hidden"; return r;
      }).filter(Boolean);
      var poser = function (u) {
        if (!pages.length) return Promise.resolve(u);
        return new Promise(function (ok) {
          var base = new Image(); base.onload = function () {
            try {
              var c = document.createElement("canvas"); c.width = 1080; c.height = h; var x = c.getContext("2d");
              x.drawImage(base, 0, 0, 1080, h);
              pages.forEach(function (p) { x.drawImage(p.im, p.x, p.y, p.w, p.h); });
              ok(c.toDataURL("image/jpeg", .92));
            } catch (e) { ok(u); }
          };
          base.onerror = function () { ok(u); }; base.src = u;
        });
      };
      var essai = function (n, prev) {
        return htmlToImage.toJpeg(box.firstChild, opts).then(poser).then(function (u) {
          return noire(u, h).then(function (nr) {
            if (nr && n < 8) return new Promise(function (ok) { setTimeout(ok, 400 * n); }).then(function () { return essai(n + 1, null); });
            if (nr) throw new Error("Image d'extrait restée noire (page ou couverture qui ne charge pas) : rien n'est programmé, réessayez.");
            if (n >= 4 || (prev && Math.abs(u.length - prev.length) < 400 && n >= 2)) return u;
            return new Promise(function (ok) { setTimeout(ok, 150); }).then(function () { return essai(n + 1, u); });
          });
        });
      };
      var g = box.querySelector(".fx-g"), dd = box.querySelector(".fx-d"), st = !!box.querySelector(".fx.st");
      var hd = g || dd ? { g: g ? g.textContent : "", d1: dd && dd.firstChild ? dd.firstChild.textContent : "", d2: dd && dd.querySelector("span") ? dd.querySelector("span").textContent : "", st: st } : null;
      return essai(1, null).then(function (u) { return hd ? entete(u, hd, h) : u; });
    }).finally(function () { box.remove(); });
  }
  // En-tête « EXTRAIT » et « 1 / n » redessinés au canevas (Will, 08/12/2026) : rendu par Safari, le texte du bandeau
  // du haut sortait rogné sur les stories (« …AIT », « 2 »). Le logo central reste celui du rendu HTML.
  var POL = null;
  function police() {
    if (POL) return POL;
    var f = "700 34px FGAntonio";
    POL = (document.fonts && document.fonts.check && document.fonts.check(f) ? Promise.resolve() :
      (window.FontFace ? new FontFace("FGAntonio", "url(/fonts/Antonio.ttf)", { weight: "100 700" }).load().then(function (ff) { document.fonts.add(ff); }) : Promise.resolve())
    ).catch(function () {});
    return POL;
  }
  function entete(u, hd, h) {
    return police().then(function () { return new Promise(function (ok) {
      var im = new Image(); im.onload = function () {
        try {
          var c = document.createElement("canvas"); c.width = 1080; c.height = h; var x = c.getContext("2d");
          x.drawImage(im, 0, 0, 1080, h);
          var y0 = hd.st ? 128 : 0, bh = 110, m = hd.st ? 74 : 60, cy = y0 + bh / 2;
          x.fillStyle = "#000"; x.fillRect(0, y0, 420, bh); x.fillRect(660, y0, 420, bh);
          x.font = "700 34px FGAntonio, sans-serif"; x.textBaseline = "middle";
          var esp = 34 * .12, larg = function (t) { var w = 0; for (var i = 0; i < t.length; i++) w += x.measureText(t[i]).width + esp; return w; };
          var ecr = function (t, px, col) { x.fillStyle = col; for (var i = 0; i < t.length; i++) { x.fillText(t[i], px, cy); px += x.measureText(t[i]).width + esp; } return px; };
          ecr(String(hd.g).toUpperCase(), m, "#F2C14E");
          var t1 = String(hd.d1 || ""), t2 = String(hd.d2 || ""), px = 1080 - m - larg(t1 + t2) + esp;
          px = ecr(t1, px, "#fff"); ecr(t2, px, "rgba(255,255,255,.45)");
          ok(c.toDataURL("image/jpeg", .92));
        } catch (e) { ok(u); }
      };
      im.onerror = function () { ok(u); }; im.src = u;
    }); });
  }
  function slides(d, prog) {
    if (!d || !d.pages || !d.pages.length) return Promise.resolve([]);
    var lib = window.htmlToImage ? Promise.resolve() : charger("https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js");
    var tmp = document.createElement("div"); tmp.style.cssText = "position:fixed;left:-20000px;top:0"; document.body.appendChild(tmp);
    // Polices intégrées : celles de la fiche (FG_FICHE.preparer renvoie la feuille @font-face en data URL).
    var polices = window.FG_FICHE ? FG_FICHE.preparer(tmp, { jp: d.jp }) : Promise.resolve(undefined);
    var html = d.pages.map(function (_, i) { return page(d, i); }); if (d.tomes && d.tomes.length) html.push(fin(d));
    var out = [];
    return lib.then(function () { return polices; }).then(function (fcss) {
      tmp.remove();
      return html.reduce(function (p, h, i) { return p.then(function () { if (prog) prog(i + 1, html.length); return rendre(h, fcss, d.x ? 2092 : d.story ? 1920 : 1440).then(function (u) { out.push(u); }); }); }, Promise.resolve());
    }).then(function () { return out; });
  }
  window.FG_EXTRAIT = { slides: slides, page: page, fin: fin };
})();
