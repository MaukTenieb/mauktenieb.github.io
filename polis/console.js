// Polis — console : planning (jour, semaine, mois, trois mois, liste), post-its, trajets libres, guidage GPS.
// S'appuie sur les outils exposés par polis.js (window.P).
{
const P = window.P, $ = P.$, esc = P.esc, garde = P.garde, hm = P.hm, ymd = P.ymd;
const I = p => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
const IC = { minuteur: ic('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'), corresp: ic('<path d="M4 7h13l-3-3M20 17H7l3 3"/>'), pied: ic('<circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M8 12l3-4 4 3 3 1"/>'), eclair: ic('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'), vent: ic('<path d="M3 8h11a3 3 0 1 0-3-3M3 16h15a3 3 0 1 1-3 3M3 12h8"/>'), plustard: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M17 3l4 4"/>'), haut: ic('<path d="M12 19V5M6 11l6-6 6 6"/>'), bas: ic('<path d="M12 5v14M6 13l6 6 6-6"/>'), goutte: ic('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>'),
  sec: ic('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/><path d="M5 5l14 14"/>'), nuage: ic('<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"/>'),
  lever: ic('<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 3v5M9 6l3-3 3 3"/>'), coucher: ic('<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 3v5M9 5l3 3 3-3"/>'),
  agenda: ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'), partir: ic('<circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M8 12l3-4 3 2 2 3M11 8l-1 5"/>'), cible: ic('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/>'), epingle: ic('<path d="M9 3h6l-1 6 4 3H6l4-3zM12 12v9"/>'), arrivee: ic('<path d="M5 21V4h10l-1 4h6v8H10l1-4H5"/>'), horsgps: ic('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>') };
const jourFr = (d, o) => d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', ...o });
const midi = k => new Date(k + 'T12:00:00');
const ajoute = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const lundi = d => { const x = new Date(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const minutes = h => { const [a, b] = (h || '0:0').split(':').map(Number); return a * 60 + b; };

/* ---------- En-tête : météo et soleil en une ligne ---------- */
function soljour() {
  const [n, la, lo] = P.LIEU, m = midi(ymd(new Date())), o = P.heures(m, la, lo), v = P.heures(ajoute(m, -1), la, lo);
  if (!o.lever) return '';
  const d = (o.lever[1] - o.lever[0]) / 6e4, dv = Math.round(d - (v.lever[1] - v.lever[0]) / 6e4);
  $('#soljour').innerHTML = `<span>${I('<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v4M9 7l3-3 3 3"/>')} lever ${esc(hm(o.lever[0]))}</span><span>${I('<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v4M9 5l3 3 3-3"/>')} coucher ${esc(hm(o.lever[1]))}</span><span>${Math.floor(d / 60)} h ${String(Math.round(d % 60)).padStart(2, '0')} de jour (${dv >= 0 ? '+' : '−'}${Math.abs(dv)} min)</span>`;
  return `lever ${hm(o.lever[0])} · coucher ${hm(o.lever[1])}`;
}
addEventListener('polis-meteo', () => soljour());
soljour();

/* ---------- Insert Koin : une figure de la Fauna à chaque ouverture ---------- */
{ const F = ['aube', 'auvergne', 'c7h5n3o6', 'cadaver_synod', 'croisiere_noire', 'dogxim', 'grand_colonel', 'hatra_loves', 'honey_buzzard', 'maiden_call', 'malika', 'naphta', 'plague_of_justinian', 'poisoned_well', 'silent_pact', 'truce', 'tsui_pen', 'unkle_maukie'];
  const tire = () => { const k = F[Math.floor(Math.random() * F.length)].replace(/_/g, ''), im = $('#ik-fig'); im.classList.remove('vu', 'tourne'); $('#ik-tour')?.remove();
    im.onload = () => { im.classList.add('vu');
      /* rotation lente : bande de 90 vues (une tous les 4°), chargée après l'image fixe */
      const t = new Image(); t.onload = () => { if (!im.src.endsWith(`fig/${k}.webp`)) return; const d = document.createElement('i'); d.id = 'ik-tour'; d.setAttribute('aria-hidden', 'true');
        d.style.backgroundImage = `url(fig/tour-${k}.webp)`; d.style.aspectRatio = `${t.naturalWidth / 90} / ${t.naturalHeight}`; im.after(d); im.classList.add('tourne'); }; t.src = `fig/tour-${k}.webp`; };
    im.src = `fig/${k}.webp`; };
  tire(); document.addEventListener('visibilitychange', () => { if (!document.hidden) tire(); }); }

/* ---------- Planning ---------- */
let CV = garde('cal-vue') || (innerWidth < 600 ? 'mois' : 'semaine'), CD = new Date();
function items(de, a) {
  const l = [];
  for (const e of [...P.EV, ...P.EXT]) for (const k of P.occurrences(e, de, a)) l.push({ e, k, h: e.h || '', h2: (!e.d2 || e.d2 === e.d) ? e.h2 || '' : '' });
  return l.sort((x, y) => (x.k + (x.h || '00:00')).localeCompare(y.k + (y.h || '00:00')));
}
const puce = it => `<button class="evt${it.e.src ? ' ext' : ''}" data-ev="${esc(it.e.id)}" data-k="${esc(it.k)}">${it.h ? `<b>${esc(it.h)}</b> ` : ''}${P.marque(it.e)}${esc(it.e.t || 'Sans titre')}</button>`;
function grilleHeures(jours) {
  const auj = ymd(new Date()), de = ymd(jours[0]), a = ymd(jours[jours.length - 1]), tous = items(de, a), H = 44;
  const tete = jours.map(d => { const k = ymd(d); return `<div class="g-tete${k === auj ? ' auj' : ''}"><span>${esc(jourFr(d, { weekday: 'short' }))}</span><b>${d.getDate()}</b></div>`; }).join('');
  const journee = jours.map(d => `<div class="g-jour">${tous.filter(x => x.k === ymd(d) && !x.h).map(puce).join('')}</div>`).join('');
  const cols = jours.map(d => {
    const k = ymd(d), l = tous.filter(x => x.k === k && x.h), voies = [];
    const pos = l.map(x => { const s = minutes(x.h), f = Math.max(s + 30, x.h2 ? minutes(x.h2) : s + 60); let v = voies.findIndex(e => e <= s); if (v < 0) { v = voies.length; voies.push(0); } voies[v] = f; return { x, s, f, v }; });
    const n = Math.max(1, voies.length);
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
    return `<div class="g-col" data-k="${k}">${k === auj ? `<div class="g-now" style="top:${(now.getHours() * 60 + now.getMinutes()) / 60 * H}px"></div>` : ''}${pos.map(({ x, s, f, v }) =>
      `<button class="g-evt${x.e.src ? ' ext' : ''}" data-ev="${esc(x.e.id)}" data-k="${esc(x.k)}" style="top:${s / 60 * H}px;height:${Math.max(22, (f - s) / 60 * H - 2)}px;left:${v / n * 100}%;width:${100 / n}%"><b>${esc(x.h)}</b> ${P.marque(x.e)}${esc(x.e.t || '')}${x.e.l ? `<small>${esc(x.e.l)}</small>` : ''}</button>`).join('')}</div>`;
  }).join('');
  const heures = Array.from({ length: 24 }, (_, h) => `<div class="g-h" style="top:${h * H}px">${h ? h + ' h' : ''}</div>`).join('');
  return `<div class="grille-h" style="--n:${jours.length}"><div class="g-coin"></div>${tete}<div class="g-coin"></div>${journee}
    <div class="g-corps" id="g-corps"><div class="g-axe">${heures}</div>${cols}</div></div>`;
}
function moisHtml(d, mini) {
  const p = new Date(d.getFullYear(), d.getMonth(), 1), debut = lundi(p), auj = ymd(new Date()), m = d.getMonth();
  const fin = ajoute(debut, 41), tous = items(ymd(debut), ymd(fin));
  const noms = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(x => `<div class="m-nom">${mini ? x[0] : x}</div>`).join('');
  let cases = '';
  for (let i = 0; i < 42; i++) {
    const x = ajoute(debut, i), k = ymd(x), l = tous.filter(y => y.k === k);
    cases += `<div class="m-case${x.getMonth() !== m ? ' hors' : ''}${k === auj ? ' auj' : ''}" data-jour="${k}" role="button" tabindex="0" aria-label="${esc(jourFr(x, { weekday: 'long', day: 'numeric', month: 'long' }))}${l.length ? ', ' + l.length + ' rendez-vous' : ''}">
      <span class="m-num">${x.getDate()}</span>${mini ? (l.length ? `<i class="m-pt"></i>` : '') : l.slice(0, 3).map(puce).join('') + (l.length > 3 ? `<span class="m-plus">+${l.length - 3}</span>` : '')}</div>`;
  }
  return `<div class="mois${mini ? ' mini-m' : ''}">${mini ? `<h3>${esc(jourFr(p, { month: 'long', year: 'numeric' }))}</h3>` : ''}<div class="m-grille">${noms}${cases}</div></div>`;
}
function planning() {
  document.querySelectorAll('[data-cv]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cv === CV));
  let t = '', html = '';
  if (CV === 'jour') { t = jourFr(CD, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); html = grilleHeures([CD]); }
  else if (CV === 'semaine') { const l = lundi(CD), j = Array.from({ length: 7 }, (_, i) => ajoute(l, i)); t = `${jourFr(j[0], { day: 'numeric', month: 'short' })} – ${jourFr(j[6], { day: 'numeric', month: 'short', year: 'numeric' })}`; html = grilleHeures(j); }
  else if (CV === 'mois') { t = jourFr(CD, { month: 'long', year: 'numeric' }); html = moisHtml(CD); }
  else if (CV === 'trimestre') { const m = [0, 1, 2].map(i => new Date(CD.getFullYear(), CD.getMonth() + i, 15)); t = `${jourFr(m[0], { month: 'short' })} – ${jourFr(m[2], { month: 'short', year: 'numeric' })}`; html = `<div class="trim">${m.map(x => moisHtml(x, true)).join('')}</div>`; }
  else {
    const de = ymd(CD), a = ymd(ajoute(CD, 90)), l = items(de, a), par = new Map();
    for (const x of l) { if (!par.has(x.k)) par.set(x.k, []); par.get(x.k).push(x); }
    t = 'À partir du ' + jourFr(CD, { day: 'numeric', month: 'long' });
    html = [...par].map(([k, v]) => `<h3 class="jour">${esc(jourFr(midi(k), { weekday: 'long', day: 'numeric', month: 'long' }))}</h3><ul class="liste-p">${v.map(x => `<li>${puce(x)}${x.e.l ? `<small>${esc(x.e.l)}</small>` : ''}</li>`).join('')}</ul>`).join('') || '<p class="vide">Planning libre sur les trois mois à venir.</p>';
  }
  $('#cal-t').textContent = t.charAt(0).toUpperCase() + t.slice(1); $('#cal').innerHTML = html;
  const c = $('#g-corps'); if (c) { const h = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' })).getHours(); c.scrollTop = 44 * Math.max(0, Math.min(h - 2, 14)); }
}
const pas = s => { const n = { jour: 1, semaine: 7, liste: 30 }[CV]; if (n) CD = ajoute(CD, n * s); else CD = new Date(CD.getFullYear(), CD.getMonth() + (CV === 'trimestre' ? 3 : 1) * s, 1); planning(); };
$('#cal-prec').onclick = () => pas(-1); $('#cal-suiv').onclick = () => pas(1);
$('#cal-auj').onclick = () => { CD = new Date(); planning(); };
document.querySelectorAll('[data-cv]').forEach(b => b.onclick = () => { CV = b.dataset.cv; garde('cal-vue', CV); planning(); });
$('#cal-ajout').onclick = () => { const h = (new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' })).getHours() + 1) % 24; P.editer(null, { d: ymd(CD), h: String(h).padStart(2, '0') + ':00' }); };
$('#cal').addEventListener('click', e => {
  const ev = e.target.closest('[data-ev]');
  if (ev) { const o = P.EV.find(x => x.id === ev.dataset.ev); if (o) P.editer(o); else { const x = P.EXT.find(y => y.id === ev.dataset.ev); if (x) P.toast(`${x.t || ''}${x.l ? ' · ' + x.l : ''} (calendrier externe)`); } return; }
  const j = e.target.closest('[data-jour]'); if (j) { CD = midi(j.dataset.jour); CV = 'jour'; planning(); return; }
  const col = e.target.closest('.g-col'); if (col) { const r = col.getBoundingClientRect(), m = Math.floor((e.clientY - r.top) / 44 * 2) * 30; P.editer(null, { d: col.dataset.k, h: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }); }
});
$('#cal').addEventListener('keydown', e => { const j = e.target.closest('[data-jour]'); if (j && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); j.click(); } });
addEventListener('polis-agenda', () => { if (!$('#planning').hidden) planning(); });
addEventListener('polis-vue', e => { if (e.detail === 'planning') planning(); if (e.detail === 'postits') notes(); });
let x0 = null; $('#cal').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
$('#cal').addEventListener('touchend', e => { if (x0 == null) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 70 && !e.target.closest('.g-corps')) pas(d < 0 ? 1 : -1); x0 = null; }, { passive: true });

/* ---------- Post-its ---------- */
const COUL = [['jaune', 'Jaune'], ['rose', 'Rose'], ['vert', 'Vert'], ['bleu', 'Bleu'], ['lilas', 'Lilas'], ['gris', 'Gris']];
let NOTES = garde('notes') || [], couleur = 'jaune';
const sauver = () => garde('notes', NOTES);
$('#pi-c').innerHTML = COUL.map(([c, n]) => `<button type="button" class="pastille c-${c}" data-c="${c}" role="radio" aria-checked="${c === couleur}" aria-label="${n}"></button>`).join('');
$('#pi-c').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; couleur = b.dataset.c; $('#pi-c').querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-checked', x === b)); };
const carte = n => `<article class="pi c-${esc(n.c)}${(n.t || '').length > 140 ? ' long' : ''}" data-n="${esc(n.id)}">
  <div class="n-t" tabindex="0" role="button" aria-label="Modifier la note">${esc(n.t)}</div>
  <div class="n-act"><button class="n-pin" aria-pressed="${!!n.pin}" aria-label="${n.pin ? 'Désépingler' : 'Épingler'}">${I('<path d="M9 3h6l-1 6 4 3H6l4-3zM12 12v9"/>')}</button>
  <button class="n-c" aria-label="Changer la couleur">${I('<circle cx="12" cy="12" r="8"/>')}</button>
  <button class="n-sup" aria-label="Supprimer">${I('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>')}</button></div></article>`;
function notes() {
  const q = P.sansAccent($('#pi-q').value.trim()), tri = (a, b) => (!!b.pin - !!a.pin) || (b.ts || 0) - (a.ts || 0);
  const l = NOTES.filter(n => !q || P.sansAccent(n.t).includes(q)).sort(tri);
  $('#notes').innerHTML = l.map(carte).join('') || `<p class="vide" aria-label="${q ? 'Zéro note pour cette recherche' : 'Tableau vierge'}">${I(q ? '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6"/>' : '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>')}</p>`;
  const p = NOTES.filter(n => n.pin).sort(tri);
  $('#notes-pin').innerHTML = p.slice(0, 6).map(n => `<span class="db-pi c-${esc(n.c)}">${esc(n.t)}</span>`).join('');
  $('#notes-pin').hidden = !p.length;
}
$('#pi-f').onsubmit = e => { e.preventDefault(); const t = $('#pi-t').value.trim(); if (!t) return; NOTES.push({ id: Date.now().toString(36), t, c: couleur, pin: false, ts: Date.now() }); sauver(); $('#pi-t').value = ''; notes(); };
$('#pi-t').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#pi-f').requestSubmit(); });
$('#pi-q').oninput = notes;
/* Fiches venues d'autres rubriques (DuoRhogo) */
addEventListener('polis-note', e => { const t = String(e.detail?.t || '').slice(0, 20000); if (!t) return; NOTES.push({ id: Date.now().toString(36), t, c: e.detail.c || 'jaune', pin: false, ts: Date.now() }); sauver(); notes(); });
function actionNote(e) {
  const a = e.target.closest('article[data-n]'); if (!a) return; const n = NOTES.find(x => x.id === a.dataset.n); if (!n) return;
  if (e.target.closest('.n-pin')) { n.pin = !n.pin; sauver(); notes(); return; }
  if (e.target.closest('.n-c')) { n.c = COUL[(COUL.findIndex(c => c[0] === n.c) + 1) % COUL.length][0]; sauver(); notes(); return; }
  if (e.target.closest('.n-sup')) { NOTES = NOTES.filter(x => x !== n); sauver(); notes(); P.toast('Note supprimée', () => { NOTES.push(n); sauver(); notes(); }); return; }
  const t = e.target.closest('.n-t'); if (t && !t.isContentEditable) {
    t.contentEditable = 'plaintext-only'; t.focus(); getSelection().selectAllChildren(t); getSelection().collapseToEnd();
    t.onblur = () => { const v = t.innerText.trim(); t.contentEditable = 'false'; if (v && v !== n.t) { n.t = v; n.ts = Date.now(); sauver(); } notes(); };
  }
}
$('#notes').addEventListener('click', actionNote);
for (const z of ['#notes']) $(z).addEventListener('keydown', e => { const t = e.target.closest('.n-t'); if (t && !t.isContentEditable && e.key === 'Enter') { e.preventDefault(); t.click(); } if (t && t.isContentEditable && e.key === 'Escape') t.blur(); });
notes();

/* ---------- Trajets libres ---------- */
const TR = { de: null, a: null };
let ICI_T = null;
let champ = null, tSugg = null, quand = 'now';
async function suggestions(txt) {
  const [t, b] = await Promise.all([
    fetch(`https://api.transitous.org/api/v1/geocode?text=${encodeURIComponent(txt)}&language=fr&place=43.6045,1.444`).then(r => r.json()).catch(() => []),
    fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(txt)}&lat=43.6045&lon=1.444&limit=4&autocomplete=1`).then(r => r.json()).then(r => r.features || []).catch(() => [])]);
  const l = [...t.slice(0, 5).map(x => ({ n: x.name, s: [x.type === 'STOP' ? 'Arrêt' : '', ...(x.areas || []).filter(a => a.default || a.matched).map(a => a.name)].filter(Boolean).slice(0, 2).join(' · '), lat: x.lat, lon: x.lon })),
    ...b.map(f => ({ n: f.properties.name, s: f.properties.postcode + ' ' + f.properties.city, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }))];
  const vu = new Set(); return l.filter(x => { const k = P.sansAccent(x.n) + Math.round(x.lat * 500); if (vu.has(k)) return false; vu.add(k); return true; }).slice(0, 7);
}
const RECENTS = () => garde('trajets-recents') || [];
function sugg(l) {
  $('#tr-sugg').innerHTML = l.map((x, i) => `<li><button type="button" data-i="${i}"><b>${esc(x.n)}</b><small>${esc(x.s || '')}</small></button></li>`).join('');
  $('#tr-sugg').hidden = !l.length; $('#tr-sugg')._l = l;
}
for (const id of ['tr-de', 'tr-a']) {
  const f = $('#' + id);
  f.addEventListener('focus', () => { champ = id; if (!f.value) sugg((id === 'tr-de' ? [{ n: 'Ma position', s: 'GPS', pos: 1 }] : []).concat(RECENTS().map(r => ({ ...r, s: 'Récent' })))); });
  f.addEventListener('input', () => { TR[id === 'tr-de' ? 'de' : 'a'] = null; clearTimeout(tSugg); const v = f.value.trim(); if (v.length < 3) { sugg([]); return; } tSugg = setTimeout(async () => sugg(await suggestions(v)), 280); });
}
$('#tr-sugg').addEventListener('click', e => {
  const b = e.target.closest('[data-i]'); if (!b) return; const x = $('#tr-sugg')._l[+b.dataset.i], k = champ === 'tr-de' ? 'de' : 'a';
  TR[k] = x.pos ? null : x; $('#' + champ).value = x.pos ? '' : x.n; sugg([]);
  if (k === 'a' && TR.a) $('#tr-f').requestSubmit();
});
document.addEventListener('click', e => { if (!e.target.closest('.tr-f')) sugg([]); });
$('#tr-inv').onclick = () => { [TR.de, TR.a] = [TR.a, TR.de]; const v = $('#tr-de').value; $('#tr-de').value = $('#tr-a').value; $('#tr-a').value = v; };
$('#tr-mode').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; quand = b.dataset.q; $('#tr-mode').querySelectorAll('[data-q]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#tr-t').hidden = quand === 'now';
  if (!$('#tr-t').value) { const d = new Date(Date.now() + 36e5 - new Date().getTimezoneOffset() * 6e4); $('#tr-t').value = d.toISOString().slice(0, 16); } };
document.querySelectorAll('#tr-modes .pm').forEach(i => { i.outerHTML = window.P2.picto(i.dataset.p); });
$('#tr-modes').onclick = e => { const b = e.target.closest('[data-m]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); };
async function lieu(txt, deja) { if (deja) return deja; return txt ? await P.geocoder(txt) : null; }
async function chercher(plusTard) {
  const res = $('#tr-res'); res.innerHTML = `<p class="vide pouls" aria-label="Calcul des trajets">${IC.partir}</p>`;
  const a = await lieu($('#tr-a').value.trim(), TR.a); if (!a) { res.innerHTML = '<p class="vide">Destination introuvable : précise l\'adresse ou le lieu.</p>'; return; }
  let d = $('#tr-de').value.trim() ? await lieu($('#tr-de').value.trim(), TR.de) : null, viaGps = false, acc;
  if (!d) { const p = (ICI_T && Date.now() - ICI_T.t < 12e4) ? ICI_T.c : await new Promise(ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(x => ok(x.coords), () => ok(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }) : ok(null));
    if (p) { d = { lat: p.latitude, lon: p.longitude, n: 'Ma position' }; viaGps = true; acc = p.accuracy; }
    else { res.innerHTML = `<p class="iti-err" aria-label="Position GPS indisponible : indique le départ">${IC.horsgps}</p>`; $('#tr-de').focus(); return; } }
  const modes = [...document.querySelectorAll('#tr-modes [aria-pressed="true"]')].map(b => b.dataset.m);
  const t = plusTard || (quand === 'now' ? new Date() : new Date($('#tr-t').value));
  const q = new URLSearchParams({ fromPlace: d.lat + ',' + d.lon, toPlace: a.lat + ',' + a.lon, time: t.toISOString(), arriveBy: String(quand === 'arr' && !plusTard), language: 'fr', detailedTransfers: 'true', searchWindow: '3600', transitModes: modes.join(',') || 'TRANSIT' });
  let r, err = '';
  for (const essai of [q, (() => { const q2 = new URLSearchParams(q); q2.delete('transitModes'); q2.set('searchWindow', '1800'); return q2; })()]) {
    try { const x = await fetch('https://api.transitous.org/api/v6/plan?' + essai); if (!x.ok) { err = x.status + ' ' + (await x.text()).slice(0, 160); continue; } r = await x.json(); break; } catch (e) { err = String(e); } }
  if (!r) { res.innerHTML = `<p class="iti-err" data-err="${esc(err)}" aria-label="Calcul injoignable">${IC.horsgps}</p>`; return; }
  const l = [...(r.itineraries || []), ...(r.direct || [])].filter(i => i.legs?.length);
  if (quand === 'arr' && !plusTard) { const lim = t.getTime() + 6e4; for (let n = l.length - 1; n >= 0; n--) if (Date.parse(l[n].endTime) > lim) l.splice(n, 1); }
  if (!l.length) { res.innerHTML = '<p class="vide">Zéro trajet en transports en commun pour cet horaire.</p>'; return; }
  const rec = RECENTS().filter(x => x.n !== a.n); rec.unshift({ n: a.n, lat: a.lat, lon: a.lon }); garde('trajets-recents', rec.slice(0, 6)); recents();
  const met = await P.pluie(d.lat, d.lon);
  const dur = i => i.duration, walk = P.marche;
  l.sort(quand === 'arr' ? (x, y) => Date.parse(y.startTime) - Date.parse(x.startTime) : (x, y) => Date.parse(x.endTime) - Date.parse(y.endTime));
  const best = l.reduce((m, i) => dur(i) < dur(m) ? i : m), moinsC = l.reduce((m, i) => i.transfers < m.transfers ? i : m), moinsM = l.reduce((m, i) => walk(i) < walk(m) ? i : m);
  l.splice(6);
  for (const key of [...P.TRAJETS.keys()]) if (key.startsWith('libre|')) P.TRAJETS.delete(key);
  const epi = EPI().some(x => x.n === a.n);
  res.innerHTML = `<div class="tr-tete"><span>${esc(d.n)} → ${esc(a.n)}</span><button type="button" class="ico" id="tr-epi" aria-pressed="${epi}" aria-label="Épingler ce trajet">${IC.epingle}</button></div>` + l.map((i, n) => {
    const cle = 'libre|' + n, dep = Date.parse(i.startTime), arr = Date.parse(i.endTime), dans = Math.round((dep - Date.now()) / 6e4);
    P.TRAJETS.set(cle, { t: Date.now(), it: i, dest: a, orig: d, gps: viaGps, acc, arrivee: arr, ciel: P.ciel(met, dep, arr) });
    const marques = [i === best && ['eclair', 'Le plus rapide'], i === moinsC && l.length > 1 && i !== best && ['corresp', 'Moins de correspondances'], i === moinsM && l.length > 1 && i !== best && i !== moinsC && ['pied', 'Moins de marche']].filter(Boolean);
    const legs = i.legs.filter(g => !(g.mode === 'WALK' && g.duration < 60));
    const c = P.ciel(met, dep, arr);
    return `<button class="option" data-cle="${cle}"><span class="o-l1"><b>${esc(hm(dep))} → ${esc(hm(arr))}</b><span class="o-dur">${Math.round(i.duration / 60)} min</span></span>
      <span class="iti-l2">${legs.map(P.pastilleLeg).join('<span class="sep">›</span>')}</span>
      <span class="o-l3">${dans > 0 ? `<span class="oi" aria-label="Départ dans ${dans} min">${IC.minuteur}${dans}′</span>` : ''}<span class="oi" aria-label="${i.transfers} correspondance(s)">${IC.corresp}${i.transfers}</span><span class="oi" aria-label="${Math.round(walk(i) / 60)} min à pied">${IC.pied}${Math.round(walk(i) / 60)}′</span>${i.legs.some(g => g.realTime) ? '<i class="rt-pt" aria-label="Temps réel"></i>' : ''}${marques.map(([k, m]) => `<em class="oi" aria-label="${m}">${IC[k]}</em>`).join('')}</span>
      ${c && (c.mm >= .2 || c.raf >= 55) ? `<span class="iti-met">${c.mm >= .2 ? `<span class="oi" aria-label="Pluie">${IC.goutte}${P.nf(c.mm)} mm/h</span>` : ''}${c.raf >= 55 ? `<span class="oi" aria-label="Rafales">${IC.vent}${Math.round(c.raf)} km/h</span>` : ''}</span>` : ''}</button>`;
  }).join('') + `<button class="btn tard ico" id="tr-tard" aria-label="Trajets plus tard">${IC.plustard}</button>`;
  $('#tr-tard').onclick = () => chercher(new Date(Date.parse(l[l.length - 1].startTime) + 6e4));
  $('#tr-epi').onclick = () => $('#tr-epi').setAttribute('aria-pressed', epingle(a));
  await gps('tr-carte', 'tr-ou', true); tracer('tr-carte', P.TRAJETS.get('libre|0')); $('#tr-res .option')?.setAttribute('aria-current', 'true');
}
$('#tr-f').onsubmit = e => { e.preventDefault(); sugg([]); chercher(); };
$('#tr-res').addEventListener('click', e => { const b = e.target.closest('[data-cle]'); if (!b) return; tracer('tr-carte', P.TRAJETS.get(b.dataset.cle)); document.querySelectorAll('#tr-res .option').forEach(o => o.setAttribute('aria-current', o === b)); P.detail(b.dataset.cle); });
const EPI = () => garde('trajets-epingles') || [];
function recents() {}
$('#aller-f').onsubmit = e => { e.preventDefault(); const v = $('#aller').value.trim(); if (!v) return; TR.a = null; $('#tr-a').value = v; $('#aller').value = ''; location.hash = 'trajet'; chercher(); };
function epingle(a) { const l = EPI(), i = l.findIndex(x => x.n === a.n); if (i >= 0) l.splice(i, 1); else l.unshift({ n: a.n, lat: a.lat, lon: a.lon }); garde('trajets-epingles', l.slice(0, 6)); tuileEpi(true); return i < 0; }
const EPI_C = {};
async function tuileEpi(force) {
  const l = EPI(), z = $('#t-epi'); z.hidden = !l.length; if (!l.length) return;
  const ici = ICI_T && Date.now() - ICI_T.t < 3e5 ? ICI_T.c : null;
  z.innerHTML = l.map((x, i) => `<button class="epi" data-epi="${i}" aria-label="Trajet vers ${esc(x.n)}">${IC.epingle}<span class="epi-n">${esc(x.n)}</span><span class="epi-r" id="epi-${i}">${ici ? '<i class="pouls">…</i>' : IC.horsgps}</span></button>`).join('');
  if (!ici) return;
  await Promise.all(l.map(async (x, i) => {
    const cle = x.n + Math.round(ici.latitude * 300) + Math.round(ici.longitude * 300);
    let it = EPI_C[cle]?.it;
    if (force || !it || Date.now() - EPI_C[cle].t > 6e5 || Date.parse(it.startTime) < Date.now()) {
      try { const q = new URLSearchParams({ fromPlace: ici.latitude + ',' + ici.longitude, toPlace: x.lat + ',' + x.lon, time: new Date().toISOString(), language: 'fr', detailedTransfers: 'true' });
        const r = await (await fetch('https://api.transitous.org/api/v6/plan?' + q)).json();
        it = [...(r.itineraries || []), ...(r.direct || [])].filter(t => Date.parse(t.startTime) >= Date.now() - 6e4).sort((a, b) => Date.parse(a.endTime) - Date.parse(b.endTime))[0];
        EPI_C[cle] = { t: Date.now(), it }; } catch (e) {} }
    const n = document.getElementById('epi-' + i); if (!n) return;
    if (!it) { n.innerHTML = IC.horsgps; return; }
    const legs = it.legs.filter(g => !(g.mode === 'WALK' && g.duration < 60));
    n.innerHTML = `<span class="w-c w-dep">${IC.partir}<b>${esc(hm(Date.parse(it.startTime)))}</b></span><span class="iti-l2">${legs.map(P.pastilleLeg).join('')}</span><span class="w-c">${IC.arrivee}${esc(hm(Date.parse(it.endTime)))}</span>`;
  }));
}
$('#t-epi').addEventListener('click', e => { const b = e.target.closest('[data-epi]'); if (!b) return; const x = EPI()[+b.dataset.epi]; TR.a = x; $('#tr-a').value = x.n; location.hash = 'trajet'; chercher(); });

/* ---------- Guidage GPS en temps réel ---------- */
let G = null;
function finLeg(l) { return [l.to.lat, l.to.lon]; }
function distLigne(p, pts) { let m = Infinity; for (const q of pts) m = Math.min(m, P.dist(p, q)); return m * 1000; }
async function guider() {
  const r = P.courant; if (!r || !r.it) return; arreter();
  G = { r, i: 0, hors: 0, lock: null, marq: null, suivre: true };
  try { G.lock = await navigator.wakeLock?.request('screen'); } catch (e) {}
  $('#guider').setAttribute('aria-pressed', 'true'); $('#dlg-iti').classList.add('guidage');
  let pan = $('#guide'); if (!pan) { pan = document.createElement('div'); pan.id = 'guide'; pan.setAttribute('aria-live', 'polite'); $('#iti-carte').after(pan); }
  P.carte?.on('dragstart', () => { if (G) G.suivre = false; });
  G.id = navigator.geolocation?.watchPosition(maj, () => { pan.innerHTML = '<p class="g-ins">Position GPS indisponible : autorise la localisation.</p>'; }, { enableHighAccuracy: true, maximumAge: 2000 });
  afficher(null);
}
function arreter() {
  if (!G) return; if (G.id != null) navigator.geolocation.clearWatch(G.id); G.lock?.release?.(); G.marq?.remove();
  $('#guide')?.remove(); $('#guider').setAttribute('aria-pressed', 'false'); $('#dlg-iti').classList.remove('guidage'); G = null;
}
function afficher(p) {
  const legs = G.r.it.legs, l = legs[G.i], fin = Date.parse(G.r.it.endTime), suiv = legs[G.i + 1];
  const GI = P.GI;
  if (!l) { $('#guide').innerHTML = `<p class="g-ins" aria-label="Arrivée">${GI.drapeau} ${esc(G.r.dest.n)}</p>`; return; }
  const d = p ? Math.round(P.dist(p, finLeg(l)) * 1000) : null, reste = Math.max(0, Math.round((Date.parse(l.endTime) - Date.now()) / 6e4));
  const ins = l.mode === 'WALK' ? `${P.pictoLeg('WALK')} ${GI.fleche} ${esc(l.to.name === 'END' ? G.r.dest.n : l.to.name)}`
    : `${P.pastilleLeg(l)} ${GI.fleche} ${esc(l.headsign || '')} <span class="g-desc" aria-label="Descendre à">${GI.descente}<b>${esc(l.to.name)}</b></span>`;
  const avant = Math.round((Date.parse(l.startTime) - Date.now()) / 6e4);
  const att = avant > 0 ? `<span aria-label="Départ">${GI.horloge}${esc(hm(Date.parse(l.startTime)))}</span> <span aria-label="Dans">${GI.minuteur}${avant}′</span>${l.mode === 'WALK' ? '' : ` <small>${esc(l.from.name)}${l.from.track ? ` ${GI.voie}${esc(l.from.track)}` : ''}</small>`}` : '';
  $('#guide').innerHTML = `<p class="g-ins">${ins}</p><p class="g-det">${att || `${d != null ? `<span aria-label="Distance">${P.distTxt(d)}</span> ` : ''}<span aria-label="Temps restant">${GI.minuteur}${reste}′</span>`}</p>
    <p class="g-fin"><span aria-label="Arrivée prévue">${GI.drapeau}${esc(hm(fin))}</span>${suiv ? ` <span aria-label="Ensuite">›</span> ${suiv.mode === 'WALK' ? `${P.pictoLeg('WALK')}${Math.round(suiv.duration / 60)}′` : `${P.pastilleLeg(suiv)} ${GI.fleche} ${esc(suiv.to.name)}`}` : ''}</p>`;
}
async function maj(pos) {
  if (!G) return; const p = [pos.coords.latitude, pos.coords.longitude], legs = G.r.it.legs, carteL = P.carte;
  if (carteL && window.L) { if (!G.marq) G.marq = L.circleMarker(p, { radius: 10, color: '#fff', weight: 3, fillColor: '#1f5f6b', fillOpacity: 1 }).addTo(carteL); else G.marq.setLatLng(p); if (G.suivre) carteL.setView(p, Math.max(carteL.getZoom(), 16), { animate: true }); }
  let l = legs[G.i];
  while (l && (P.dist(p, finLeg(l)) * 1000 < (l.mode === 'WALK' ? 30 : 120) || Date.parse(l.endTime) < Date.now() - 12e4 && l.mode !== 'WALK')) { G.i++; l = legs[G.i]; navigator.vibrate?.(80); }
  if (l && l.mode === 'WALK' && l.legGeometry?.points) {
    const pts = P.polyligne(l.legGeometry.points, l.legGeometry.precision);
    G.hors = distLigne(p, pts) > 120 && pos.coords.accuracy < 60 ? G.hors + 1 : 0;
    if (G.hors >= 3) { G.hors = 0; await recalcul(p); return; }
  }
  afficher(p);
}
async function recalcul(p) {
  $('#guide').innerHTML = `<p class="g-ins pouls" aria-label="Hors trajet, nouveau calcul">${P.GI.recalc}</p>`;
  const a = G.r.dest, q = new URLSearchParams({ fromPlace: p.join(','), toPlace: a.lat + ',' + a.lon, time: new Date().toISOString(), language: 'fr', detailedTransfers: 'true' });
  try { const r = await (await fetch('https://api.transitous.org/api/v6/plan?' + q)).json(); const l = [...(r.itineraries || []), ...(r.direct || [])].sort((x, y) => Date.parse(x.endTime) - Date.parse(y.endTime));
    if (l[0]) { const cle = 'guidage|' + Date.now(); P.TRAJETS.set(cle, { ...G.r, it: l[0], orig: { lat: p[0], lon: p[1] }, gps: true }); const g = G; arreter(); await P.detail(cle); guider(); } }
  catch (e) { afficher(p); }
}
$('#guider').onclick = () => G ? arreter() : guider();
$('#dlg-iti').addEventListener('close', arreter);
document.addEventListener('visibilitychange', async () => { if (G && !document.hidden && !G.lock) try { G.lock = await navigator.wakeLock?.request('screen'); } catch (e) {} });

/* ---------- Vue générale : carte GPS en direct et données ---------- */
const P2 = window.P2;
function tuileCiel(d) {
  const { c, a } = d, h = a.hourly, [, la, lo] = P.LIEU, o = P.heures(midi(ymd(new Date())), la, lo), svg = document.querySelector('#maint .maint svg')?.outerHTML || '';
  const tA = x => { const k = h.time.findIndex(t => new Date(t + ':00').getTime() + 18e5 > x); return k < 0 ? null : Math.round(h.temperature_2m[k]); };
  const i0 = Math.max(0, h.time.findIndex(t => t >= c.time.slice(0, 13))), pl = h.precipitation.slice(i0, i0 + 3).reduce((s, v) => s + v, 0);
  $('#t-ciel').innerHTML = `<span class="w-ico">${svg}</span><b class="w-t" aria-label="Température">${Math.round(c.temperature_2m)}°</b>
    <span class="w-c" aria-label="Précipitations sur trois heures">${IC.goutte}${P.nf(pl)} mm</span><span class="w-c" aria-label="Couverture nuageuse">${IC.nuage}${c.cloud_cover} %</span>
    ${o.lever ? `<span class="w-c w-sol" aria-label="Lever">${IC.lever}${esc(hm(o.lever[0]))}<b>${tA(+o.lever[0]) ?? ''}°</b></span><span class="w-c w-sol" aria-label="Coucher">${IC.coucher}${esc(hm(o.lever[1]))}<b>${tA(+o.lever[1]) ?? ''}°</b></span>` : ''}`;
}
addEventListener('polis-meteo', e => tuileCiel(e.detail));
if (window.METEO_C?.a) tuileCiel(window.METEO_C);

// Prochain rendez-vous et son itinéraire
let RDV = null;
async function tuileRdv() {
  const now = Date.now(), fin = now + 14 * 864e5, l = [];
  for (const e of [...P.EV, ...P.EXT]) for (const k of P.occurrences(e, ymd(new Date()), ymd(new Date(fin)))) { const t = e.h ? P.dateParis(k, e.h) : P.dateParis(k, '23:59'); if (t > now) l.push([e, t, k]); }
  l.sort((a, b) => a[1] - b[1]); RDV = l[0] || null;
  if (!RDV) { $('#t-rdv').innerHTML = `<span class="w-c">${IC.agenda}</span>`; carteRdv(); return; }
  const ligne = ([e, t, k]) => { const jour = k === ymd(new Date()) ? '' : jourFr(midi(k), { weekday: 'short', day: 'numeric' }) + ' ';
    return `<span class="ag-l"><b class="w-h">${esc(jour)}${esc(e.h || '')}</b><span class="w-ti">${P.marque(e)}${esc(e.t || '')}</span></span>`; };
  let it = '';
  const [e, t] = RDV;
  if (e.l && e.h && t - now < 36 * 36e5) { const r = await P.planifier(e, t); if (r?.it) { const dep = Date.parse(r.it.startTime), legs = r.it.legs.filter(g => !(g.mode === 'WALK' && g.duration < 60));
    it = `<span class="ag-it"><span class="w-c w-dep">${IC.partir}<b>${esc(hm(dep))}</b></span><span class="iti-l2">${legs.map(P.pastilleLeg).join('')}</span></span>`; RDV.dest = r.dest; RDV.r = r; } else if (r?.err === 'gps') it = `<span class="w-c">${IC.horsgps}</span>`; }
  $('#t-rdv').innerHTML = ligne(l[0]) + it + l.slice(1, 3).map(ligne).join('');
  carteRdv(); if (RDV?.r) tracer('gps-carte', RDV.r);
}
addEventListener('polis-agenda', () => tuileRdv());

// GPS : carte en direct, précision, arrêts proches, destination du prochain rendez-vous
const GPSV = {};
async function gps(idCarte, idOu, actif) {
  const v = GPSV[idCarte] || (GPSV[idCarte] = { carte: null, m: null, cercle: null, watch: null, adr: null, t: 0, suivre: true });
  if (!actif) { if (v.watch != null) navigator.geolocation.clearWatch(v.watch); v.watch = null; return; }
  await P.chargerLeaflet();
  if (!v.carte) { v.carte = L.map(idCarte, { zoomControl: false }).setView([P.LIEU[1], P.LIEU[2]], 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(v.carte);
    v.carte.attributionControl.setPrefix(''); v.couche = L.layerGroup().addTo(v.carte); v.carte.on('dragstart', () => { v.suivre = false; }); }
  if (idCarte === 'gps-carte') { carteRdv(); if (RDV?.r) tracer('gps-carte', RDV.r); }
  setTimeout(() => v.carte.invalidateSize(), 60);
  if (v.watch != null || !navigator.geolocation) return;
  v.watch = navigator.geolocation.watchPosition(async p => {
    const ll = [p.coords.latitude, p.coords.longitude], acc = Math.round(p.coords.accuracy);
    if (!v.m) { v.cercle = L.circle(ll, { radius: acc, color: '#1f5f6b', weight: 1, fillOpacity: .12 }).addTo(v.carte); v.m = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#1f5f6b', fillOpacity: 1 }).addTo(v.carte); if (!v.trace) v.carte.setView(ll, 16); }
    else { v.m.setLatLng(ll); v.cercle.setLatLng(ll).setRadius(acc); if (v.suivre) v.carte.panTo(ll); }
    if (!v.adr || P.dist(ll, v.adr) > .08 || Date.now() - v.t > 12e4) {
      v.adr = ll; v.t = Date.now();
      for (const u of [`https://api-adresse.data.gouv.fr/reverse/?lat=${ll[0]}&lon=${ll[1]}&limit=1`, `https://data.geopf.fr/geocodage/reverse?lat=${ll[0]}&lon=${ll[1]}&limit=1&index=address`]) {
        try { const r = await (await fetch(u)).json(); const f = r.features?.[0]?.properties; if (f) { v.lib = f.name || f.label; break; } } catch (e) {} }
      if (!v.lib) v.adr = null;
    }
    $('#' + idOu).innerHTML = `<button type="button" class="ico" data-recentrer="${idCarte}" aria-label="Recentrer sur ma position">${IC.cible}</button><span>${esc(v.lib || ll.map(x => x.toFixed(4)).join(', '))}</span><small>±${acc}\u00a0m</small>`;
    window.dispatchEvent(new CustomEvent('polis-ici', { detail: [...ll, acc] }));
  }, () => { $('#' + idOu).innerHTML = `<button type="button" class="ico" id="${idOu}-go" aria-label="Activer le GPS">${IC.cible}</button>`; v.watch = null; $('#' + idOu + '-go').onclick = () => gps(idCarte, idOu, true); },
  { enableHighAccuracy: true, maximumAge: 5000 });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-recentrer]'); if (!b) return; const v = GPSV[b.dataset.recentrer]; if (v?.m) { v.suivre = true; v.carte.setView(v.m.getLatLng(), 16); } });
$('#gps-go').onclick = () => gps('gps-carte', 'gps-ou', true);
function tracer(id, r) {
  const v = GPSV[id]; if (!v?.carte || !r?.it || !window.L) return;
  v.trace?.remove(); v.trace = L.layerGroup().addTo(v.carte); const tous = [];
  for (const g of r.it.legs) { if (!g.legGeometry?.points) continue; const pts = P.polyligne(g.legGeometry.points, g.legGeometry.precision).filter(p => isFinite(p[0]) && isFinite(p[1])); if (pts.length < 2) continue; tous.push(...pts);
    L.polyline(pts, { color: g.mode === 'WALK' ? '#5d6168' : (/^[0-9A-Fa-f]{6}$/.test(g.routeColor || '') ? '#' + g.routeColor : '#b8432f'), weight: g.mode === 'WALK' ? 4 : 7, dashArray: g.mode === 'WALK' ? '2 8' : null, opacity: .95 }).addTo(v.trace); }
  L.circleMarker([r.orig.lat, r.orig.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#16181d', fillOpacity: 1 }).addTo(v.trace);
  L.marker([r.dest.lat, r.dest.lon], { icon: L.divIcon({ className: 'pin-rdv', html: `<span>${esc(hm(Date.parse(r.it.endTime)))}</span>`, iconSize: [52, 26], iconAnchor: [26, 26] }) }).addTo(v.trace);
  if (tous.length) { v.suivre = false; v.carte.fitBounds(tous, { padding: [30, 30] }); }
}
function carteRdv() {
  const v = GPSV['gps-carte']; if (!v?.couche || !window.L) return;
  v.couche.clearLayers();
  if (RDV?.dest) L.marker([RDV.dest.lat, RDV.dest.lon], { icon: L.divIcon({ className: 'pin-rdv', html: `<span>${esc(RDV[0].h)}</span>`, iconSize: [52, 26], iconAnchor: [26, 26] }), title: RDV[0].t || '' }).addTo(v.couche);
  for (const z of ARRETS) L.marker([z[3], z[4]], { icon: L.divIcon({ className: 'pin-arret', html: P2.picto(z[5][0] || 'bus'), iconSize: [26, 26] }), title: z[2] }).addTo(v.couche);
}
addEventListener('polis-vue', e => {
  gps('gps-carte', 'gps-ou', e.detail === 'console');
  gps('tr-carte', 'tr-ou', e.detail === 'trajet');
  if (e.detail === 'console') { departsTuile(); tuileRdv(); tuileEpi(); }
});

// Départs : arrêt favori, sinon les trois arrêts les plus proches
let ICI_D = null, ARRETS = [];
addEventListener('polis-ici', e => { const sansFix = !ICI_T; setTimeout(() => { if (sansFix) tuileEpi(); }, 0); ICI_T = { t: Date.now(), c: { latitude: e.detail[0], longitude: e.detail[1], accuracy: e.detail[2] } }; const premier = !ICI_D; ICI_D = e.detail.slice(0, 2); if (premier) departsTuile(); });
async function departsTuile() {
  const IDX = P2.IDX; if (!IDX) { setTimeout(departsTuile, 1500); return; }
  const fav = (garde('favoris') || [])[0], fz = fav && IDX.zones.find(x => x[0] === fav);
  let zs = [];
  if (fz) zs = [fz];
  else if (ICI_D) { const vu = new Set(); zs = IDX.zones.filter(x => x[6]?.length).map(x => [x, P.dist(ICI_D, [x[3], x[4]])]).sort((a, b) => a[1] - b[1])
    .filter(([x, d]) => d < .6 && !vu.has(x[2]) && vu.add(x[2])).slice(0, 3).map(x => x[0]); }
  ARRETS = zs; carteRdv();
  if (!zs.length || !$('#t-dep')) return;
  const now = Date.now() / 1e3, grp = new Map();
  await Promise.all(zs.map(async z => { let d = []; try { d = (await P2.donnees('a/' + z[0] + '.json')).d; } catch (e) {}
    for (const x of d) { const t = x[1] || x[0]; if (t < now - 30 || x[2]) continue; const k = x[3] + '|' + x[4]; if (!grp.has(k)) grp.set(k, { z, l: [] }); grp.get(k).l.push(x); } }));
  const rang = [...grp.values()].map(g => (g.l.sort((a, b) => (a[1] || a[0]) - (b[1] || b[0])), g)).sort((a, b) => (a.l[0][1] || a.l[0][0]) - (b.l[0][1] || b.l[0][0])).slice(0, 5);
  $('#t-dep').innerHTML = rang.map(({ z, l: g }) => { const l = IDX.lignes[g[0][3]];
    return `<li><span class="badge" style="${P2.couleurs(l)}">${P2.picto(l[3])}${esc(l[1])}</span><span class="dir">${esc(g[0][4] || l[2])}<small>${esc(z[2])}</small></span><span class="min">${g.slice(0, 2).map(x => { const t = x[1] || x[0], m = Math.max(0, Math.round((t - now) / 60)); return `<span><i class="${x[1] ? 'rt' : ''}"></i>${m < 60 ? m + '\u00a0min' : esc(hm(t * 1e3))}</span>`; }).join('')}</span></li>`; }).join('');
}
setInterval(() => { if (!$('#console').hidden && !document.hidden) { departsTuile(); tuileRdv(); tuileEpi(); } }, 6e4);
if (!$('#console').hidden) gps('gps-carte', 'gps-ou', true);
departsTuile(); tuileRdv(); tuileEpi();


/* ---------- HIIT ---------- */
{
const NIV = () => { let n = garde('hiit-niveaux'); if (!n) { n = {}; for (const j of garde('hiit-jours') || []) n[j] = 1; garde('hiit-niveaux', n); } return n; };
const NOMS = ['vide', 'facile', 'moyen', 'dur'];
function bande(z, cliquable) {
  const n = NIV(), l = [];
  for (let i = 30; i >= 0; i--) { const k = ymd(new Date(Date.now() - i * 864e5)), v = n[k] || 0;
    l.push(`<${cliquable ? 'button' : 'span'} class="hb n${v}${i ? '' : ' auj'}"${cliquable ? ` data-j="${k}"` : ''} aria-label="${esc(jourFr(midi(k), { weekday: 'short', day: 'numeric' }))} ${NOMS[v]}"></${cliquable ? 'button' : 'span'}>`); }
  z.innerHTML = l.join('');
}
function moisH() { bande($('#h-bande'), true); tuileHiit(); }
/* HIIT ⇄ agenda : chaque jour actif crée un rendez-vous sport « HIIT » ; un rendez-vous sport passé allume le jour ; supprimer le rendez-vous HIIT efface le jour */
const SPORT = /\b(hiit|sport|muscu\w*|fitness|crossfit|gym|entra[iî]nement)\b/i;
function versAgenda(k) {
  const n = NIV(), s = garde('hiit-' + k) || {}, id = 'hiit-' + k, auto = new Set(garde('hiit-auto') || []);
  const resume = [...document.querySelectorAll('.h-bloc')].filter(b => s[b.dataset.ex]).map(b => b.getAttribute('aria-label') + ' ' + s[b.dataset.ex]).join(' · ');
  const l = P.EV.slice(), i = l.findIndex(e => e.id === id), avant = JSON.stringify(l[i] || null);
  if (n[k]) { const e = { ...(l[i] || { id, t: 'HIIT', d: k }), s: 1 }; if (resume) e.n = resume; else delete e.n; if (i < 0) l.push(e); else l[i] = e; auto.add(k); }
  else if (i >= 0) { l.splice(i, 1); auto.delete(k); }
  garde('hiit-auto', [...auto]);
  if (JSON.stringify(l.find(e => e.id === id) || null) !== avant) P.majEV(l);
}
function depuisAgenda() {
  const n = NIV(), vus = new Set(garde('hiit-vus') || []), auto = new Set(garde('hiit-auto') || []), auj = ymd(new Date()), min = ymd(new Date(Date.now() - 30 * 864e5));
  let ch = false;
  for (const k of [...auto]) if (!P.EV.some(e => e.id === 'hiit-' + k)) { auto.delete(k); delete n[k]; localStorage.removeItem('polis.hiit-' + k); ch = true; }
  for (const e of [...P.EV, ...P.EXT]) { if (!e.d || e.d > auj || e.d < min || String(e.id).startsWith('hiit-')) continue; if (!(e.s || SPORT.test(e.t || ''))) continue;
    const v = e.id + '|' + e.d; if (vus.has(v)) continue; vus.add(v); if (!n[e.d]) { n[e.d] = 1; ch = true; } }
  garde('hiit-vus', [...vus].slice(-400)); garde('hiit-auto', [...auto]);
  if (ch) { garde('hiit-niveaux', n); bande($('#h-bande'), true); blocs(); }
}
addEventListener('polis-agenda', depuisAgenda);
$('#h-bande').onclick = e => { const b = e.target.closest('[data-j]'); if (!b) return; const n = NIV(); n[b.dataset.j] = ((n[b.dataset.j] || 0) + 1) % 4; if (!n[b.dataset.j]) delete n[b.dataset.j]; garde('hiit-niveaux', n); navigator.vibrate?.(15); moisH(); versAgenda(b.dataset.j); };
function tuileHiit() {
  const z = $('#t-hiit'); if (!z) return; const s = garde('hiit-' + ymd(new Date())) || {};
  z.innerHTML = `<span class="hb-l" aria-hidden="true"></span><span class="th-n">${[...document.querySelectorAll('.h-bloc')].map(b => { const v = s[b.dataset.ex] || 0, m = +b.dataset.max; return `<span class="th${v >= m ? ' plein' : v ? ' entame' : ''}" aria-label="${esc(b.getAttribute('aria-label'))} ${v}">${b.querySelector('svg').outerHTML}<b>${v}</b></span>`; }).join('')}</span>`;
  bande(z.querySelector('.hb-l'), false);
}
const cle = () => 'hiit-' + ymd(new Date());
function blocs() { tuileHiit(); const s = garde(cle()) || {}; document.querySelectorAll('.h-bloc').forEach(b => { const v = s[b.dataset.ex] || 0; b.querySelector('.h-n').textContent = v; b.classList.toggle('plein', v >= +b.dataset.max); b.classList.toggle('entame', v > 0); }); }
$('#h-blocs').onclick = e => { const b = e.target.closest('.h-bloc'); if (!b) return; const s = garde(cle()) || {}, max = +b.dataset.max; s[b.dataset.ex] = ((s[b.dataset.ex] || 0) + 1) % (max + 1); garde(cle(), s); navigator.vibrate?.(s[b.dataset.ex] === max ? [30, 40, 30] : 15);
  const k = ymd(new Date()), n = NIV(), tot = Object.values(s).reduce((a, x) => a + x, 0);
  if (tot && !n[k]) { n[k] = 1; garde('hiit-niveaux', n); bande($('#h-bande'), true); }
  blocs(); versAgenda(k); };
addEventListener('polis-vue', e => { if (e.detail === 'hiit') { moisH(); blocs(); } });
moisH(); blocs(); depuisAgenda();
addEventListener('polis-vue', e => { if (e.detail === 'console') tuileHiit(); });
}

/* ---------- Partage de la feuille de route : SMS, WhatsApp, image ---------- */
function feuille(r) {
  const i = r.it, h = t => hm(Date.parse(t)), L = [`${r.gps ? 'Ma position' : r.orig?.n || ''} → ${r.dest.n}`, `${h(i.startTime)} → ${h(i.endTime)} · ${Math.round(i.duration / 60)} min`];
  for (const g of i.legs) {
    if (g.mode === 'WALK') { if (g.duration >= 60) L.push(`${h(g.startTime)} · ${Math.round(g.duration / 60)} min à pied → ${g.to.name === 'END' ? r.dest.n : g.to.name}`); }
    else L.push(`${h(g.startTime)} · ${g.routeShortName || g.displayName || ''} → ${g.headsign || g.to.name} · ${g.from.name}${g.from.track ? ' voie ' + g.from.track : ''} → ${g.to.name} ${h(g.endTime)}`);
  }
  L.push(`${h(i.endTime)} · ${r.dest.n}`, '', '© Korhogo Studio');
  return L.join('\n');
}
$('#pt-sms').onclick = () => { const r = P.courant; if (r?.it) location.href = 'sms:?&body=' + encodeURIComponent(feuille(r)); };
$('#pt-wa').onclick = () => { const r = P.courant; if (r?.it) window.open('https://wa.me/?text=' + encodeURIComponent(feuille(r)), '_blank', 'noopener'); };
$('#pt-img').onclick = async () => {
  const r = P.courant; if (!r?.it) return; const i = r.it, h = t => hm(Date.parse(t)), legs = i.legs.filter(g => !(g.mode === 'WALK' && g.duration < 60));
  const W = 1080, lh = 132, H = 300 + legs.length * lh + 120, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  await document.fonts?.ready;
  const F = (s, w = 400) => `${w} ${s}px "Atkinson Hyperlegible", system-ui, sans-serif`;
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.fillStyle = '#b8432f'; x.fillRect(0, 0, W, 14);
  x.fillStyle = '#16181d'; x.font = F(64, 700); x.fillText(`${h(i.startTime)} → ${h(i.endTime)}`, 64, 120);
  x.font = F(36); x.fillStyle = '#5d6168'; x.fillText(`${Math.round(i.duration / 60)} min · ${r.dest.n}`.slice(0, 48), 64, 180);
  let y = 260;
  for (const g of legs) {
    x.fillStyle = '#16181d'; x.font = F(40, 700); x.fillText(h(g.startTime), 64, y + 52);
    if (g.mode === 'WALK') { x.fillStyle = '#5d6168'; x.font = F(36); x.fillText(`${Math.round(g.duration / 60)} min à pied → ${(g.to.name === 'END' ? r.dest.n : g.to.name)}`.slice(0, 40), 230, y + 52); }
    else {
      const col = /^[0-9A-Fa-f]{6}$/.test(g.routeColor || '') ? '#' + g.routeColor : '#16181d', tcol = /^[0-9A-Fa-f]{6}$/.test(g.routeTextColor || '') ? '#' + g.routeTextColor : '#ffffff', lab = g.routeShortName || g.displayName || '';
      x.font = F(36, 700); const bw = Math.max(76, x.measureText(lab).width + 36); x.fillStyle = col; x.beginPath(); x.roundRect(230, y + 12, bw, 56, 10); x.fill(); x.fillStyle = tcol; x.fillText(lab, 248, y + 53);
      x.fillStyle = '#16181d'; x.font = F(34); x.fillText(`${g.from.name} → ${g.to.name}`.slice(0, 34), 250 + bw, y + 52);
      x.fillStyle = '#5d6168'; x.font = F(30); x.fillText(`${g.headsign || ''}${g.from.track ? ' · voie ' + g.from.track : ''} · ${h(g.endTime)}`.slice(0, 52), 250 + bw, y + 98);
    }
    x.strokeStyle = '#e3e1dc'; x.lineWidth = 2; x.beginPath(); x.moveTo(64, y + lh - 8); x.lineTo(W - 64, y + lh - 8); x.stroke(); y += lh;
  }
  x.fillStyle = '#16181d'; x.font = F(40, 700); x.fillText(`${h(i.endTime)}  ${r.dest.n}`.slice(0, 42), 64, y + 50);
  x.fillStyle = '#a2a6ad'; x.font = F(20); x.fillText('© Korhogo Studio', W - 220, H - 28);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/png')), f = new File([blob], 'trajet.png', { type: 'image/png' });
  if (window.PolisNatif) { const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); PolisNatif.partager(f.name, f.type || 'application/octet-stream', btoa(s)); return;  }
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'trajet.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
};
}
