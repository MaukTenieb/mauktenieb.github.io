/* Designing Your Life (Bill Burnett et Dave Evans, Knopf, 2016), en outils : tableau de bord santé-travail-jeu-amour,
   boussole (vision du travail, vision de la vie, cohérence), journal des bons moments avec AEIOU, trois plans Odyssée
   jaugés, prototypes, recadrages des échecs et des croyances. Le tableau rassemble l'essentiel sous les yeux. */
{
const { $, esc, garde, toast } = window.P;
const I = p => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
const JAUGES = [['sante', 'Santé'], ['travail', 'Travail'], ['jeu', 'Jeu'], ['amour', 'Amour']];
const NIV = ['vide', '¼', '½', '¾', 'plein'];
const OJ = ['Ressources', 'Envie', 'Confiance', 'Cohérence'];
const VIES = ['Vie 1 · la route en cours', 'Vie 2 · si la vie 1 disparaît', 'Vie 3 · si l’argent et le regard des autres comptaient pour zéro'];
const AEIOU = [['a', 'Activités', 'Que faisais-tu au juste ? Rôle de meneur ou de participant ?'], ['e', 'Environnement', 'Lieu, ambiance, ce que ce lieu te fait'],
  ['i', 'Interactions', 'Avec qui, avec quoi : échange nouveau ou familier, formel ou libre ?'], ['o', 'Objets', 'Objets, outils, appareils en jeu'], ['u', 'Usagers', 'Les autres personnes présentes et leur part']];
const ECHECS = [['bourde', 'Bourde'], ['faiblesse', 'Faiblesse'], ['croissance', 'Occasion de grandir']];
const vide = () => ({ g: {}, gh: [], pb: '', wv: '', lv: '', co: '', j: [], o: [0, 1, 2].map(() => ({ ti: '', an: ['', '', '', '', ''], q: ['', '', ''], g: [0, 0, 0, 0] })), oc: null, p: [], r: [], c: [] });
let S = Object.assign(vide(), garde('vie') || {}), mode = 'tableau', minuterie;
const sauver = () => { clearTimeout(minuterie); minuterie = setTimeout(() => garde('vie', S), 250); };
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const auj = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
const jj = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const mots = t => (t.trim().match(/\S+/g) || []).length;

/* chemin « o.1.an.3 » → lecture et écriture dans S */
const lire = p => p.split('.').reduce((o, k) => o?.[k], S);
const ecrire = (p, v) => { const k = p.split('.'), d = k.pop(); k.reduce((o, x) => o[x], S)[d] = v; sauver(); };
const champ = (p, ph, ligne = true, aide = '') => ligne
  ? `<input class="vie-in" data-p="${p}" value="${esc(lire(p) || '')}" placeholder="${esc(ph)}" aria-label="${esc(ph)}">`
  : `<textarea class="vie-ta" data-p="${p}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" rows="6">${esc(lire(p) || '')}</textarea>${aide}`;
const jauge = (p, nom, v) => `<div class="vie-g" role="group" aria-label="${esc(nom)}"><span>${esc(nom)}</span><span class="vie-gb">${[1, 2, 3, 4].map(i => `<button type="button" data-g="${p}" data-v="${i}" aria-pressed="${v >= i}" aria-label="${esc(nom)} : ${NIV[i]}"></button>`).join('')}</span><b>${NIV[v || 0]}</b></div>`;

/* ---------- Tableau : l'essentiel sous les yeux ---------- */
function bilan() { /* activités du journal, moyenne d'énergie et d'engagement par activité */
  const m = new Map(); for (const e of S.j) { const k = e.act.trim().toLowerCase(); if (!k) continue; const x = m.get(k) || { nom: e.act.trim(), en: 0, eng: 0, n: 0, flow: 0 }; x.en += e.en; x.eng += e.eng; x.n++; x.flow += e.flow ? 1 : 0; m.set(k, x); }
  return [...m.values()].map(x => ({ ...x, en: x.en / x.n, eng: x.eng / x.n }));
}
function tableau() {
  const b = bilan(), plus = b.filter(x => x.en > 0).sort((a, c) => c.en - a.en || c.eng - a.eng).slice(0, 4), moins = b.filter(x => x.en < 0).sort((a, c) => a.en - c.en).slice(0, 3);
  const prev = S.gh.length > 1 ? S.gh[S.gh.length - 2] : null, pl = S.oc != null ? S.o[S.oc] : null, aFaire = S.p.filter(x => !x.fait).slice(0, 4);
  const ext = t => t ? esc(t.trim().split(/\n+/)[0].slice(0, 220)) + (t.trim().length > 220 || t.includes('\n') ? '…' : '') : '';
  return `<div class="vie-bloc"><h3>${I('<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>')}Tableau de bord</h3>
      ${JAUGES.map(([k, n]) => jauge('g.' + k, n, S.g[k] || 0)).join('')}
      ${prev ? `<p class="vie-mute">Relevé précédent, ${jj(prev.d)} : ${JAUGES.map(([k, n]) => `${n} ${NIV[prev.g[k] || 0]}`).join(' · ')}</p>` : ''}
      <label class="vie-lab">Problème de design choisi</label>${champ('pb', 'La jauge à remonter, le problème à traiter d’abord')}</div>
    <div class="vie-bloc vie-lien" data-m="boussole"><h3>${I('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>')}Boussole</h3>
      ${S.wv || S.lv ? `<p><b>Travail</b> ${ext(S.wv) || '…'}</p><p><b>Vie</b> ${ext(S.lv) || '…'}</p>${S.co ? `<p><b>Cohérence</b> ${ext(S.co)}</p>` : ''}` : '<p class="vie-mute">Vision du travail et vision de la vie à écrire.</p>'}</div>
    <div class="vie-bloc vie-lien" data-m="odyssee"><h3>${I('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>')}Plan retenu</h3>
      ${pl ? `<p class="vie-ti">${esc(pl.ti || VIES[S.oc])}</p><p class="vie-mute">${OJ.map((n, i) => `${n} ${NIV[pl.g[i]]}`).join(' · ')}</p>${pl.an.some(Boolean) ? `<ul class="vie-ans">${pl.an.map((a, i) => a ? `<li><span>An ${i + 1}</span> ${esc(a)}</li>` : '').join('')}</ul>` : ''}` : '<p class="vie-mute">Trois plans Odyssée, puis une étoile sur celui à prototyper.</p>'}</div>
    <div class="vie-bloc vie-lien" data-m="proto"><h3>${I('<path d="M9 3h6M10 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4A1.5 1.5 0 0 0 20 19L14 9V3"/>')}Prototypes à mener</h3>
      ${aFaire.length ? `<ul class="vie-ul">${aFaire.map(x => `<li><b>${x.k === 'conv' ? 'Conversation' : 'Expérience'}</b> ${esc(x.t)}${x.qui ? ` · ${esc(x.qui)}` : ''}${x.quand ? ` · ${jj(x.quand)}` : ''}</li>`).join('')}</ul>` : '<p class="vie-mute">Une conversation ou une expérience à tenter.</p>'}</div>
    <div class="vie-bloc vie-lien" data-m="journal"><h3>${I('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>')}Ce qui donne de l’énergie</h3>
      ${b.length ? `${plus.length ? `<ul class="vie-ul vie-plus">${plus.map(x => `<li>${esc(x.nom)} <small>${x.n}×${x.flow ? ' · flow' : ''}</small></li>`).join('')}</ul>` : ''}${moins.length ? `<p class="vie-mute">Ce qui en prend</p><ul class="vie-ul vie-moins">${moins.map(x => `<li>${esc(x.nom)} <small>${x.n}×</small></li>`).join('')}</ul>` : ''}` : '<p class="vie-mute">Le journal des bons moments alimente ce bilan.</p>'}</div>`;
}

/* ---------- Boussole ---------- */
const boussole = () => `<div class="vie-bloc"><h3>Vision du travail</h3><p class="vie-mute">À quoi sert le travail ? Qu’est-ce qu’un bon travail, un travail digne ? Quel lien entre le travail, toi, les autres et la société ; quelle place pour l’argent, l’expérience, la croissance ? Environ 250 mots.</p>${champ('wv', 'Vision du travail', false, `<small class="vie-mots" data-n="wv">${mots(S.wv)} mots</small>`)}</div>
  <div class="vie-bloc"><h3>Vision de la vie</h3><p class="vie-mute">Pourquoi sommes-nous là ? Quel sens à la vie ? Quel rapport entre l’individu et les autres, la famille, le pays, le monde ? Quelle part pour la joie, la peine, la justice, la création ? Environ 250 mots.</p>${champ('lv', 'Vision de la vie', false, `<small class="vie-mots" data-n="lv">${mots(S.lv)} mots</small>`)}</div>
  <div class="vie-bloc"><h3>Cohérence</h3><p class="vie-mute">Où tes deux visions se rejoignent, se complètent, s’opposent ? Ce que l’une apporte à l’autre.</p>${champ('co', 'Cohérence', false)}</div>`;

/* ---------- Journal des bons moments ---------- */
const echelle = (nom, k, vals, lab) => `<div class="vie-ech" role="group" aria-label="${nom}"><span>${nom}</span>${vals.map((v, i) => `<button type="button" data-e="${k}" data-v="${v}" aria-pressed="false">${lab[i]}</button>`).join('')}</div>`;
function journal() {
  const l = S.j.slice().sort((a, b) => b.d.localeCompare(a.d) || b.ts - a.ts);
  return `<form class="vie-bloc vie-f" id="vie-jf"><h3>${I('<path d="M12 5v14M5 12h14"/>')}Un moment de la journée</h3>
      <input class="vie-in" name="act" required placeholder="Activité" aria-label="Activité">
      ${echelle('Engagement', 'eng', [1, 2, 3, 4, 5], ['1', '2', '3', '4', '5'])}
      ${echelle('Énergie', 'en', [-2, -1, 0, 1, 2], ['−−', '−', '0', '+', '++'])}
      <label class="vie-ck"><input type="checkbox" name="flow"> Flow : absorbé, le temps disparaît</label>
      <details class="vie-aeiou"><summary>AEIOU</summary>${AEIOU.map(([k, n, ph]) => `<label class="vie-lab">${n}</label><input class="vie-in" name="${k}" placeholder="${esc(ph)}" aria-label="${n}">`).join('')}</details>
      <button class="btn vie-ok" aria-label="Noter ce moment">${I('<path d="M5 12l5 5L20 7"/>')}</button></form>
    <ul class="vie-jl">${l.map(e => `<li data-id="${e.id}"><span class="vie-jd">${jj(e.d)}</span><span class="vie-ja">${esc(e.act)}${e.flow ? ' <small>flow</small>' : ''}${e.ae && Object.values(e.ae).some(Boolean) ? `<small class="vie-mute"> · ${AEIOU.filter(([k]) => e.ae[k]).map(([k]) => `${k.toUpperCase()} ${esc(e.ae[k])}`).join(' · ')}</small>` : ''}</span>
      <span class="vie-bar" title="Engagement ${e.eng}/5"><i style="width:${e.eng * 20}%"></i></span><span class="vie-en ${e.en > 0 ? 'p' : e.en < 0 ? 'm' : ''}">${['−−', '−', '0', '+', '++'][e.en + 2]}</span>
      <button type="button" class="ico vie-x" aria-label="Effacer">${I('<path d="M6 6l12 12M18 6L6 18"/>')}</button></li>`).join('')}</ul>`;
}

/* ---------- Plans Odyssée ---------- */
const odyssee = () => S.o.map((o, n) => `<div class="vie-bloc vie-od${S.oc === n ? ' choisi' : ''}"><h3>${esc(VIES[n])}<button type="button" class="ico vie-star" data-oc="${n}" aria-pressed="${S.oc === n}" aria-label="Plan retenu">${I('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>')}</button></h3>
    ${champ(`o.${n}.ti`, 'Titre en six mots')}
    <div class="vie-ans5">${o.an.map((a, i) => `<label><span>An ${i + 1}</span>${champ(`o.${n}.an.${i}`, `Métier, lieu, vie`)}</label>`).join('')}</div>
    <label class="vie-lab">Trois questions que ce plan soulève</label>${o.q.map((x, i) => champ(`o.${n}.q.${i}`, `Question ${i + 1}`)).join('')}
    ${OJ.map((nom, i) => jauge(`o.${n}.g.${i}`, nom, o.g[i])).join('')}</div>`).join('');

/* ---------- Prototypes ---------- */
const proto = () => `<form class="vie-bloc vie-f" id="vie-pf"><h3>${I('<path d="M12 5v14M5 12h14"/>')}Prototype</h3>
    <div class="seg" role="group" aria-label="Type"><button type="button" data-k="conv" aria-pressed="true">Conversation</button><button type="button" data-k="exp" aria-pressed="false">Expérience</button></div>
    <input class="vie-in" name="t" required placeholder="Quoi : la question à poser, l’expérience à vivre" aria-label="Quoi">
    <input class="vie-in" name="qui" placeholder="Avec qui" aria-label="Avec qui"><input class="vie-in" type="date" name="quand" aria-label="Quand">
    <button class="btn vie-ok" aria-label="Ajouter le prototype">${I('<path d="M5 12l5 5L20 7"/>')}</button></form>
  <ul class="vie-pl">${S.p.map(x => `<li data-id="${x.id}" class="${x.fait ? 'fait' : ''}"><label class="vie-ck"><input type="checkbox" data-fait ${x.fait ? 'checked' : ''}><b>${x.k === 'conv' ? 'Conversation' : 'Expérience'}</b> ${esc(x.t)}${x.qui ? ` · ${esc(x.qui)}` : ''}${x.quand ? ` · ${jj(x.quand)}` : ''}</label>
    ${x.fait ? `<input class="vie-in" data-pa="${x.id}" value="${esc(x.appris || '')}" placeholder="Ce que ça t’a appris" aria-label="Ce que ça t’a appris">` : ''}
    <button type="button" class="ico vie-x" aria-label="Effacer">${I('<path d="M6 6l12 12M18 6L6 18"/>')}</button></li>`).join('')}</ul>`;

/* ---------- Recadrages ---------- */
const recadrer = () => `<form class="vie-bloc vie-f" id="vie-rf"><h3>Échec recadré</h3>
    <input class="vie-in" name="t" required placeholder="Ce qui a raté" aria-label="Ce qui a raté">
    <div class="seg" role="group" aria-label="Nature">${ECHECS.map(([k, n], i) => `<button type="button" data-k="${k}" aria-pressed="${i === 2}">${n}</button>`).join('')}</div>
    <input class="vie-in" name="lecon" placeholder="Ce que ça t’apprend" aria-label="Ce que ça t’apprend">
    <button class="btn vie-ok" aria-label="Ajouter">${I('<path d="M5 12l5 5L20 7"/>')}</button></form>
  <ul class="vie-pl">${S.r.map(x => `<li data-id="${x.id}" data-l="r"><span><b>${ECHECS.find(e => e[0] === x.k)[1]}</b> ${esc(x.t)}${x.lecon ? `<br><span class="vie-mute">→ ${esc(x.lecon)}</span>` : ''}</span><button type="button" class="ico vie-x" aria-label="Effacer">${I('<path d="M6 6l12 12M18 6L6 18"/>')}</button></li>`).join('')}</ul>
  <form class="vie-bloc vie-f" id="vie-cf"><h3>Croyance recadrée</h3>
    <input class="vie-in" name="faux" required placeholder="La croyance qui bloque" aria-label="La croyance qui bloque">
    <input class="vie-in" name="vrai" required placeholder="Le recadrage" aria-label="Le recadrage">
    <button class="btn vie-ok" aria-label="Ajouter">${I('<path d="M5 12l5 5L20 7"/>')}</button></form>
  <ul class="vie-pl">${S.c.map(x => `<li data-id="${x.id}" data-l="c"><span><s>${esc(x.faux)}</s><br>→ ${esc(x.vrai)}</span><button type="button" class="ico vie-x" aria-label="Effacer">${I('<path d="M6 6l12 12M18 6L6 18"/>')}</button></li>`).join('')}</ul>`;

const VUE = { tableau, boussole, journal, odyssee, proto, recadrer };
function rendu() {
  const z = $('#vie-z'); if (!z) return;
  document.querySelectorAll('#vie-mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
  z.innerHTML = VUE[mode]();
}
/* segments à choix unique dans les formulaires */
const segVal = f => f.querySelector('.seg [aria-pressed=true]')?.dataset.k;
function init() {
  $('#vie-mode').onclick = e => { const b = e.target.closest('button[data-m]'); if (!b) return; mode = b.dataset.m; rendu(); };
  const z = $('#vie-z');
  z.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.p) { ecrire(t.dataset.p, t.value); const n = z.querySelector(`[data-n="${t.dataset.p}"]`); if (n) n.textContent = `${mots(t.value)} mots`; }
    if (t.dataset.pa) { const x = S.p.find(p => p.id === t.dataset.pa); if (x) { x.appris = t.value; sauver(); } }
  });
  z.addEventListener('change', e => { if (e.target.matches('[data-fait]')) { const x = S.p.find(p => p.id === e.target.closest('li').dataset.id); x.fait = e.target.checked; sauver(); rendu(); } });
  z.addEventListener('click', e => {
    const g = e.target.closest('[data-g]');
    if (g) { const p = g.dataset.g, v = +g.dataset.v, cur = lire(p) || 0; ecrire(p, cur === v ? v - 1 : v);
      if (p.startsWith('g.')) { const d = auj(), h = S.gh.at(-1); if (h?.d === d) h.g = { ...S.g }; else S.gh.push({ d, g: { ...S.g } }); S.gh = S.gh.slice(-24); sauver(); }
      rendu(); return; }
    const l = e.target.closest('.vie-lien'); if (l && !e.target.closest('input,textarea,button')) { mode = l.dataset.m; rendu(); return; }
    const s = e.target.closest('.seg button[data-k]'); if (s) { s.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === s)); return; }
    const ech = e.target.closest('[data-e]'); if (ech) { ech.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === ech)); return; }
    const st = e.target.closest('[data-oc]'); if (st) { const n = +st.dataset.oc; S.oc = S.oc === n ? null : n; sauver(); rendu(); return; }
    const x = e.target.closest('.vie-x'); if (x) {
      const li = x.closest('li'), id = li.dataset.id, cle = mode === 'journal' ? 'j' : mode === 'proto' ? 'p' : li.dataset.l, i = S[cle].findIndex(o => o.id === id), o = S[cle][i];
      S[cle].splice(i, 1); sauver(); rendu(); toast('Effacé', () => { S[cle].splice(i, 0, o); sauver(); rendu(); });
    }
  });
  z.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = n => f.elements[n]?.value.trim() || '';
    if (f.id === 'vie-jf') { const p = k => +(f.querySelector(`[data-e=${k}][aria-pressed=true]`)?.dataset.v ?? (k === 'eng' ? 3 : 0));
      S.j.push({ id: nid(), ts: Date.now(), d: auj(), act: v('act'), eng: p('eng'), en: p('en'), flow: f.elements.flow.checked, ae: Object.fromEntries(AEIOU.map(([k]) => [k, v(k)])) }); }
    if (f.id === 'vie-pf') S.p.push({ id: nid(), k: segVal(f) || 'conv', t: v('t'), qui: v('qui'), quand: v('quand'), fait: false, appris: '' });
    if (f.id === 'vie-rf') S.r.unshift({ id: nid(), k: segVal(f) || 'croissance', t: v('t'), lecon: v('lecon') });
    if (f.id === 'vie-cf') S.c.unshift({ id: nid(), faux: v('faux'), vrai: v('vrai') });
    garde('vie', S); rendu();
  });
  rendu();
}
init();
addEventListener('polis-vue', e => { if (e.detail === 'vie') rendu(); });
}
