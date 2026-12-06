/* Menu plein écran du téléphone (Will, 06/12/2026, maquette « Lire / Suivre / Vous » validée).
   Ouvert par les 3 traits de l'en-tête. Fond gris, trois blocs noirs, des cartes image par rubrique.
   Les images changent toutes seules : dernière news, couvertures de la base, prochaines sorties France et Japon,
   derniers magazines, la collection du membre, un mangaka différent chaque semaine, le gang. */
(function () {
  if (window.FG_MENU) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var cv = function (u, w) { if (!u) return ""; return /^https?:\/\//.test(u) && !/^https?:\/\/(furyogang\.com|furyo\.pages\.dev)\//.test(u) ? "/api/couv?w=" + (w || 300) + "&u=" + encodeURIComponent(u) : u; };
  var C = { lire: "#5FA8F0", suivre: "#7BC67E", vous: "#F2B33D" };
  var css =
    ".fgm{position:fixed;inset:0;z-index:200;background:#232325;color:#F5F5F7;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;opacity:0;transform:translateY(12px);transition:opacity .22s ease,transform .22s ease;font-family:Inter,FGInter,system-ui,sans-serif}" +
    ".fgm[hidden]{display:none}.fgm.on{opacity:1;transform:none}" +
    "body.fgm-open{overflow:hidden}" +
    ".fgm-hd{position:sticky;top:0;z-index:2;background:#000;padding:env(safe-area-inset-top,0px) 0 12px;border-bottom:1px solid #2c2c30;margin-bottom:12px}" +
    ".fgm-top{position:relative;display:flex;align-items:center;justify-content:space-between;height:58px;padding:0 14px}" +
    ".fgm-top .lg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);line-height:0}.fgm-top .lg img{height:22px;width:auto}" +
    ".fgm-av,.fgm-x{width:40px;height:40px;border-radius:50%;border:0;background:#1C1C1E;color:#F5F5F7;display:grid;place-items:center;padding:0;cursor:pointer;overflow:hidden}" +
    ".fgm-av img{width:100%;height:100%;object-fit:cover}.fgm-av svg{width:19px;height:19px}.fgm-x svg{width:18px;height:18px}" +
    ".fgm-s{display:flex;align-items:center;gap:10px;width:calc(100% - 32px);margin:2px 16px 0;height:44px;border:0;border-radius:12px;background:#1C1C1E;color:#98989D;font:15px Inter,FGInter,system-ui,sans-serif;padding:0 14px;cursor:pointer;text-align:left}" +
    ".fgm-s svg{width:18px;height:18px;flex:none}" +
    ".fgm-b{background:#000;border-radius:16px;padding:10px 10px 12px;margin:0 16px 10px}" +
    ".fgm-h{display:flex;align-items:baseline;gap:6px;margin:0 2px 8px}.fgm-h b{font:700 20px/1 Antonio,FGAntonio,'Arial Narrow',sans-serif;text-transform:uppercase;letter-spacing:.01em}" +
    ".fgm-h i{font:900 14px/1 'Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif;font-style:normal;letter-spacing:.08em}" +
    ".fgm-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}" +
    ".fgm .fgm-c{display:block;text-decoration:none;color:#F5F5F7;min-width:0;padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;margin:0!important}" +
    ".fgm-i{position:relative;aspect-ratio:113/150;border-radius:12px;overflow:hidden;background:#141416}" +
    ".fgm-i>img.zf{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}" +
    ".fgm-t{font:700 clamp(12px,3.4vw,16px)/1 Antonio,FGAntonio,'Arial Narrow',sans-serif;text-transform:uppercase;text-align:center;margin-top:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".fgm .zcv{position:absolute;object-fit:cover;box-shadow:0 4px 12px rgba(0,0,0,.65)}" +
    ".fgm .zjk{position:absolute;font-family:'Noto Sans JP','Hiragino Sans',sans-serif;font-weight:900;line-height:1;pointer-events:none}" +
    ".fgm .zbt{position:absolute;left:0;right:0;bottom:0;padding:18px 4px 8px;background:linear-gradient(transparent,rgba(0,0,0,.85));text-align:center;font:700 11px/1 Antonio,FGAntonio,sans-serif;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}" +
    ".fgm .zbt em{font-style:normal;font-size:20px;letter-spacing:0;margin-right:4px}" +
    "@keyframes fgmrow{to{transform:translateX(-50%)}}" +
    ".fgm .zrw{position:absolute;display:flex;gap:8px;transform:rotate(-8deg)}.fgm .zrw>div{display:flex;gap:8px;animation:fgmrow 40s linear infinite}" +
    ".fgm .zrw img{width:42px;height:60px;object-fit:cover;border-radius:3px;flex:none}" +
    "@media (prefers-reduced-motion:reduce){.fgm .zrw>div{animation:none}}" +
    ".fgm .zdt{position:absolute;z-index:3;display:flex;gap:3px;align-items:center;background:rgba(0,0,0,.8);padding:2px 5px;border-radius:4px;font:700 10px/1 Antonio,FGAntonio,sans-serif;text-transform:uppercase}" +
    ".fgm .zdt svg{width:12px;height:8px;border-radius:1px}" +
    ".fgm .zpl{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:50%;background:rgba(0,0,0,.55);border:1.5px solid rgba(255,255,255,.8);display:grid;place-items:center}" +
    ".fgm .zpl svg{width:15px;height:15px;fill:#fff;margin-left:2px}" +
    ".fgm .zpg{position:absolute;left:8px;right:8px;bottom:9px;z-index:3}.fgm .zpg div{display:flex;justify-content:space-between;align-items:baseline}" +
    ".fgm .zpg b{font:700 16px/1 Antonio,FGAntonio,sans-serif}.fgm .zpg span{font:700 9px/1 Antonio,FGAntonio,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#34C759}" +
    ".fgm .zpg i{display:block;height:4px;border-radius:2px;background:rgba(255,255,255,.12);margin-top:3px;overflow:hidden}.fgm .zpg i u{display:block;height:100%;background:#34C759;border-radius:2px}" +
    ".fgm .zcm-n{position:absolute;left:0;right:0;top:10px;text-align:center;line-height:.9}.fgm .zcm-n b{display:block;font:700 40px/.9 Antonio,FGAntonio,sans-serif}" +
    ".fgm .zcm-n small{display:block;font:700 10px/1 Antonio,FGAntonio,sans-serif;color:#E5483A;letter-spacing:.24em;text-transform:uppercase;margin-top:2px}" +
    ".fgm .zcm-a{position:absolute;left:0;right:0;top:56%;transform:translateY(-50%);display:flex;justify-content:center}" +
    ".fgm .zcm-a img{width:27px;height:27px;border-radius:50%;background:#2a2a2e;border:2px solid #141416;object-fit:cover;margin-left:-8px}.fgm .zcm-a img:first-child{margin-left:0}" +
    ".fgm .zcm-p{position:absolute;left:0;right:0;bottom:9px;display:flex;justify-content:center}" +
    ".fgm .zcm-p span{display:inline-flex;align-items:center;gap:5px;font:500 10px/1 Inter,FGInter,sans-serif;padding:5px 9px 5px 6px;border-radius:14px;background:#000;color:#98989D}.fgm .zcm-p b{color:#F5F5F7;font-weight:700}" +
    ".fgm .zcm-p svg{width:12px;height:12px}" +
    ".fgm-sp{height:max(18px,env(safe-area-inset-bottom,0px))}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var SV = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    s: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>',
    u: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.8-4.3 4.2-7 8.5-7s7.7 2.7 8.5 7z"/></svg>',
    fr: '<svg viewBox="0 0 3 2"><rect width="1" height="2" fill="#2F5DA8"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#E5483A"/></svg>',
    jp: '<svg viewBox="0 0 3 2"><rect width="3" height="2" fill="#fff"/><circle cx="1.5" cy="1" r=".6" fill="#BC002D"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>',
    tick: '<svg viewBox="0 0 40 40"><path fill="#0095F6" d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Z"/><path fill="#fff" d="m17.204 27.822-7.1-7.115 2.2-2.193 4.9 4.909 10.396-10.414 2.2 2.193Z"/></svg>'
  };
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var dd = function (d) { var x = new Date(d + "T12:00:00"); return x.getDate() + " " + MOIS[x.getMonth()]; };
  var jk = function (t, col, st) { return '<i class="zjk" lang="ja" style="color:' + col + ";" + st + '">' + t + "</i>"; };
  var get = function (u) { return fetch(u, { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };

  // Contenu de chaque carte : une fonction qui reçoit les données (D) et renvoie le HTML de l'image.
  var V = {
    actus: function (D) {
      var it = (D.news || []).find(function (n) { return n.cover; });
      return it ? '<img class="zf" src="' + esc(cv(it.carte ? it.vignette || it.cover : it.cover, 400)) + '" alt="">' : "";
    },
    series: function (D) {
      var L = (D.series || []).filter(function (s) { return s.cover; }).map(function (s) { return cv(s.cover, 120); });
      for (var i = L.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = L[i]; L[i] = L[j]; L[j] = t; }
      L = L.slice(0, 15);
      var row = function (a, top, dx, rev) { var h = a.map(function (u) { return '<img src="' + esc(u) + '" alt="" loading="lazy">'; }).join(""); return '<div class="zrw" style="top:' + top + "px;left:" + dx + 'px"><div style="animation-direction:' + (rev ? "reverse" : "normal") + '">' + h + h + "</div></div>"; };
      var n = D.av && D.av.total;
      return '<div style="position:absolute;inset:0;background:#0c0c0e"></div>' + (L.length ? row(L.slice(0, 5), -42, -14) + row(L.slice(5, 10), 28, -38, 1) + row(L.slice(10, 15).length ? L.slice(10, 15) : L.slice(0, 5), 98, -62) : "") +
        '<div style="position:absolute;inset:0;background:linear-gradient(transparent 58%,rgba(0,0,0,.9))"></div>' + (n ? '<div class="zbt"><em>' + n + "</em>séries</div>" : "");
    },
    cxw: function () {
      return '<img class="zf" src="/crows-x-worst/img/crows-banner.jpg" alt="" style="filter:brightness(.55)"><img src="/crows-x-worst/img/char-boya.png" alt="" style="position:absolute;left:50%;transform:translateX(-50%);bottom:0;height:94%"><div class="zbt">Chronologie</div>';
    },
    cal: function (D) {
      var t = new Date().toISOString().slice(0, 10), it = (D.cal || []).filter(function (x) { return x.cover; });
      var pick = function (p) { var a = it.filter(function (x) { return x.pays === p && x.date >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }); if (!a.length) a = it.filter(function (x) { return x.pays === p; }).sort(function (a, b) { return a.date > b.date ? -1 : 1; }); return a[0]; };
      var f = pick("France"), j = pick("Japon"), h = '<div style="position:absolute;inset:0;background:#141416"></div>' + jk("発売", "rgba(123,198,126,.15)", "left:-4px;top:-10px;font-size:66px");
      if (f) h += '<img class="zcv" src="' + esc(cv(f.cover, 220)) + '" alt="" style="left:5%;top:10%;height:60%;aspect-ratio:2/3;transform:rotate(-6deg);border-radius:2px"><span class="zdt" style="left:5%;top:66%">' + SV.fr + esc(dd(f.date)) + "</span>";
      if (j) h += '<img class="zcv" src="' + esc(cv(j.cover, 220)) + '" alt="" style="right:5%;top:20%;height:60%;aspect-ratio:2/3;transform:rotate(5deg);border-radius:2px"><span class="zdt" style="right:5%;top:80%">' + SV.jp + esc(dd(j.date)) + "</span>";
      return h;
    },
    japon: function (D) {
      // Magazines « seinen » à couverture de gravure (photos de modèles) écartés : on garde les couvertures dessinées.
      var GRAV = /young magazine|young champion|young jump|young animal|spirits|playboy/i;
      var seen = {}, mags = (D.prepub || []).filter(function (x) { if (!x.cover || seen[x.mag] || GRAV.test(x.mag || "")) return false; seen[x.mag] = 1; return true; })
        .sort(function (a, b) { return a.date > b.date ? -1 : 1; }).slice(0, 2);
      var h = '<div style="position:absolute;inset:0;background:#18121a"></div>' + jk("連載", "rgba(229,143,168,.18)", "right:-6px;top:-8px;font-size:62px;writing-mode:vertical-rl");
      if (mags[1]) h += '<img class="zcv" src="' + esc(cv(mags[1].cover, 220)) + '" alt="" style="left:4%;top:19%;height:62%;aspect-ratio:7/10;transform:rotate(-7deg)">';
      if (mags[0]) h += '<img class="zcv" src="' + esc(cv(mags[0].cover, 220)) + '" alt="" style="left:30%;top:15%;height:66%;aspect-ratio:7/10;transform:rotate(5deg)">';
      return h;
    },
    ecran: function () {
      return '<img class="zf" src="/affiches/crows-zero.jpg" alt=""><span class="zpl">' + SV.play + "</span>";
    },
    coll: function (D) {
      var L = (D.series || []).filter(function (s) { return s.cover; }), r = function () { return L.length ? cv(L[Math.floor(Math.random() * L.length)].cover, 220) : ""; };
      var a = r(), b = r(), c = r();
      var h = '<div style="position:absolute;inset:0;background:#1a130d"></div>' + jk("蔵書", "rgba(224,149,95,.18)", "right:-6px;top:-8px;font-size:62px;writing-mode:vertical-rl") +
        (a ? '<img class="zcv" src="' + esc(a) + '" alt="" style="left:-12%;top:14%;height:54%;aspect-ratio:2/3;transform:rotate(-12deg)">' : "") +
        (c ? '<img class="zcv" src="' + esc(c) + '" alt="" style="right:-12%;top:14%;height:54%;aspect-ratio:2/3;transform:rotate(12deg)">' : "") +
        (b ? '<img class="zcv" src="' + esc(b) + '" alt="" style="left:50%;transform:translateX(-50%);top:8%;height:60%;aspect-ratio:2/3;z-index:2">' : "");
      var col = D.col && D.col.lists, n = col ? Object.keys(col.c || {}).length : 0, lus = col ? Object.keys(col.r || {}).filter(function (k) { return (col.c || {})[k]; }).length : 0;
      if (n) h += '<div class="zpg"><div><b>' + n + "</b><span>" + (n > 1 ? "tomes" : "tome") + "</span></div>" + (lus ? '<i><u style="width:' + Math.round(100 * lus / n) + '%"></u></i>' : "") + "</div>";
      return h;
    },
    mk: function (D) {
      var A = (D.auteurs || []).filter(function (a) { return a.photo; });
      if (!A.length) return '<img class="zf" src="/mangakas/hiroshi-takahashi.jpg" alt="" style="object-position:center 30%">';
      var sem = Math.floor((Date.now() / 864e5 + 3) / 7), a = A[sem % A.length];
      return '<img class="zf" src="' + esc(cv(a.photo, 300)) + '" alt="" style="object-position:center 30%">';
    },
    com: function (D) {
      var M = D.membres || {}, ph = (M.recents || []).map(function (r) { return r.photo; }).filter(Boolean).filter(function (u, i, s) { return s.indexOf(u) === i; }).slice(0, 4);
      if (ph.length < 4) ["03", "10", "15", "18"].forEach(function (n) { if (ph.length < 4) ph.push("/img/story/persos/" + n + ".png"); });
      return '<div style="position:absolute;inset:0;background:#141416"></div>' + jk("仲間", "rgba(229,72,58,.25)", "left:50%;top:50%;transform:translate(-50%,-50%);font-size:58px;white-space:nowrap") +
        (M.total ? '<div class="zcm-n"><b>' + M.total + "</b><small>Nakama</small></div>" : "") +
        '<div class="zcm-a">' + ph.map(function (u) { return '<img src="' + esc(u) + '" alt="" referrerpolicy="no-referrer">'; }).join("") + "</div>" +
        (M.premium ? '<div class="zcm-p"><span>' + SV.tick + "<b>" + M.premium + "</b> Premium</span></div>" : "");
    }
  };
  var G = [
    ["Lire", "読物", C.lire, [["actus", "Actualités", "/?vue=actus"], ["series", "Séries", "/series/"], ["cxw", "Crows × Worst", "/crows-x-worst/"]]],
    ["Suivre", "追跡", C.suivre, [["cal", "Calendrier", "/calendrier/"], ["japon", "Au Japon", "/japon/"], ["ecran", "À l'écran", "/films/"]]],
    ["Vous", "貴方", C.vous, [["coll", "Ma collection", "/ma-collection/"], ["mk", "Mangakas", "/auteurs/"], ["com", "Communauté", "/communaute/"]]]
  ];
  var D = {}, el = null, charge = false;
  function rendre() {
    if (!el) return;
    G.forEach(function (g) { g[3].forEach(function (c) { var b = el.querySelector('[data-k="' + c[0] + '"]'); if (b) { var h = ""; try { h = V[c[0]](D); } catch (e) {} if (h) b.innerHTML = h; } }); });
  }
  function charger() {
    if (charge) return; charge = true;
    var P = [
      get("/api/news").then(function (j) { D.news = j && j.items; }),
      get("/api/series").then(function (j) { D.series = j && j.items; }),
      get("/api/avancement").then(function (j) { D.av = j; }),
      get("/api/calendrier").then(function (j) { D.cal = j && j.items; }),
      get("/api/prepub").then(function (j) { D.prepub = j && j.items; }),
      get("/api/auteurs").then(function (j) { D.auteurs = j && j.authors; }),
      get("/api/membres").then(function (j) { D.membres = j; }),
      get("/api/collection").then(function (j) { D.col = j && j.ok ? j : null; })
    ];
    P.forEach(function (p) { p.then(rendre); });
  }
  function construire() {
    var h = '<div class="fgm" id="fgm" hidden role="dialog" aria-modal="true" aria-label="Menu"><div class="fgm-hd"><div class="fgm-top">' +
      '<button class="fgm-av" id="fgm-av" type="button" aria-label="Mon compte">' + SV.u + "</button>" +
      '<a class="lg" href="/" aria-label="FuryoGang, accueil"><img src="/img/logo-furyogang.png" alt="FuryoGang" width="900" height="218"></a>' +
      '<button class="fgm-x" id="fgm-x" type="button" aria-label="Fermer le menu">' + SV.x + "</button></div>" +
      '<button class="fgm-s" id="fgm-s" type="button">' + SV.s + "Rechercher une série, un mangaka…</button></div>";
    G.forEach(function (g) {
      h += '<section class="fgm-b"><div class="fgm-h"><b>' + g[0] + '</b><i lang="ja" style="color:' + g[2] + '">' + g[1] + '</i></div><div class="fgm-g">' +
        g[3].map(function (c) { return '<a class="fgm-c" href="' + c[2] + '"><div class="fgm-i" data-k="' + c[0] + '"></div><div class="fgm-t">' + esc(c[1]) + "</div></a>"; }).join("") + "</div></section>";
    });
    h += '<div class="fgm-sp"></div></div>';
    document.body.insertAdjacentHTML("beforeend", h);
    el = document.getElementById("fgm");
    rendre(); // images fixes (Crows × Worst, À l'écran…) tout de suite
    document.getElementById("fgm-x").addEventListener("click", fermer);
    document.getElementById("fgm-s").addEventListener("click", function () { fermer(); var s = document.getElementById("sh-search"); if (s) s.click(); });
    document.getElementById("fgm-av").addEventListener("click", function () { fermer(); var m = document.getElementById("sh-me"); if (m) m.click(); });
    el.addEventListener("click", function (e) { if (e.target.closest("a")) fermer(); });
    addEventListener("keydown", function (e) { if (e.key === "Escape" && !el.hidden) fermer(); });
  }
  function avatar() {
    var src = document.querySelector("#sh-me img"), b = document.getElementById("fgm-av");
    if (b) b.innerHTML = src ? '<img src="' + esc(src.getAttribute("src")) + '" alt="" referrerpolicy="no-referrer">' : SV.u;
  }
  function ouvrir() {
    if (!el) construire();
    charger(); avatar();
    el.hidden = false; document.body.classList.add("fgm-open"); el.scrollTop = 0;
    requestAnimationFrame(function () { el.classList.add("on"); });
    var b = document.getElementById("sh-burger"); if (b) b.setAttribute("aria-expanded", "true");
  }
  function fermer() {
    if (!el) return; el.classList.remove("on"); document.body.classList.remove("fgm-open");
    var b = document.getElementById("sh-burger"); if (b) b.setAttribute("aria-expanded", "false");
    setTimeout(function () { el.hidden = true; }, 200);
  }
  window.FG_MENU = { ouvrir: ouvrir, fermer: fermer, charger: charger };
})();
