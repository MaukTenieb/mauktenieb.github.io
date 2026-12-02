/* Polis : garde-robe (été, hiver, accessoires), équipement minimal, bons plans aller-retour */
{
const { $, esc, garde } = window.P;
const ic = (p, w = 2) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;

/* ---------- Données d'inventaire : listes de couleurs par emplacement ---------- */
const INV = () => garde('inventaire') || { ete: {}, hiver: {}, acc: {}, eq: {} };
const COUL = ['#1b1b1b', '#f2f2f0', '#8a8a8a', '#1f3a5f', '#2f6fb3', '#3a9ad9', '#2e7d4f', '#6b6b3a', '#d8c3a0', '#6b4226', '#b8322a', '#e08aa6', '#e6c229', '#e07b28', '#6a3d9a'];
const NOMC = ['noir', 'blanc', 'gris', 'marine', 'bleu', 'ciel', 'vert', 'kaki', 'beige', 'marron', 'rouge', 'rose', 'jaune', 'orange', 'violet'];

/* Silhouette : zones du corps (forme SVG, saisons attendues) */
const ZONES = {
  tete: { n: 'Tête', s: 'eh', f: '<circle cx="60" cy="22" r="15"/>' },
  cou: { n: 'Cou', s: 'h', f: '<rect x="53" y="38" width="14" height="9" rx="3"/>' },
  torse: { n: 'Torse', s: 'eh', f: '<path d="M40 48h40a6 6 0 0 1 6 6v52H34V54a6 6 0 0 1 6-6z"/>' },
  bras: { n: 'Bras', s: 'h', f: '<rect x="18" y="50" width="13" height="58" rx="6.5"/><rect x="89" y="50" width="13" height="58" rx="6.5"/>' },
  mains: { n: 'Mains', s: 'h', f: '<circle cx="24.5" cy="117" r="7"/><circle cx="95.5" cy="117" r="7"/>' },
  bassin: { n: 'Bassin', s: 'eh', f: '<rect x="34" y="108" width="52" height="22" rx="4"/>' },
  jambes: { n: 'Jambes', s: 'eh', f: '<rect x="36" y="132" width="22" height="74" rx="7"/><rect x="62" y="132" width="22" height="74" rx="7"/>' },
  pieds: { n: 'Pieds', s: 'eh', f: '<rect x="30" y="208" width="28" height="11" rx="5.5"/><rect x="62" y="208" width="28" height="11" rx="5.5"/>' },
};
/* Pantin féminin : mêmes zones, autre silhouette (taille marquée, hanches, épaules et membres plus fins) */
const FEM = {
  tete: '<circle cx="60" cy="22" r="14"/>',
  cou: '<rect x="54.5" y="37" width="11" height="10" rx="3"/>',
  torse: '<path d="M43 48h34a6 6 0 0 1 6 6c0 13-6 24-9 34l11 18H35l11-18c-3-10-9-21-9-34a6 6 0 0 1 6-6z"/>',
  bras: '<rect x="22" y="51" width="11" height="56" rx="5.5"/><rect x="87" y="51" width="11" height="56" rx="5.5"/>',
  mains: '<circle cx="27.5" cy="115" r="6"/><circle cx="92.5" cy="115" r="6"/>',
  bassin: '<path d="M35 108h50l3 22H32z"/>',
  jambes: '<path d="M34 132h24l-3 74h-14zM62 132h24l-6 74H65z"/>',
  pieds: '<rect x="35" y="208" width="22" height="10" rx="5"/><rect x="63" y="208" width="22" height="10" rx="5"/>',
};
let corps = garde('inv-corps') || 'h';
const POS = { tete: [82, 14], cou: [76, 44], torse: [60, 84], bras: [10, 78], mains: [10, 124], bassin: [60, 123], jambes: [100, 170], pieds: [100, 216] };
const ACC = {
  lunettes: ['Lunettes', '<circle cx="6.5" cy="13" r="3.5"/><circle cx="17.5" cy="13" r="3.5"/><path d="M10 13h4M3 12l-1-3M21 12l1-3"/>'],
  montre: ['Montre', '<rect x="7" y="7" width="10" height="10" rx="3"/><path d="M9 7l1-4h4l1 4M9 17l1 4h4l1-4M12 10v2l1 1"/>'],
  sac: ['Sac', '<path d="M5 9h14l-1 12H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>'],
  ceinture: ['Ceinture', '<path d="M2 10h20v4H2z"/><rect x="9" y="8" width="6" height="8" rx="1"/>'],
  portefeuille: ['Portefeuille', '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M15 11h6v4h-6a2 2 0 0 1 0-4z"/>'],
  parapluie: ['Parapluie', '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v7a2 2 0 0 0 4 0"/>'],
  bijou: ['Bijou', '<circle cx="12" cy="14" r="6"/><path d="M9 5l3 3 3-3-1-2h-4z"/>'],
  casquette: ['Casquette', '<path d="M4 15a8 8 0 0 1 16 0z"/><path d="M4 15h17"/>'],
};
const EQ = {
  sejour: ['Séjour', {
    canape: ['Canapé', '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M2 12a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2zM5 17v2M19 17v2"/>'],
    table: ['Table', '<path d="M3 8h18M6 8v11M18 8v11"/>'],
    chaise: ['Chaise', '<path d="M7 3v18M7 12h10v9M7 12V3"/>'],
    lampe: ['Lampe', '<path d="M8 3h8l3 8H5zM12 11v8M8 21h8"/>'],
    etagere: ['Étagère', '<path d="M4 3v18M20 3v18M4 8h16M4 14h16M4 20h16"/>'],
  }],
  chambre: ['Chambre', {
    lit: ['Lit', '<path d="M3 6v14M3 16h18v4M21 16v-3a3 3 0 0 0-3-3H10v6"/><circle cx="6.5" cy="12" r="1.5"/>'],
    armoire: ['Armoire', '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M12 3v18M10 12v.01M14 12v.01"/>'],
    oreiller: ['Oreiller', '<path d="M4 8c4-2 12-2 16 0v8c-4 2-12 2-16 0z"/>'],
    drap: ['Draps', '<path d="M4 4h16v16H4zM4 9h16"/>'],
    bureau: ['Bureau', '<path d="M3 9h18M5 9v11M19 9v11M13 9v5h6"/>'],
  }],
  cuisine: ['Cuisine', {
    frigo: ['Réfrigérateur', '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 10h12M9 6v2M9 13v3"/>'],
    plaque: ['Plaques', '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/>'],
    casserole: ['Casserole', '<path d="M3 10h12v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM15 11h6"/>'],
    assiette: ['Vaisselle', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>'],
    couverts: ['Couverts', '<path d="M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2 1-3 4-3 7h3"/>'],
  }],
  bain: ['Salle de bain', {
    serviette: ['Serviette', '<path d="M5 3h14v4H5zM6 7v14h12V7M6 16h12"/>'],
    miroir: ['Miroir', '<ellipse cx="12" cy="10" rx="6" ry="7"/><path d="M12 17v4M8 21h8"/>'],
    savon: ['Savon', '<rect x="4" y="9" width="16" height="9" rx="4"/><circle cx="16" cy="5" r="1.5"/><circle cx="12" cy="4" r="1"/>'],
    brosse: ['Brosse à dents', '<path d="M4 20L16 8M14 4h6v4h-6z"/>'],
    rideau: ['Rideau de douche', '<path d="M3 3h18M5 3v15c2 2 4-2 6 0s4-2 6 0 2 0 2 0V3"/>'],
  }],
  entretien: ['Entretien', {
    balai: ['Balai', '<path d="M14 2l-4 11M6 13h8l2 9H4z"/>'],
    aspirateur: ['Aspirateur', '<path d="M6 3v13M6 16h7a3 3 0 1 1 0 6H6"/><circle cx="17" cy="19" r="2"/>'],
    seau: ['Seau', '<path d="M4 8h16l-2 13H6zM6 8a6 6 0 0 1 12 0"/>'],
    eponge: ['Éponge', '<rect x="3" y="8" width="18" height="9" rx="2"/><path d="M3 12h18"/>'],
    lessive: ['Lessive', '<path d="M8 4h6v3l3 3v11H7V10l1-3z"/><path d="M8 4h-1M7 14h10"/>'],
    papier: ['Papier toilette', '<ellipse cx="9" cy="8" rx="5" ry="5"/><circle cx="9" cy="8" r="1.5"/><path d="M14 8v12H4V8"/>'],
  }],
};

let mode = garde('inv-mode') || 'ete', choix = null;
function sauver(f) { const d = INV(); f(d); garde('inventaire', d); dessiner(); }
const liste = (d, g, k) => (d[g] || {})[k] || [];
const pastilles = l => l.map((c, i) => `<i class="pa" style="background:${esc(c)}" data-i="${i}"></i>`).join('');

/* Garde-robe capsule : tenues harmonieuses = une pièce par zone portée, au plus une couleur vive par tenue (les neutres vont avec tout) */
const NEUTRES = new Set(['#1b1b1b', '#f2f2f0', '#8a8a8a', '#1f3a5f', '#d8c3a0', '#6b4226', '#6b6b3a']);
function tenues(z, zones) {
  const pleines = zones.filter(k => (z[k] || []).length); if (!pleines.length) return 0;
  const N = pleines.map(k => z[k].filter(c => NEUTRES.has(c)).length), vives = new Set(pleines.flatMap(k => z[k].filter(c => !NEUTRES.has(c))));
  const prodN = N.reduce((a, n) => a * n, 1);
  let t = prodN; for (const c of vives) t += pleines.reduce((a, k, i) => a * (N[i] + z[k].filter(x => x === c).length), 1) - prodN;
  return t;
}
function conseil(z, zones) { /* l'achat (zone, couleur) qui ajoute le plus de tenues ; une zone vide passe d'abord */
  const base = tenues(z, zones), vide = zones.find(k => !(z[k] || []).length);
  if (vide) return { base, best: { k: vide, c: '#1b1b1b', g: 0, vide: true } }; /* zone encore nue : une pièce neutre complète la tenue */
  let best = null; const ordre = ['torse', 'jambes', 'pieds', 'bassin', 'bras', 'cou', 'mains', 'tete'];
  for (const k of [...zones].sort((x, y) => ordre.indexOf(x) - ordre.indexOf(y))) for (const c of COUL) { const z2 = { ...z, [k]: [...(z[k] || []), c] }, g = tenues(z2, zones) - base;
    const score = g + ((z[k] || []).length ? 0 : 1e6); if (!best || score > best.s) best = { k, c, g, s: score }; }
  return { base, best };
}
let CONS = null;
function silhouette(d) {
  { const z0 = d[mode] || {}, att0 = Object.entries(ZONES).filter(([, v]) => v.s.includes(mode === 'ete' ? 'e' : 'h')).map(([k]) => k); CONS = conseil(z0, att0).best?.k || null; }
  const z = d[mode] || {}, att = Object.entries(ZONES).filter(([, v]) => v.s.includes(mode === 'ete' ? 'e' : 'h'));
  const couv = att.filter(([k]) => (z[k] || []).length).length, pieces = Object.values(z).reduce((a, l) => a + l.length, 0);
  const svg = Object.entries(ZONES).map(([k, v]) => { const l = z[k] || [], att2 = v.s.includes(mode === 'ete' ? 'e' : 'h');
    return `<g class="zo${l.length ? ' pris' : ''}${CONS === k ? ' conseil' : ''}${att2 ? '' : ' hors'}${choix === 'z:' + k ? ' sel' : ''}" data-z="${k}" role="button" tabindex="0" aria-label="${v.n} ${l.length}" style="--c:${esc(l[l.length - 1] || 'transparent')}">${corps === 'f' ? FEM[k] : v.f}</g>`; }).join('')
    + Object.entries(ZONES).map(([k]) => { const n = (z[k] || []).length; return n ? `<text class="zn" x="${POS[k][0]}" y="${POS[k][1]}">${n}</text>` : ''; }).join('');
  const cs = conseil(z, att.map(([k]) => k));
  return { svg, couv, att: att.length, pieces, coul: new Set(Object.values(z).flat()).size, tenues: cs.base, conseil: cs.best };
}

function dessiner() {
  const z = $('#inv'); if (!z || $('#inventaire').hidden) return; const d = INV();
  document.querySelectorAll('#inv-mode [data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
  let h = '';
  if (mode !== 'eq') {
    const s = silhouette(d), pc = Math.round(100 * s.couv / s.att);
    h += `<div class="inv-corps"><svg viewBox="0 0 120 226" class="humain" role="group" aria-label="Silhouette">${s.svg}</svg>
      <div class="inv-chiffres"><div class="seg inv-corps-c" role="group" aria-label="Pantin"><button type="button" data-corps="h" aria-pressed="${corps === 'h'}" aria-label="Pantin masculin">${ic('<circle cx="10" cy="14" r="6"/><path d="M14.5 9.5 21 3M15 3h6v6"/>')}</button><button type="button" data-corps="f" aria-pressed="${corps === 'f'}" aria-label="Pantin féminin">${ic('<circle cx="12" cy="9" r="6"/><path d="M12 15v7M9 19h6"/>')}</button></div><b class="inv-pc" aria-label="Corps couvert">${pc}<small>%</small></b><a class="inv-k inv-tn" href="https://en.wikipedia.org/wiki/Capsule_wardrobe" target="_blank" rel="noopener noreferrer" aria-label="Tenues possibles selon la garde-robe capsule de Susie Faux, Donna Karan et Courtney Carver">${ic('<path d="M12 4a2 2 0 1 1 2 2c-1 0-2 .8-2 2v1l9 6v2H3v-2l9-6"/>')}<b>${s.tenues}</b><small class="inv-capsule">Faux · Karan · Carver</small></a>${s.conseil ? `<button type="button" class="inv-k inv-sug" data-z="${s.conseil.k}" data-sugc="${s.conseil.c}" aria-label="Achat conseillé : ${ZONES[s.conseil.k].n}, ${NOMC[COUL.indexOf(s.conseil.c)]}${s.conseil.vide ? ', zone encore vide' : `, plus ${s.conseil.g} tenues`}">${ic('<path d="M12 5v14M5 12h14"/>', 2.4)}<i class="pa" style="background:${s.conseil.c}"></i>${s.conseil.vide ? ic('<path d="M4 12l5 5L20 6"/>') : `<b>+${s.conseil.g}</b>`}</button>` : ''}<span class="inv-k" aria-label="Zones couvertes">${ic('<path d="M4 12l5 5L20 6"/>')}${s.couv}/${s.att}</span><span class="inv-k" aria-label="Pièces">${ic('<path d="M8 3l4 2 4-2 5 4-3 4-2-1v11H8V10l-2 1-3-4z"/>')}${s.pieces}</span><span class="inv-k" aria-label="Couleurs">${ic('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>', 1.6)}${s.coul}</span>
      <div class="jauge" aria-hidden="true"><i style="width:${pc}%"></i></div></div></div>
      <div class="inv-acc" role="group" aria-label="Accessoires">${Object.entries(ACC).map(([k, [n, p]]) => { const l = liste(d, 'acc', k);
        return `<button class="it${l.length ? ' pris' : ''}${choix === 'a:' + k ? ' sel' : ''}" data-a="${k}" aria-label="${n} ${l.length}">${ic(p)}<b>${l.length || ''}</b><span class="it-c">${pastilles(l.slice(-4))}</span></button>`; }).join('')}</div>`;
  } else {
    let tot = 0, pris = 0;
    h += `<div class="inv-eq">${Object.entries(EQ).map(([r, [rn, it]]) => { const e = Object.entries(it), p = e.filter(([k]) => liste(d, 'eq', k).length).length; tot += e.length; pris += p;
      return `<div class="piece" role="group" aria-label="${rn}"><div class="piece-t"><span class="piece-i" aria-hidden="true">${ic(e[0][1][1])}</span><b aria-label="${rn} équipé">${Math.round(100 * p / e.length)}<small>%</small></b><div class="jauge"><i style="width:${100 * p / e.length}%"></i></div></div>
        <div class="piece-l">${e.map(([k, [n, ps]]) => { const l = liste(d, 'eq', k); return `<button class="it${l.length ? ' pris' : ''}${choix === 'e:' + k ? ' sel' : ''}" data-e="${k}" aria-label="${n} ${l.length}">${ic(ps)}<b>${l.length || ''}</b><span class="it-c">${pastilles(l.slice(-4))}</span></button>`; }).join('')}</div></div>`; }).join('')}</div>`;
    h = `<div class="inv-tot"><b aria-label="Logement équipé">${Math.round(100 * pris / tot)}<small>%</small></b><span class="inv-k">${ic('<path d="M4 12l5 5L20 6"/>')}${pris}/${tot}</span><div class="jauge"><i style="width:${100 * pris / tot}%"></i></div></div>` + h;
  }
  // palette de l'emplacement choisi
  if (choix) { const [g, k] = choix.split(':'), gr = g === 'z' ? mode : g === 'a' ? 'acc' : 'eq', l = liste(d, gr, k);
    h += `<div class="palette" role="group" aria-label="Ajouter un achat"><div class="pal-n"><b class="pal-c0" aria-label="Achats">${l.length}</b><button class="ico" data-moins="1" aria-label="Retirer le dernier achat"${l.length ? '' : ' disabled'}>${ic('<path d="M6 12h12"/>', 2.4)}</button><button class="ico pal-zero" data-zero="1" aria-label="Remettre à zéro"${l.length ? '' : ' disabled'}>0</button></div><div class="pal-l">${l.map((c, i) => `<button class="pa" style="background:${esc(c)}" data-sup="${i}" aria-label="Retirer ${NOMC[COUL.indexOf(c)] || ''}"></button>`).join('')}</div>
      <div class="pal-c">${COUL.map((c, i) => `<button class="pa" style="background:${c}" data-add="${c}" aria-label="Ajouter ${NOMC[i]}">${ic('<path d="M12 7v10M7 12h10"/>', 2.4)}</button>`).join('')}</div></div>`; }
  z.innerHTML = h;
}
function choisir(c) { choix = choix === c ? null : c; dessiner(); $('#inv .palette')?.scrollIntoView({ block: 'nearest' }); }
$('#inv-mode').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; garde('inv-mode', mode); choix = null; dessiner(); };
$('#inv').addEventListener('click', e => {
  const cb = e.target.closest('[data-corps]'); if (cb) { corps = cb.dataset.corps; garde('inv-corps', corps); dessiner(); return; }
  const t = e.target.closest('[data-z],[data-a],[data-e],[data-add],[data-sup],[data-moins],[data-zero]'); if (!t) return;
  if (t.dataset.z) return choisir('z:' + t.dataset.z); if (t.dataset.a) return choisir('a:' + t.dataset.a); if (t.dataset.e) return choisir('e:' + t.dataset.e);
  const [g, k] = choix.split(':'), gr = g === 'z' ? mode : g === 'a' ? 'acc' : 'eq';
  sauver(d => { d[gr] = d[gr] || {}; const l = d[gr][k] = d[gr][k] || []; if (t.dataset.add) l.push(t.dataset.add); else if (t.dataset.moins) l.pop(); else if (t.dataset.zero) l.length = 0; else l.splice(+t.dataset.sup, 1); if (!l.length) delete d[gr][k]; });
  navigator.vibrate?.(12);
});
$('#inv').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.z) { e.preventDefault(); choisir('z:' + e.target.dataset.z); } });
addEventListener('polis-vue', e => { if (e.detail === 'inventaire') dessiner(); });

/* ---------- Bons plans : aller-retour depuis Toulouse, classés par prix ---------- */
const AVION = '<path d="M2 16l20-6-2-3-7 2-5-6H6l3 7-5 2-2-2H1l1 6z"/>';
const SEJ = '<path d="M3 6v14M3 16h18v4M21 16v-3a3 3 0 0 0-3-3H10v6"/><circle cx="6.5" cy="12" r="1.5"/>';
const PM = m => m === 'avion' ? ic(AVION) : m === 'sejour' ? ic(SEJ) : window.P2.picto(m);
const ZN = { fr: ['France', '<path d="M12 2l8 5v10l-8 5-8-5V7z"/>'], eu: ['Europe', '<circle cx="12" cy="12" r="9" stroke-dasharray="1.5 3.2"/>'], monde: ['Monde', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'], forfait: ['Forfaits transport + hôtel', '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16"/>'] };
let BP = null, filtre = garde('bp-filtre') || { m: ['avion', 'train', 'car', 'sejour'], z: ['fr', 'eu', 'monde', 'forfait'] };
if (!filtre.v2) { filtre.m = [...new Set([...filtre.m, 'sejour'])]; filtre.z = [...new Set([...filtre.z, 'forfait'])]; filtre.v2 = 1; }
const jr = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }).replace('.', ''); };
async function bons() {
  const z = $('#bp'); if (!z) return;
  if (!BP || Date.now() - BP.t > 36e5) try { const r = await fetch('https://raw.githubusercontent.com/MaukTenieb/mauktenieb.github.io/polis-bons-plans/bons-plans.json', { cache: 'no-cache' }); if (r.ok) BP = { t: Date.now(), d: await r.json() }; } catch (e) {}
  document.querySelectorAll('#bp-f [data-fm]').forEach(b => b.setAttribute('aria-pressed', filtre.m.includes(b.dataset.fm)));
  document.querySelectorAll('#bp-f [data-fz]').forEach(b => b.setAttribute('aria-pressed', filtre.z.includes(b.dataset.fz)));
  if (!BP) { z.innerHTML = `<p class="vide pouls" aria-label="Tarifs en cours de collecte">${ic(AVION)}</p>`; return; }
  const l = (BP.d.offres || []).filter(o => filtre.m.includes(o.m) && filtre.z.includes(o.z)).slice(0, 80), max = Math.max(...l.map(o => o.total), 1);
  z.innerHTML = l.length ? `<ol class="bp-l">${l.map(o => {
    const a = (o.aller.d || '').slice(0, 10), r = (o.retour.d || '').slice(0, 10);
    const hotel = `https://www.booking.com/searchresults.fr.html?${new URLSearchParams({ ss: o.v, checkin: a, checkout: r, group_adults: 1, no_rooms: 1, order: 'price' })}`;
    if (o.z === 'forfait') return `<li class="bp bp-fo"><span class="bp-m" aria-label="${o.m}">${PM(o.m)}</span><span class="bp-v"><b>${esc(o.v)}</b>${o.tls ? '<small class="bp-tls">TLS</small>' : ''}</span><span class="bp-d">${o.hotel ? ic(SEJ) : ''}<small>${esc(o.src || '')}</small></span><b class="bp-p">${Math.round(o.total)}<small> €</small></b><span class="bp-j" aria-hidden="true"><i style="width:${Math.max(4, 100 * o.total / max)}%"></i></span><span class="bp-a"><a class="ico" href="${esc(o.lien)}" target="_blank" rel="noopener noreferrer" aria-label="Voir le bon plan">${ic('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>')}</a></span></li>`;
    const hu = o.hotel?.url ? (/^https?:/.test(o.hotel.url) ? o.hotel.url : 'https://www.tripadvisor.fr' + o.hotel.url) : '';
    const ho = o.hotel && typeof o.hotel === 'object' ? `<a class="bp-h" href="${esc(hu || '#')}" target="_blank" rel="noopener noreferrer" aria-label="${esc(o.hotel.n || 'Hôtel')} : ${o.hotel.nuits} nuits, ${Math.round(o.hotel.prix)} €. Transport et hôtel : ${Math.round(o.total_hotel)} €">${ic(SEJ)}${o.hotel.nuits}× ${Math.round(o.hotel.nuit)} € <span class="bp-t">${ic('<path d="M12 5v14M5 12h14"/>')}<b>${Math.round(o.total_hotel)} €</b></span></a>` : '';
    return `<li class="bp"><span class="bp-m" aria-label="${o.m}">${PM(o.m)}</span><span class="bp-v"><b>${esc(o.v)}</b><small>${esc(o.p)}</small></span>
      <span class="bp-d">${a ? `${esc(jr(o.aller.d))} ${ic('<path d="M5 12h14M13 6l6 6-6 6"/>')} ${esc(jr(o.retour.d))}` : `<span class="oi" aria-label="Tarif d'appel, aller-retour">${ic('<path d="M7 7h11l-3-3M17 17H6l3 3"/>')}${esc(o.src || '')}</span>`}${ho}</span>
      <b class="bp-p">${Math.round(o.total)}<small> €</small></b><span class="bp-j" aria-hidden="true"><i style="width:${Math.max(4, 100 * o.total / max)}%"></i></span>
      <span class="bp-a"><a class="ico" href="${esc(o.lien)}" target="_blank" rel="noopener noreferrer" aria-label="Réserver le transport">${ic('<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>')}</a>${a ? `<a class="ico" href="${esc(hotel)}" target="_blank" rel="noopener noreferrer" aria-label="Hôtels à ces dates, du moins cher au plus cher">${ic('<path d="M3 6v14M3 16h18v4M21 16v-3a3 3 0 0 0-3-3H10v6"/><circle cx="6.5" cy="12" r="1.5"/>')}</a>` : ''}</span></li>`; }).join('')}</ol>`
    : `<p class="vide" aria-label="Zéro offre pour ces filtres">${ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6"/>')}</p>`;
  $('#bp-maj').textContent = `⟳ ${new Date(BP.d.maj).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })} · ${esc([...new Set((BP.d.offres || []).map(o => (o.src || '').split(' ')[0]).filter(Boolean))].join(', '))}`;
}
$('#bp-f').innerHTML = ['avion', 'train', 'car', 'sejour'].map(m => `<button type="button" data-fm="${m}" aria-label="${m}">${PM(m)}</button>`).join('') + '<span class="h-sep" aria-hidden="true"></span>'
  + Object.entries(ZN).map(([k, [n, p]]) => `<button type="button" data-fz="${k}" aria-label="${n}">${ic(p)}</button>`).join('');
$('#bp-f').onclick = e => { const b = e.target.closest('[data-fm],[data-fz]'); if (!b) return; const [g, v] = b.dataset.fm ? ['m', b.dataset.fm] : ['z', b.dataset.fz];
  filtre[g] = filtre[g].includes(v) ? filtre[g].filter(x => x !== v) : filtre[g].concat(v); if (!filtre[g].length) filtre[g] = [v]; garde('bp-filtre', filtre); bons(); };
addEventListener('polis-vue', e => { if (e.detail === 'bons') bons(); });
if (location.hash === '#bons') bons();
if (location.hash === '#inventaire') dessiner();
}
