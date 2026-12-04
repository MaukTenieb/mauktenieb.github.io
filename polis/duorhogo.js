/* DuoRhogo : une phrase hongroise par jour. Le quiz la décortique (temps, conjugaisons, noms, relatif, adverbe, compléments),
   puis en dévoile le sens morceau par morceau ; la fiche de synthèse finale rejoint les Post-its. */
{
const { $, esc, garde } = window.P;
const I = p => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
const FIG = ['aube', 'auvergne', 'c7h5n3o6', 'cadaversynod', 'croisierenoire', 'dogxim', 'grandcolonel', 'hatraloves', 'honeybuzzard', 'maidencall', 'malika', 'naphta', 'plagueofjustinian', 'poisonedwell', 'silentpact', 'truce', 'tsuipen', 'unklemaukie'];
const TEMPS = ['passé', 'présent', 'futur'], CONJ = ['subjective (indéfinie)', 'objective (définie)'];
/* Ordre du décorticage */
const CAT = [['passe', 'Passé'], ['present', 'Présent'], ['futur', 'Futur'], ['nom', 'Noms'], ['rel', 'Pronom relatif'], ['adv', 'Adverbe'],
  ['temps', 'Complément de temps'], ['lieu', 'Complément de lieu'], ['obj', 'Conjugaison objective'], ['subj', 'Conjugaison subjective']];
const DEBUT = Date.UTC(2026, 11, 2);

let D = null, S = null, jourQuiz = '', toks = [], etapes = [], n = 0, err = 0, fig = null, hasard = Math.random;
const etat = () => garde('duo') || {};
const jour = () => { const [a, m, j] = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }).split('-').map(Number); return { cle: `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`, n: Math.round((Date.UTC(a, m - 1, j) - DEBUT) / 864e5) }; };
const graine = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const melange = (l, r = hasard) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
const norme = w => w.replace(/[,.;:!?]/g, '').toLowerCase();

/* Phrase du jour : ordre du corpus au premier cycle, ordre tiré au sort (stable sur tous les appareils) aux suivants */
function phraseDuJour() {
  const N = D.length, j = jour(), k = ((j.n % N) + N) % N, cycle = Math.floor(j.n / N);
  const ordre = cycle === 0 ? [...D.keys()] : melange([...D.keys()], graine(cycle * 7919));
  hasard = graine(j.n + 104729);
  return D[ordre[k]];
}
/* Repérage d'une expression dans la phrase : toutes ses occurrences, en indices de mots */
function spans(ex) { const w = ex.split(' ').map(norme), r = []; for (let i = 0; i + w.length <= toks.length; i++) if (w.every((x, k) => norme(toks[i + k]) === x)) r.push([...w.keys()].map(k => i + k)); return r; }
const cibles = l => l.flatMap(spans);

function construire() {
  S = phraseDuJour(); jourQuiz = jour().cle; toks = S.p.join(' ').split(' ');
  const V = k => S.v.filter(v => (k < 3 ? v[1] === k : v[2] === (k === 4 ? 1 : 0))).map(v => v[0]);
  const C = { passe: V(0), present: V(1), futur: V(2), nom: S.n.map(x => x[0]), rel: S.r, adv: S.a, temps: S.t, lieu: S.l, obj: V(4), subj: V(5) };
  etapes = CAT.filter(([k]) => C[k].length).map(([k, nom]) => ({ type: 'tape', k, nom, cible: cibles(C[k]) }));
  /* Sens : noms, puis verbes, puis morceaux de phrase */
  const tousNoms = [...new Set(D.flatMap(p => p.n.map(x => x[2])).filter(Boolean))];
  const vus = new Set();
  for (const [f, lem, fr] of S.n) { if (!fr || vus.has(lem)) continue; vus.add(lem);
    etapes.push({ type: 'qcm', hu: f, sous: lem !== f ? lem : '', bon: fr, opts: melange([fr, ...melange(tousNoms.filter(x => x !== fr)).slice(0, 3)]) }); }
  for (const v of S.v) { const autre = melange(D.flatMap(p => p.v).filter(x => !x[4].includes(v[4][v[1]])))[0][4][v[1]];
    etapes.push({ type: 'qcm', hu: v[0], bon: v[4][v[1]], opts: melange([...new Set([...v[4], autre])]), note: `${TEMPS[v[1]]} · conjugaison ${CONJ[v[2]]}${v[3] ? ` · ↔ ${v[3]}` : ''}` }); }
  S.p.forEach((p, i) => { const autres = melange(D.filter(x => x !== S)).slice(0, 2).map(x => x.f[i]);
    etapes.push({ type: 'qcm', hu: p.replace(/,$/, ''), bon: S.f[i], opts: melange([S.f[i], ...autres]), long: true }); });
  etapes.push({ type: 'ordre', tuiles: S.p.flatMap(p => p.split(/,\s*/)).map(t => t.trim()).filter(Boolean) });
  etapes.push({ type: 'fiche' });
}

/* ---------- Figures de la Fauna : une nouvelle entre à chaque question, l'ancienne sort ---------- */
function defile() {
  const sc = $('#duo-scene'); if (!sc) return;
  let k; do k = FIG[Math.floor(Math.random() * FIG.length)]; while (fig && fig.dataset.k === k);
  if (fig) { const v = fig; v.classList.add('sort'); setTimeout(() => v.remove(), 700); }
  const im = new Image(); im.alt = ''; im.dataset.k = k; im.className = 'arrive'; im.decoding = 'async';
  im.onload = () => requestAnimationFrame(() => requestAnimationFrame(() => im.classList.remove('arrive')));
  im.src = `fig/${k}.webp`; sc.append(im); fig = im;
}
const reagit = ok => { if (!fig) return; fig.classList.remove('saut', 'non'); void fig.offsetWidth; fig.classList.add(ok ? 'saut' : 'non'); };
function tourne() { /* fin : la figure fait un tour lent sur elle-même (bande de 90 vues) */
  if (!fig) return; const k = fig.dataset.k, t = new Image();
  t.onload = () => { if (!fig || fig.dataset.k !== k) return; const d = document.createElement('i'); d.className = 'duo-tour';
    d.style.backgroundImage = `url(fig/tour-${k}.webp)`; d.style.aspectRatio = `${t.naturalWidth / 90} / ${t.naturalHeight}`; fig.replaceWith(d); fig = null; };
  t.src = `fig/tour-${k}.webp`;
}

/* ---------- Voix hongroise du téléphone, quand il en a une ---------- */
/* Appli Android : synthèse vocale du téléphone par le pont natif ; navigateur : Web Speech */
const natif = () => { try { return !!window.PolisNatif?.peutParler?.('hu-HU'); } catch (e) { return false; } };
const voix = () => ('speechSynthesis' in window) && speechSynthesis.getVoices().find(v => /^hu/i.test(v.lang));
function dire(t) {
  if (natif()) { window.PolisNatif.parle(t, 'hu-HU'); return; }
  const v = voix(); if (!v) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = .85; speechSynthesis.speak(u);
}
const majVoix = () => { const b = $('#duo-dire'); if (b) b.hidden = !(natif() || voix()); };
setTimeout(majVoix, 1500); /* le moteur vocal natif s'initialise après le chargement de la page */
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', majVoix);

/* ---------- Affichage ---------- */
const phraseHTML = (cl = () => '') => toks.map((w, i) => `<span class="duo-w"${cl(i)}>${esc(w)}</span>`).join(' ');
const suite = (txt = '') => { $('#duo-suite').innerHTML = `${txt ? `<p class="duo-note">${txt}</p>` : ''}<button class="plus large" id="duo-go" aria-label="Continuer">${I('<path d="M5 12h14M13 6l6 6-6 6"/>')}</button>`; $('#duo-go').focus({ preventScroll: true }); $('#duo-go').onclick = () => aller(n + 1); };
let marques = {}; /* catégorie trouvée par mot, gardée d'une question à l'autre */

function aller(i) {
  n = i; const e = etapes[n]; $('#duo-suite').innerHTML = ''; $('#duo-opts').innerHTML = '';
  $('#duo-pc').style.width = `${Math.round(100 * n / (etapes.length - 1))}%`;
  if (e.type !== 'fiche') defile();
  ({ tape, qcm, ordre, fiche })[e.type](e);
}

function tape(e) {
  const trouve = new Set();
  const q = () => { $('#duo-q').innerHTML = `<span class="duo-cat" data-c="${e.k}">${I('<path d="M9 11V5a2 2 0 0 1 4 0v6M13 10a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 4 16l-1-3a1.5 1.5 0 0 1 2.6-1.4L9 15"/>')}${esc(e.nom)}</span><b class="duo-n">${trouve.size}<small>/${e.cible.length}</small></b>`; };
  q();
  $('#duo-ph').innerHTML = toks.map((w, i) => `<button type="button" class="duo-w" data-i="${i}"${marques[i] ? ` data-c="${marques[i]}"` : ''}>${esc(w)}</button>`).join(' ');
  $('#duo-ph').onclick = ev => {
    const b = ev.target.closest('.duo-w'); if (!b || b.disabled) return; const i = +b.dataset.i;
    const s = e.cible.findIndex((sp, k) => !trouve.has(k) && sp.includes(i));
    if (s < 0) { if (e.cible.some((sp, k) => trouve.has(k) && sp.includes(i))) return; err++; reagit(false); b.classList.remove('non'); void b.offsetWidth; b.classList.add('non'); return; }
    trouve.add(s); for (const t of e.cible[s]) { marques[t] = e.k; const w = $(`#duo-ph [data-i="${t}"]`); w.dataset.c = e.k; w.classList.add('f'); }
    q();
    if (trouve.size === e.cible.length) { reagit(true); $('#duo-ph').onclick = null; $('#duo-ph').querySelectorAll('.duo-w').forEach(x => x.disabled = true); setTimeout(() => aller(n + 1), 750); }
  };
}

function qcm(e) {
  $('#duo-q').innerHTML = `<span class="duo-cat">${I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6M11 8v6"/>')}Sens</span>`;
  const cible = new Set(cibles([e.hu]).flat());
  $('#duo-ph').innerHTML = `<span class="duo-hu${e.long ? ' long' : ''}" lang="hu">${esc(e.hu)}</span>${e.sous ? `<small class="duo-lem" lang="hu">${esc(e.sous)}</small>` : ''}<span class="duo-ctx">${phraseHTML(i => cible.has(i) ? ' data-c="cible"' : '')}</span>`;
  $('#duo-opts').innerHTML = e.opts.map((o, i) => `<button type="button" class="duo-o" data-i="${i}">${esc(o)}</button>`).join('');
  $('#duo-opts').onclick = ev => {
    const b = ev.target.closest('.duo-o'); if (!b || $('#duo-opts').dataset.fait) return; $('#duo-opts').dataset.fait = 1;
    const ok = e.opts[+b.dataset.i] === e.bon; if (!ok) err++; reagit(ok);
    $('#duo-opts').querySelectorAll('.duo-o').forEach(x => { x.disabled = true; if (e.opts[+x.dataset.i] === e.bon) x.classList.add('ok'); });
    if (!ok) b.classList.add('ko');
    delete $('#duo-opts').dataset.fait; $('#duo-opts').onclick = null; suite(e.note ? esc(e.note) : '');
  };
  dire(e.hu);
}

function ordre(e) {
  $('#duo-q').innerHTML = `<span class="duo-cat">${I('<path d="M4 6h10M4 12h16M4 18h7"/>')}Remets la phrase en ordre</span><p class="duo-fr">${esc(S.f.join(' '))}</p>`;
  const faits = []; $('#duo-ph').innerHTML = '<span class="duo-ligne" lang="hu"></span>';
  $('#duo-opts').innerHTML = melange(e.tuiles.map((t, i) => [t, i])).map(([t, i]) => `<button type="button" class="duo-t" data-i="${i}" lang="hu">${esc(t)}</button>`).join('');
  $('#duo-opts').onclick = ev => {
    const b = ev.target.closest('.duo-t'); if (!b || b.disabled) return;
    if (e.tuiles[+b.dataset.i] !== e.tuiles[faits.length]) { err++; reagit(false); b.classList.remove('non'); void b.offsetWidth; b.classList.add('non'); return; }
    faits.push(+b.dataset.i); b.disabled = true; b.classList.add('pris'); $('.duo-ligne').textContent = faits.map(i => e.tuiles[i]).join(' · ');
    if (faits.length === e.tuiles.length) { reagit(true); $('.duo-ligne').textContent = S.p.join(' '); suite(); dire(S.p.join(' ')); }
  };
}

/* ---------- Fiche de synthèse, recopiée dans les Post-its une fois par jour ---------- */
function texteFiche(j) {
  const v = S.v.map(x => `${x[0]} — ${x[4][x[1]]} · ${TEMPS[x[1]]}, ${CONJ[x[2]]}${x[3] ? ` (↔ ${x[3]})` : ''}`);
  const m = [...new Map(S.n.filter(x => x[2]).map(x => [x[1], x])).values()].map(x => `${x[1]} — ${x[2]}`);
  return `DuoRhogo ${j}\n${S.p.join(' ')}\n\nFR ${S.f.join(' ')}\nEN ${S.en}\n\nVocabulaire\n${m.join('\n')}\n\nVerbes\n${v.join('\n')}\n\nPronom relatif : ${S.r.join(', ')}\nAdverbe : ${S.a.join(', ')}\nTemps : ${S.t.join(', ')}\nLieu : ${S.l.join(', ')}`;
}
function fiche() {
  const j = jour().cle, st = etat();
  if (st.j !== j || !st.fini) { garde('duo', { j, fini: true, err, note: st.j === j && st.note }); }
  if (!etat().note) { window.dispatchEvent(new CustomEvent('polis-note', { detail: { t: texteFiche(j), c: 'vert' } })); garde('duo', { ...etat(), note: true }); }
  $('#duo-pc').style.width = '100%';
  const coul = {}; const pose = (l, k) => cibles(l).flat().forEach(i => { coul[i] ??= k; });
  for (let t = 0; t < 3; t++) pose(S.v.filter(v => v[1] === t).map(v => v[0]), CAT[t][0]);
  pose(S.r, 'rel'); pose(S.a, 'adv'); pose(S.t, 'temps'); pose(S.l, 'lieu'); pose(S.n.map(x => x[0]), 'nom');
  $('#duo-q').innerHTML = `<span class="duo-cat">${I('<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>')}Fiche</span>${etat().err != null ? `<b class="duo-n">${etat().err}<small> faute${etat().err > 1 ? 's' : ''}</small></b>` : ''}`;
  $('#duo-ph').innerHTML = `<span class="duo-ctx fin" lang="hu">${phraseHTML(i => coul[i] ? ` data-c="${coul[i]}"` : '')}</span>
    <p class="duo-tr"><b>FR</b> ${esc(S.f.join(' '))}</p><p class="duo-tr"><b>EN</b> ${esc(S.en)}</p>
    <div class="duo-leg">${CAT.slice(0, 8).map(([k, nom]) => `<span data-c="${k}">${esc(nom)}</span>`).join('')}</div>
    <table class="duo-tab"><tbody>${S.v.map(x => `<tr><th lang="hu">${esc(x[0])}</th><td>${esc(x[4][x[1]])}</td><td>${TEMPS[x[1]]}, ${x[2] ? 'objective' : 'subjective'}${x[3] ? ` <span lang="hu">↔ ${esc(x[3])}</span>` : ''}</td></tr>`).join('')}</tbody></table>
    <table class="duo-tab"><tbody>${[...new Map(S.n.filter(x => x[2]).map(x => [x[1], x])).values()].map(x => `<tr><th lang="hu">${esc(x[1])}</th><td>${esc(x[2])}</td></tr>`).join('')}</tbody></table>`;
  $('#duo-opts').innerHTML = '';
  $('#duo-suite').innerHTML = `<a class="btn ico-l" href="#postits" aria-label="Voir la fiche dans les Post-its">${I('<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>')}</a><button type="button" class="btn ico-l" id="duo-re" aria-label="Refaire le quiz">${I('<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/>')}</button>`;
  $('#duo-re').onclick = demarrer;
  if (!fig) defile(); setTimeout(tourne, 700);
}

async function charger() {
  if (D) return true;
  try { const r = await fetch('duorhogo/phrases.json', { cache: 'no-cache' }); D = (await r.json()).phrases; return true; }
  catch (e) { $('#duo-q').innerHTML = `<span class="duo-cat">${I('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>')}</span>`; return false; }
}
function demarrer() { marques = {}; err = 0; construire(); aller(0); }
async function ouvrir() {
  if (!(await charger())) return;
  majVoix(); $('#duo-dire').onclick = () => dire(S.p.join(' '));
  if (S && etapes.length && jourQuiz === jour().cle) return; /* quiz du jour en cours : on le garde ; un nouveau jour donne une nouvelle phrase */
  const st = etat(); construire();
  if (st.j === jour().cle && st.fini) { err = st.err; aller(etapes.length - 1); } else aller(0);
}
addEventListener('polis-vue', e => { if (e.detail === 'duo') ouvrir(); });
if (location.hash === '#duo') ouvrir();
}
