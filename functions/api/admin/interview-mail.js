// QG > Interview (Will, 15/12/2026) : e-mail d'invitation aux 100 premiers membres (et aux Premium) pour poser leurs questions.
// Envoi par Brevo (secret BREVO_API_KEY, comme les remerciements Premium). Will déclenche lui-même l'envoi depuis /hq/interview/.
//   GET  ?id=ryu-ito                 → { ok, destinataires:[{id,pseudo,num,premium,email:bool,envoye}], envoyes, apercu:{sujet,html} }
//   GET  ?id=ryu-ito&apercu=premium  → la page HTML de l'e-mail (version Premium ou « cent ») pour l'aperçu
//   POST { id, test:true }           → envoie l'e-mail à l'admin connecté seulement
//   POST { id, envoyer:true }        → envoie aux destinataires pas encore servis, 25 par appel (la page rappelle jusqu'à la fin)
// Les envois sont notés dans KV (« iq-mail:<id> ») : un membre ne reçoit jamais l'e-mail deux fois.
import { json, isAdmin } from "../../../lib/admin.js";
import { membre } from "../../../lib/auth.js";
import { text, queryAll } from "../../../lib/notion.js";
import { MEMBRES, numMembre, premiumActif } from "../../../lib/membres.js";
import { INTERVIEWS } from "../interview.js";

const SITE = "https://furyogang.com";
const LOT = 25;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cleEnvois = id => "iq-mail:" + id;

async function destinataires(env) {
  const rows = await queryAll(env.NOTION_TOKEN, { ...MEMBRES, body: {} });
  return rows.map(r => {
    const p = r.properties || {}, num = numMembre(p), premium = premiumActif(p);
    return { id: r.id.replace(/-/g, ""), pseudo: text(p["Pseudo"]) || "Membre", num, premium, email: (p["Email"] && p["Email"].email) || "" };
  }).filter(d => (d.num && d.num <= 100) || d.premium)
    .sort((a, b) => (b.premium - a.premium) || ((a.num || 9999) - (b.num || 9999)));
}

export function sujet(it, d) { return `${d.pseudo}, pose tes questions à ${it.auteur}`; }

export function html(it, d) {
  const F = "font-family:Inter,Helvetica,Arial,sans-serif;", N = "font-family:'Arial Narrow',Arial,sans-serif;";
  const lien = SITE + "/interview/" + it.id + "/";
  const n = d.num ? String(d.num).padStart(3, "0") : "";
  const statut = d.premium
    ? `<tr><td style="background:#F2B33D;border-radius:6px;padding:16px 20px"><p style="${N}margin:0;font-size:19px;font-weight:700;letter-spacing:.03em;color:#000;text-transform:uppercase">Tu es Premium : tes questions passent en premier</p><p style="${F}margin:6px 0 0;font-size:14px;line-height:1.5;color:#1d1d1f">Au moment du tri, les questions des membres Premium sont lues et choisies en priorité.</p></td></tr>`
    : `<tr><td style="background:#16161a;border:1px solid #2c2c2f;border-radius:6px;padding:16px 20px"><p style="${N}margin:0;font-size:19px;font-weight:700;letter-spacing:.03em;color:#fff;text-transform:uppercase">Membre n° ${esc(n)} · les 100 premiers</p><p style="${F}margin:6px 0 0;font-size:14px;line-height:1.5;color:#9a9aa0">Tu étais là dès le début. Cette interview, c'est d'abord pour vous.</p></td></tr>`;
  const regle = (t, s) => `<tr><td width="34" valign="top" style="padding:10px 0"><span style="${N}display:inline-block;width:24px;height:24px;border-radius:12px;background:#BC002D;color:#fff;font-size:14px;font-weight:700;line-height:24px;text-align:center">✓</span></td><td style="${F}padding:10px 0;font-size:15px;line-height:1.5;color:#D8D8DC"><b style="color:#fff">${t}</b><br>${s}</td></tr>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>${esc(sujet(it, d))}</title></head>
<body style="margin:0;padding:0;background:#e9e9ec">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9e9ec"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#0b0b0c;border-radius:6px;overflow:hidden">
<tr><td><a href="${lien}"><img src="${SITE}/img/news/interview-ryu-ito/lien.jpg?v=2" width="600" alt="Première interview FuryoGang : ${esc(it.auteur)}" style="width:100%;height:auto;display:block;border:0"></a></td></tr>
<tr><td style="padding:34px 36px 8px">
<p style="${F}margin:0;font-size:12.5px;font-weight:800;letter-spacing:.16em;color:#F2B33D;text-transform:uppercase">Réservé aux 100 premiers membres</p>
<p style="${N}margin:12px 0 0;font-size:38px;line-height:1.02;font-weight:700;color:#fff;text-transform:uppercase">Yo ${esc(d.pseudo)}, à toi de poser les questions</p>
<p style="${F}margin:18px 0 0;font-size:16px;line-height:1.6;color:#D8D8DC">Pour la toute première interview FuryoGang, <b style="color:#fff">${esc(it.auteur)}</b> (${esc(it.jp)}), la dessinatrice de <b style="color:#fff">${esc(it.serie)}</b>, répond au gang.</p>
<p style="${F}margin:14px 0 0;font-size:16px;line-height:1.6;color:#D8D8DC">Et ce n'est pas un journaliste qui pose les questions : c'est vous. Seuls les <b style="color:#fff">100 premiers membres</b> du site (et les Premium) y ont accès.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 0">${statut}</table>
<p style="${N}margin:28px 0 4px;font-size:21px;font-weight:700;letter-spacing:.02em;color:#fff;text-transform:uppercase">Comment ça marche</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${regle("3 questions au plus", "En français : on s'occupe de la traduction en japonais.")}
${regle("Jusqu'au " + esc(it.finTexte || "3 janvier") + " inclus", "Tu peux revenir modifier tes questions d'ici là.")}
${regle("Ton pseudo dans l'interview", "On regroupe les questions qui se ressemblent, on fait une sélection, et chaque question retenue est signée de son auteur.")}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 0"><tr><td align="center" style="background:#BC002D;border-radius:27px"><a href="${lien}" style="${F}display:block;padding:17px 0;color:#fff;font-size:16px;font-weight:800;text-decoration:none">Poser mes questions</a></td></tr></table>
<p style="${F}margin:14px 0 0;font-size:13px;line-height:1.5;color:#9a9aa0;text-align:center">Connecte-toi avec le compte Google de ton inscription : on sait déjà qui tu es, pas besoin de signer.</p>
<p style="${F}margin:26px 0 4px;font-size:14px;line-height:1.5;color:#9a9aa0;text-align:center">Interview publiée sur le site en ${esc(it.sortie)}.</p>
<p style="${N}margin:0 0 30px;font-size:18px;font-weight:700;letter-spacing:.04em;color:#fff;text-align:center;text-transform:uppercase">FuryoGang</p>
</td></tr>
<tr><td align="center" style="${F}background:#000;padding:20px 36px;font-size:12px;line-height:1.6;color:#6c6c72">Tu reçois cet e-mail parce que tu fais partie des 100 premiers membres de FuryoGang${d.premium ? " ou que tu es Premium" : ""}.<br><a href="${SITE}" style="color:#6c6c72">furyogang.com</a> · @FuryoGang</td></tr>
</table></td></tr></table></body></html>`;
}

export function texte(it, d) {
  return [`Yo ${d.pseudo},`, "",
    `Pour la toute première interview FuryoGang, ${it.auteur}, la dessinatrice de ${it.serie}, répond au gang. Et ce sont les 100 premiers membres (et les Premium) qui posent les questions.`,
    d.premium ? "Tu es Premium : tes questions passent en premier au moment du tri." : (d.num ? `Tu es le membre n° ${String(d.num).padStart(3, "0")}, tu fais partie des 100 premiers.` : ""), "",
    "- 3 questions au plus, en français (on traduit en japonais)",
    `- jusqu'au ${it.finTexte || "3 janvier"} inclus, modifiables d'ici là`,
    "- les questions retenues sont signées de ton pseudo", "",
    `Poser mes questions : ${SITE}/interview/${it.id}/`, "", "FuryoGang · " + SITE].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
}

async function envoyer(env, it, d, email) {
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "FuryoGang", email: env.MAIL_FROM || "contact@furyogang.com" }, to: [{ email, name: d.pseudo || undefined }],
      subject: sujet(it, d), htmlContent: html(it, d), textContent: texte(it, d), tags: ["interview-" + it.id] }),
  }).catch(() => null);
  if (!r) return { ok: false, error: "réseau" };
  const j = await r.json().catch(() => ({}));
  return r.ok ? { ok: true } : { ok: false, error: (j.message || "Brevo " + r.status).slice(0, 160) };
}

const lireEnvois = async (env, id) => { try { return JSON.parse((await env.STATS.get(cleEnvois(id))) || "{}"); } catch (e) { return {}; } };

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "réservé aux admins" }, 401);
  const url = new URL(request.url), it = INTERVIEWS[url.searchParams.get("id")];
  if (!it) return json({ error: "interview inconnue" }, 404);
  const ap = url.searchParams.get("apercu");
  if (ap) {
    const d = ap === "premium" ? { pseudo: "Pseudo", num: 142, premium: true } : { pseudo: "Pseudo", num: 37, premium: false };
    return new Response(html(it, d), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  const [liste, envois] = await Promise.all([destinataires(env), lireEnvois(env, it.id)]);
  return json({ ok: true, brevo: !!env.BREVO_API_KEY, envoyes: Object.keys(envois).length,
    destinataires: liste.map(d => ({ id: d.id, pseudo: d.pseudo, num: d.num, premium: d.premium, email: !!d.email, envoye: envois[d.id] || null })) });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "réservé aux admins" }, 401);
  if (!env.BREVO_API_KEY) return json({ error: "BREVO_API_KEY manquant" }, 503);
  const b = await request.json().catch(() => ({})), it = INTERVIEWS[b.id];
  if (!it) return json({ error: "interview inconnue" }, 404);
  if (b.test) {
    const u = await membre(request, env);
    if (!u || !u.e) return json({ error: "Connectez-vous avec Google pour recevoir le test." }, 400);
    const d = { pseudo: u.n || "Will", num: u.k || 1, premium: !!b.premium };
    const r = await envoyer(env, it, d, u.e);
    return r.ok ? json({ ok: true, a: u.e }) : json({ error: r.error }, 502);
  }
  if (!b.envoyer) return json({ error: "requête vide" }, 400);
  const [liste, envois] = await Promise.all([destinataires(env), lireEnvois(env, it.id)]);
  const reste = liste.filter(d => d.email && !envois[d.id]), lot = reste.slice(0, LOT), erreurs = [];
  for (const d of lot) {
    const r = await envoyer(env, it, d, d.email);
    if (r.ok) envois[d.id] = new Date().toISOString(); else erreurs.push({ pseudo: d.pseudo, error: r.error });
  }
  await env.STATS.put(cleEnvois(it.id), JSON.stringify(envois));
  return json({ ok: true, envoyes: lot.length - erreurs.length, erreurs, reste: Math.max(0, reste.length - lot.length + erreurs.length), fini: reste.length <= LOT || !!erreurs.length });
}
