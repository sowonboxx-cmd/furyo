// Visuel X « Prépublication · Japon » par magazine (Will, 22/12/2026) : un post par numéro paru.
// Dessiné au canevas (pas de html-to-image : Safari étirait ou rognait les images).
//   FGPrepubX.rendre(mag) → Promise<HTMLCanvasElement> 1080×1350
//   mag = { magazine, numero, date, cover, series: [{ t, ch, pause, cover }] }
//   FGPrepubX.legende(mag) → texte du post X
// En haut : logo centré, couverture du numéro, « Prépublication · Japon », nom japonais, nom du magazine, n° et date.
// Couvertures (dernier tome paru) : 1 ligne jusqu'à 4, puis 3+2, 3+3, 4+3. Séries en pause en gris.
(function () {
  var W = 1080, H = 1350;
  var JPN = { "Weekly Shōnen Champion": "週刊少年チャンピオン", "Monthly Shōnen Champion": "月刊少年チャンピオン", "Young Champion": "ヤングチャンピオン",
    "Bessatsu Young Champion": "別冊ヤングチャンピオン", "Champion RED": "チャンピオンRED", "Big Comic Spirits": "ビッグコミックスピリッツ", "Goraku": "漫画ゴラク",
    "Young King": "ヤングキング", "Young King BULL": "ヤングキングBULL", "Weekly Young Magazine": "週刊ヤングマガジン", "Bessatsu Shōnen Champion": "別冊少年チャンピオン" };
  var NOMS = { "Goraku": "Weekly Manga Goraku" };
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var polices = null;
  function chargerPolices() {
    if (polices) return polices;
    var l = [["PXA", "/fonts/Antonio.ttf"], ["PXI", "/fonts/Inter.ttf"], ["PXJ", "/fonts/NotoSansJP.ttf"]].map(function (f) {
      var ff = new FontFace(f[0], "url(" + f[1] + ")", { weight: "100 900" }); document.fonts.add(ff); return ff.load().catch(function () {});
    });
    polices = Promise.all(l); return polices;
  }
  function img(u) {
    return new Promise(function (ok) {
      if (!u) return ok(null);
      var src = /^https?:\/\//.test(u) && u.indexOf(location.origin) !== 0 ? "/api/couv?u=" + encodeURIComponent(u) + "&w=700" : u;
      var essai = 0;
      (function go() { var i = new Image(); i.crossOrigin = "anonymous"; i.onload = function () { ok(i); }; i.onerror = function () { if (++essai < 3) setTimeout(go, 400 * essai); else ok(null); }; i.src = src; })();
    });
  }
  function numero(n) {
    n = String(n || "").replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); });
    var m = n.match(/No\.?\s*(\d+(?:\+\d+)?)/i); if (m) return "n°" + m[1].replace("+", "-");
    m = n.match(/第?(\d+)[・･](\d+)合併号/); if (m) return "n°" + m[1] + "-" + m[2];
    m = n.match(/(\d{4})年\s*(\d+)月号/); if (m) return MOIS[+m[2] - 1] + " " + m[1];
    m = n.match(/(\d+)\s*号/); if (m) return "n°" + (+m[1]);
    return n;
  }
  function jour(d) { var x = new Date(d + "T12:00:00"); return x.getDate() + " " + MOIS[x.getMonth()]; }
  function court(t) { return String(t || "").replace(/ - Roppongi.*$/, "").replace(/ ~Sankyōdai no Kizuna~/, " Kizuna").replace(/ Chapter 2$/, " 2").replace(/\s*\(.*\)$/, ""); }
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  // Image en « cover » dans un rectangle arrondi, cadrée en haut.
  function dessinerCouv(c, im, x, y, w, h, r, gris) {
    c.save(); rr(c, x, y, w, h, r); c.clip();
    c.fillStyle = "#1d1d22"; c.fillRect(x, y, w, h);
    if (im) {
      var s = Math.max(w / im.width, h / im.height), dw = im.width * s, dh = im.height * s;
      if (gris) {
        var o = document.createElement("canvas"); o.width = Math.round(w); o.height = Math.round(h); var oc = o.getContext("2d");
        oc.drawImage(im, (w - dw) / 2, 0, dw, dh);
        var d = oc.getImageData(0, 0, o.width, o.height), p = d.data;
        for (var i = 0; i < p.length; i += 4) { var g = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) * .55; p[i] = p[i + 1] = p[i + 2] = g; }
        oc.putImageData(d, 0, 0); c.drawImage(o, x, y);
      } else c.drawImage(im, x + (w - dw) / 2, y, dw, dh);
    }
    c.restore();
  }
  function fond(c, im) {
    c.fillStyle = "#0c0c0e"; c.fillRect(0, 0, W, H);
    if (im) {
      // Couverture du numéro en noir et blanc, floutée (réduite puis agrandie), à faible opacité : jamais un fond noir uni.
      var o = document.createElement("canvas"); o.width = 54; o.height = 68; var oc = o.getContext("2d");
      var s = Math.max(54 / im.width, 68 / im.height); oc.drawImage(im, (54 - im.width * s) / 2, (68 - im.height * s) * .25, im.width * s, im.height * s);
      var d = oc.getImageData(0, 0, 54, 68), p = d.data;
      for (var i = 0; i < p.length; i += 4) { var g = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; p[i] = p[i + 1] = p[i + 2] = g; }
      oc.putImageData(d, 0, 0);
      c.save(); c.globalAlpha = .25; c.imageSmoothingQuality = "high"; c.drawImage(o, -30, -30, W + 60, H + 60); c.restore();
    }
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(12,12,14,.35)"); g.addColorStop(.35, "rgba(12,12,14,.8)"); g.addColorStop(1, "rgba(12,12,14,.9)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function texte(c, t, x, y, font, col, max) {
    c.font = font; c.fillStyle = col;
    if (max) { var size = parseInt(font.match(/(\d+)px/)[1], 10); while (c.measureText(t).width > max && size > 14) { size -= 2; c.font = font.replace(/\d+px/, size + "px"); } }
    c.fillText(t, x, y); return c.measureText(t).width;
  }
  function rendre(mag, opt) {
    opt = opt || {};
    var nom = NOMS[mag.magazine] || mag.magazine, se = (mag.series || []).slice().sort(function (a, b) { return (a.pause ? 1 : 0) - (b.pause ? 1 : 0); }).slice(0, 8);
    return Promise.all([chargerPolices(), img(mag.cover), img("/img/social/logo-blanc.png")].concat(se.map(function (s) { return img(s.cover); }))).then(function (r) {
      var couv = r[1], logo = r[2], ims = r.slice(3);
      var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
      c.textBaseline = "alphabetic";
      fond(c, couv);
      // Jusqu'à 4 séries (une ligne) : pas de logo en haut, pied « trait jaune + grand logo + adresse » comme les stories
      // (Will, 22/12/2026). Au-delà : deux lignes de couvertures, logo en haut et adresse seule en bas.
      var une = se.length <= 4, LIGNE = 1062, Y0 = une ? (opt.dy != null ? opt.dy : 110) : 130;
      if (une) { // dégradé posé sous les couvertures et les titres
        var F = opt.fade != null ? opt.fade : 300, gN = c.createLinearGradient(0, LIGNE - F, 0, LIGNE);
        gN.addColorStop(0, "rgba(0,0,0,0)"); gN.addColorStop(1, "rgba(0,0,0," + (opt.fadeA != null ? opt.fadeA : 1) + ")");
        c.fillStyle = gN; c.fillRect(0, LIGNE - F, W, F);
      }
      if (logo && !une) { var lh = 46, lw = logo.width * lh / logo.height; c.drawImage(logo, (W - lw) / 2, 40, lw, lh); }
      // En-tête
      dessinerCouv(c, couv, 60, Y0, 190, 266, 14, false);
      var tx = 280, d = Y0 - 130;
      c.font = "800 24px PXI"; var pill = "PRÉPUBLICATION · JAPON", pw = c.measureText(pill).width + 32;
      rr(c, tx, 135 + d, pw, 46, 11); c.fillStyle = "#BC002D"; c.fill();
      c.fillStyle = "#fff"; c.fillText(pill, tx + 16, 167 + d);
      texte(c, JPN[mag.magazine] || "", tx, 232 + d, "900 34px PXJ", "#E5483A", W - tx - 60);
      texte(c, nom.toUpperCase(), tx, 330 + d, "700 " + (nom.length > 16 ? 76 : 92) + "px PXA", "#F2EFE9", W - tx - 60);
      var nw = texte(c, numero(mag.numero), tx, 384 + d, "700 36px PXA", "#F2C14E");
      texte(c, " · sorti le " + jour(mag.date), tx + nw + 6, 382 + d, "600 26px PXI", "#b9b5ae");
      // Couvertures des séries
      var n = se.length, rows = n <= 4 ? [se] : n === 5 ? [se.slice(0, 3), se.slice(3)] : n === 6 ? [se.slice(0, 3), se.slice(3)] : [se.slice(0, 4), se.slice(4)];
      var w = une ? (n <= 2 ? 290 : n === 3 ? 270 : 232) : n <= 6 ? 224 : 204, h = Math.round(w * 4 / 3), fs = n >= 5 ? 26 : n === 4 ? 28 : 32, gap = n <= 2 ? 26 : 18;
      // Une ligne : centrée entre l'en-tête et le trait jaune.
      var bloc = h + 18 + fs * 2, y = une ? Math.round((Y0 + 266 + LIGNE - bloc) / 2) + (opt.dyc || 0) : 430, k = 0;
      rows.forEach(function (row) {
        var tot = row.length * w + (row.length - 1) * gap, x = (W - tot) / 2;
        row.forEach(function (s) {
          var im = ims[k++];
          c.save(); c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 28; c.shadowOffsetY = 10; rr(c, x, y, w, h, 10); c.fillStyle = "#17171a"; c.fill(); c.restore();
          dessinerCouv(c, im, x, y, w, h, 10, s.pause);
          if (!im) { c.textAlign = "center"; texte(c, court(s.t).toUpperCase(), x + w / 2, y + h / 2, "700 30px PXA", "#6c6c74", w - 20); c.textAlign = "left"; }
          if (s.pause) { c.font = "800 15px PXI"; var tw = c.measureText("PAUSE").width + 16; rr(c, x + 8, y + 8, tw, 27, 7); c.fillStyle = "#55555d"; c.fill(); c.fillStyle = "#fff"; c.fillText("PAUSE", x + 16, y + 27); }
          c.textAlign = "center";
          texte(c, court(s.t).toUpperCase(), x + w / 2, y + h + 12 + fs, "700 " + fs + "px PXA", "#F2EFE9", w + 10);
          texte(c, s.pause ? "EN PAUSE" : s.ch ? "CH. " + s.ch : "AU SOMMAIRE", x + w / 2, y + h + 18 + fs * 2, "700 " + (fs - 2) + "px PXA", s.pause ? "#b9b5ae" : "#F2C14E");
          c.textAlign = "left";
          x += w + gap;
        });
        y += h + fs * 2 + 26 + 26;
      });
      if (une) {
        // Dégradé vers le noir pur qui commence avant le trait jaune, puis noir plein sous le trait (Will, 22/12/2026).
        c.fillStyle = "#000"; c.fillRect(0, LIGNE, W, H - LIGNE); c.fillStyle = "#F2C14E"; c.fillRect(0, LIGNE - 6, W, 10);
        if (logo) { var lh2 = 92, lw2 = logo.width * lh2 / logo.height; c.drawImage(logo, (W - lw2) / 2, 1138, lw2, lh2); }
        c.font = "800 32px PXI"; c.textAlign = "center"; c.fillStyle = "#F2C14E";
        if ("letterSpacing" in c) { c.letterSpacing = "4.5px"; c.fillText("FURYOGANG.COM/JAPON", W / 2 + 2, 1290); c.letterSpacing = "0px"; } else c.fillText("FURYOGANG.COM/JAPON", W / 2, 1290);
        c.textAlign = "left"; return cv;
      }
      // Pied : l'adresse (pas de lien cliquable sur X, Will 22/12/2026)
      c.font = "700 34px PXA"; var a = "FURYOGANG.COM/", b = "JAPON", aw = c.measureText(a).width, bw = c.measureText(b).width, x0 = (W - aw - bw) / 2;
      c.fillStyle = "#F2EFE9"; c.fillText(a, x0, H - 40); c.fillStyle = "#F2C14E"; c.fillText(b, x0 + aw, H - 40);
      return cv;
    });
  }
  // Texte du post X (Will, 22/12/2026) : deux lignes, le titre puis le magazine et la date ; le détail est sur l'image.
  function legende(mag) {
    var nom = NOMS[mag.magazine] || mag.magazine;
    return "Prépublication Japon\n" + nom + " " + numero(mag.numero) + " · sorti le " + jour(mag.date);
  }
  window.FGPrepubX = { rendre: rendre, legende: legende, numero: numero };
})();
