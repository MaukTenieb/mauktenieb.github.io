/* Polis : hémisphère étoilé de la nuit, calculé pour le lieu et l'instant (catalogue Hipparcos via d3-celestial, licence BSD-3).
   Projection stéréographique centrée sur le zénith, nord en haut, est à gauche (ciel vu d'en dessous). Affiché quand le Soleil passe sous -6°. */
{
const { $, esc } = window.P, R = Math.PI / 180;
let CIEL = null;
const charger = async () => CIEL || (CIEL = await fetch('lib/ciel/ciel.json').then(r => r.json()).catch(() => null));
function jd(t) { return t / 864e5 + 2440587.5; }
function horizontales(ra, dec, la, lst) { const H = (lst - ra) * R, d = dec * R, p = la * R;
  const alt = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(H) * Math.sin(p));
  return [alt / R, ((az / R) + 360) % 360]; }
function ciel(t, la, lo, rayon, avecNoms) {
  const lst = (280.46061837 + 360.98564736629 * (jd(t) - 2451545) + lo) % 360;
  const proj = (ra, dec) => { const [alt, az] = horizontales(ra, dec, la, lst); if (alt < -1) return null;
    const r = rayon * Math.tan((90 - alt) * R / 2); return [rayon - r * Math.sin(az * R), rayon - r * Math.cos(az * R), alt]; };
  let g = '';
  for (const seg of CIEL.lignes) { let d = '', ok = 0;
    for (const [ra, de] of seg) { const p = proj(ra, de); if (p) { d += (ok ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); ok = 1; } else ok = 0; }
    if (d) g += `<path d="${d}" class="c-l"/>`; }
  for (const [ra, de, m] of CIEL.etoiles) { const p = proj(ra, de); if (!p) continue;
    g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${Math.max(.45, (rayon / 150) * (2.9 - .55 * m)).toFixed(2)}" class="c-e" opacity="${Math.min(1, .35 + (4.6 - m) / 5).toFixed(2)}"/>`; }
  const pris = [], fs = rayon > 150 ? 9 : 8.5;
  if (avecNoms) for (const [ra, de, m, n] of [...CIEL.noms].sort((a, b) => a[2] - b[2])) { const p = proj(ra, de); if (!p || p[2] < 6 || m > avecNoms) continue;
    const bx = [p[0] + 4, p[1] - 3 - fs, p[0] + 4 + n.length * fs * .58, p[1] - 1]; /* boîte du nom : pas de chevauchement, la plus brillante l'emporte */
    if (pris.some(q => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) continue; pris.push(bx);
    g += `<text x="${bx[0].toFixed(1)}" y="${(p[1] - 3).toFixed(1)}" class="c-n">${esc(n)}</text>`; }
  const c = rayon, k = (x, y, s) => `<text x="${x}" y="${y}" class="c-p" text-anchor="middle">${s}</text>`;
  return `<svg viewBox="-14 -14 ${2 * c + 28} ${2 * c + 28}" role="img" aria-label="Ciel étoilé visible maintenant"><circle cx="${c}" cy="${c}" r="${c}" class="c-fond"/>${g}<circle cx="${c}" cy="${c}" r="${c}" class="c-bord"/>${k(c, -4, 'N')}${k(c, 2 * c + 12, 'S')}${k(-8, c + 4, 'E')}${k(2 * c + 8, c + 4, 'O')}</svg>`;
}
async function dessiner() {
  const L = P.LIEU || ['Toulouse', 43.6045, 1.444], t = Date.now(), nuit = P.hauteur(new Date(t), L[1], L[2]).h < -6;
  const tuile = $('#t-etoiles'), zone = $('#etoiles');
  if (tuile) tuile.hidden = !nuit; if (zone) zone.hidden = !nuit;
  if (!nuit || !(await charger())) return;
  if (tuile && !$('#console').hidden) tuile.innerHTML = ciel(t, L[1], L[2], 120, 1.0);
  if (window.PolisBoussole) requestAnimationFrame(() => PolisBoussole.CAP.h != null && (document.querySelectorAll('#t-etoiles svg, #etoiles svg').forEach(z => { z.style.transform = `rotate(${PolisBoussole.CAP.h + 180}deg)`; z.style.setProperty('--rot', `${PolisBoussole.CAP.h + 180}deg`); })));
  if (zone && !$('#meteo').hidden) zone.innerHTML = ciel(t, L[1], L[2], 240, 1.9) + `<p class="note">${esc(L[0])} · Hipparcos · <a href="https://github.com/ofrohn/d3-celestial">d3-celestial</a> (BSD)</p>`;
}
addEventListener('polis-vue', e => { if (e.detail === 'console' || e.detail === 'meteo') dessiner(); });
dessiner(); setInterval(() => { if (!document.hidden) dessiner(); }, 12e4);
window.PolisEtoiles = { dessiner, ciel, charger };
/* ---------- Viseur : constellations en direct selon l'orientation du téléphone ---------- */
const V = { o: null, az: 180, alt: 35, roll: 0, raf: 0, fov: 62, t0: 0, pts: null, glisse: null };
const dlgV = $('#dlg-viseur'), cv = $('#viseur-cv');
/* matrice d'orientation W3C (ENU) à partir de alpha, beta, gamma */
function matrice(a, b, g) { a *= R; b *= R; g *= R;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  return [[ca * cg - sa * sb * sg, -cb * sa, ca * sg + cg * sa * sb], [cg * sa + ca * sb * sg, ca * cb, sa * sg - ca * cg * sb], [-cb * sg, sb, cb * cg]]; }
function matriceVisee(az, alt, roll) { /* repli sans capteurs : axe de visée -z vers (az, alt) */
  const z = [-Math.cos(alt * R) * Math.sin(az * R), -Math.cos(alt * R) * Math.cos(az * R), -Math.sin(alt * R)];
  let up = [-Math.sin(alt * R) * Math.sin(az * R), -Math.sin(alt * R) * Math.cos(az * R), Math.cos(alt * R)];
  const x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]];
  return [[x[0], up[0], z[0]], [x[1], up[1], z[1]], [x[2], up[2], z[2]]]; }
function enu(alt, az) { return [Math.cos(alt * R) * Math.sin(az * R), Math.cos(alt * R) * Math.cos(az * R), Math.sin(alt * R)]; }
function preparer() { /* coordonnées horizontales de tout le ciel, recalculées toutes les 20 s */
  const L = P.LIEU || ['Toulouse', 43.6045, 1.444], t = Date.now(), lst = (280.46061837 + 360.98564736629 * (jd(t) - 2451545) + L[2]) % 360;
  const h = (ra, de) => { const [alt, az] = horizontales(ra, de, L[1], lst); return enu(alt, az); };
  V.pts = { e: CIEL.etoiles.map(([ra, de, m]) => [h(ra, de), m]), n: CIEL.noms.map(([ra, de, m, n]) => [h(ra, de), m, n]),
    l: CIEL.lignes.map(seg => seg.map(([ra, de]) => h(ra, de))), c: (CIEL.constellations || []).map(([ra, de, n]) => [h(ra, de), n]) };
  V.t0 = t;
}
function dessinerV() {
  V.raf = 0; if (!dlgV.open || !V.pts) return; if (Date.now() - V.t0 > 2e4) preparer();
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#060b1c'; x.fillRect(0, 0, W, H);
  const M = V.o ? matrice(V.o[0], V.o[1], V.o[2]) : matriceVisee(V.az, V.alt);
  const f = (Math.min(W, H) / 2) / Math.tan(V.fov * R / 2), cx = W / 2, cy = H / 2;
  const proj = v => { const d0 = M[0][0] * v[0] + M[1][0] * v[1] + M[2][0] * v[2], d1 = M[0][1] * v[0] + M[1][1] * v[1] + M[2][1] * v[2], d2 = M[0][2] * v[0] + M[1][2] * v[1] + M[2][2] * v[2];
    if (d2 > -0.05) return null; return [cx + f * d0 / -d2, cy - f * d1 / -d2]; };
  /* sol sous l'horizon */
  x.fillStyle = 'rgba(20,24,18,.85)'; x.beginPath(); let premier = true;
  for (let az = 0; az <= 360; az += 3) { const p = proj(enu(0, az)); if (!p) { premier = true; continue; } premier ? x.moveTo(p[0], p[1]) : x.lineTo(p[0], p[1]); premier = false; }
  x.strokeStyle = 'rgba(200,170,110,.7)'; x.lineWidth = 1.2; x.stroke();
  x.font = '700 15px "Atkinson Hyperlegible", system-ui'; x.fillStyle = '#e0765f'; x.textAlign = 'center';
  for (const [n, az] of [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]]) { const p = proj(enu(0, az)); if (p) x.fillText(n, p[0], p[1] + 18); }
  x.strokeStyle = 'rgba(111,134,201,.5)'; x.lineWidth = 1;
  for (const seg of V.pts.l) { x.beginPath(); let ok = false; for (const v of seg) { const p = v[2] > -0.01 ? proj(v) : null; if (!p) { ok = false; continue; } ok ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); ok = true; } x.stroke(); }
  for (const [v, m] of V.pts.e) { if (v[2] < -0.01) continue; const p = proj(v); if (!p || p[0] < -5 || p[0] > W + 5 || p[1] < -5 || p[1] > H + 5) continue;
    x.globalAlpha = Math.min(1, .35 + (4.6 - m) / 5); x.fillStyle = '#fff8e8'; x.beginPath(); x.arc(p[0], p[1], Math.max(.7, 3.2 - .6 * m), 0, 7); x.fill(); }
  x.globalAlpha = 1; x.textAlign = 'left'; x.font = '600 13px "Atkinson Hyperlegible", system-ui'; x.fillStyle = '#e9d9a6';
  const pris = []; for (const [v, m, n] of [...V.pts.n].sort((a, b) => a[1] - b[1])) { if (m > 2.1 || v[2] < 0.02) continue; const p = proj(v); if (!p) continue;
    const w = x.measureText(n).width, bx = [p[0] + 6, p[1] - 18, p[0] + 6 + w, p[1] - 2]; if (pris.some(q => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) continue; pris.push(bx); x.fillText(n, p[0] + 6, p[1] - 5); }
  x.textAlign = 'center'; x.font = 'italic 600 14px "Atkinson Hyperlegible", system-ui'; x.fillStyle = 'rgba(150,175,235,.9)';
  for (const [v, n] of V.pts.c) { if (v[2] < 0.03) continue; const p = proj(v); if (p) x.fillText(n.replace(/ /g, ' '), p[0], p[1]); }
  /* réticule et visée */
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(cx, cy, 14, 0, 7); x.stroke();
  const vis = [-M[0][2], -M[1][2], -M[2][2]], az = (Math.atan2(vis[0], vis[1]) / R + 360) % 360, alt = Math.asin(Math.max(-1, Math.min(1, vis[2]))) / R;
  $('#viseur-cap').textContent = `${Math.round(az)}° · ${Math.round(alt)}°`;
  V.raf = requestAnimationFrame(dessinerV);
}
function capteur(e) { if (e.alpha == null) return; let a = e.alpha;
  if (e.webkitCompassHeading != null) a = 360 - e.webkitCompassHeading; /* iOS : cap boussole absolu */
  const n = [a, e.beta, e.gamma]; V.o = V.o ? V.o.map((v, i) => i === 0 ? v + ((((n[0] - v) % 360) + 540) % 360 - 180) * .25 : v + (n[i] - v) * .25) : n; }
async function ouvrirViseur() {
  if (!(await charger())) return; preparer(); dlgV.showModal();
  try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch (e) {}
  addEventListener('deviceorientationabsolute', capteur); addEventListener('deviceorientation', e => { if (e.absolute || e.webkitCompassHeading != null) capteur(e); });
  if (!V.raf) V.raf = requestAnimationFrame(dessinerV);
}
$('#viseur-btn')?.addEventListener('click', ouvrirViseur); $('#t-etoiles-v')?.addEventListener('click', ouvrirViseur);
$('#viseur-fermer')?.addEventListener('click', () => { dlgV.close(); removeEventListener('deviceorientationabsolute', capteur); V.o = null; });
cv?.addEventListener('pointerdown', e => { V.glisse = [e.clientX, e.clientY, V.az, V.alt]; cv.setPointerCapture(e.pointerId); });
cv?.addEventListener('pointermove', e => { if (!V.glisse || V.o) return; const k = V.fov / cv.clientHeight;
  V.az = (V.glisse[2] - (e.clientX - V.glisse[0]) * k + 360) % 360; V.alt = Math.max(-10, Math.min(89, V.glisse[3] + (e.clientY - V.glisse[1]) * k)); });
cv?.addEventListener('pointerup', () => { V.glisse = null; });
cv?.addEventListener('wheel', e => { e.preventDefault(); V.fov = Math.max(25, Math.min(110, V.fov * (e.deltaY > 0 ? 1.08 : .93))); }, { passive: false });
window.PolisViseur = { ouvrirViseur, V };
/* ---------- Boussole : cap du téléphone, tuile du tableau de bord, hémisphère qui tourne ---------- */
const CAP = { h: null, raf: 0 };
const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
function lireCap(e) {
  if (e.gps != null) { if (CAP.src === 'aimant' && Date.now() - CAP.t < 5e3) return; CAP.src = 'gps'; } else CAP.src = 'aimant';
  CAP.t = Date.now();
  let h = e.gps != null ? e.gps - (screen.orientation?.angle || 0) : e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null ? 360 - e.alpha : null;
  if (h == null) return; h = (h + (screen.orientation?.angle || 0) + 360) % 360;
  CAP.h = CAP.h == null ? h : (CAP.h + ((((h - CAP.h) % 360) + 540) % 360 - 180) * .2 + 360) % 360;
  if (!CAP.raf) CAP.raf = requestAnimationFrame(appliquerCap);
}
function appliquerCap() {
  CAP.raf = 0; const h = CAP.h; if (h == null) return;
  const t = $('#t-cap'); if (t) { t.querySelector('.cap-rose').style.transform = `rotate(${-h}deg)`; t.querySelector('.cap-deg').textContent = Math.round(h) + '°'; t.querySelector('.cap-card').textContent = CARD[Math.round(h / 45) % 8]; t.classList.add('actif'); }
  for (const z of document.querySelectorAll('#t-etoiles svg, #etoiles svg')) { z.style.transform = `rotate(${h + 180}deg)`; z.style.setProperty('--rot', `${h + 180}deg`); } /* convention du planisphère : l'horizon que tu regardes passe en bas, la gauche reste ta gauche */
  for (const z of document.querySelectorAll('.cap-haut')) z.textContent = CARD[Math.round(h / 45) % 8] + ' ' + Math.round(h) + '°';
}
/* écoute toujours ; iOS n'envoie les mesures qu'après l'autorisation donnée par un tap sur la boussole */
addEventListener('deviceorientationabsolute', lireCap); addEventListener('deviceorientation', lireCap);
let capteurAbs = null;
async function activerCap() {
  try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch (e) {}
  /* repli : capteur d'orientation absolue (Chrome, Brave, Samsung sur Android) si l'événement d'orientation reste muet */
  setTimeout(() => { if (CAP.h != null || capteurAbs || !('AbsoluteOrientationSensor' in window)) return;
    try { capteurAbs = new AbsoluteOrientationSensor({ frequency: 20, referenceFrame: 'screen' });
      capteurAbs.addEventListener('reading', () => { const [x, y, z, w] = capteurAbs.quaternion, a = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) / R;
        lireCap({ alpha: (a + (screen.orientation?.angle || 0) + 360) % 360, absolute: true, type: 'deviceorientationabsolute' }); });
      capteurAbs.addEventListener('error', () => { capteurAbs = null; $('#t-cap')?.classList.add('muet'); });
      capteurAbs.start(); } catch (e) { $('#t-cap')?.classList.add('muet'); } }, 1200);
}
activerCap();
$('#t-cap')?.addEventListener('click', activerCap);
$('#t-etoiles')?.addEventListener('click', e => { if (CAP.h == null) { e.preventDefault(); activerCap(); } });
const capTuile = () => { const t = $('#t-cap'); if (!t || t.innerHTML) return;
  t.innerHTML = `<svg class="cap-rose" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" class="cap-c"/>${[...Array(36)].map((_, i) => `<path d="M50 ${i % 9 ? 7 : 4}v${i % 9 ? 4 : 8}" transform="rotate(${i * 10} 50 50)" class="cap-t"/>`).join('')}
    <g class="cap-soleil"><circle cx="50" cy="13" r="5.5"/></g><path d="M50 14 58 50 50 46 42 50z" class="cap-n"/><path d="M50 86 58 50 50 54 42 50z" class="cap-s"/><text x="50" y="30" class="cap-l">N</text></svg>
    <span class="cap-v"><b class="cap-deg">—</b><small class="cap-card"></small></span>`; };
capTuile();
/* Partout, même sans capteur : soleil placé sur la rose à son azimut réel (boussole solaire), cap du GPS en mouvement, magnétomètre quand il existe */
function soleilRose() {
  const t = $('#t-cap'); if (!t) return; const L = P.LIEU || ['Toulouse', 43.6045, 1.444], s = P.hauteur(new Date(), L[1], L[2]), g = t.querySelector('.cap-soleil');
  g.style.display = s.h > -3 ? '' : 'none'; g.setAttribute('transform', `rotate(${s.az.toFixed(1)} 50 50)`);
  if (CAP.h == null || Date.now() - (CAP.t || 0) > 15e3) { /* sans cap mesuré : rose fixe, nord en haut, et la direction du soleil */
    t.querySelector('.cap-rose').style.transform = 'rotate(0deg)'; t.classList.remove('actif'); t.classList.add('fixe');
    t.querySelector('.cap-deg').textContent = s.h > -3 ? Math.round(s.az) + '°' : '—'; t.querySelector('.cap-card').textContent = s.h > -3 ? CARD[Math.round(s.az / 45) % 8] : '';
    t.setAttribute('aria-label', s.h > -3 ? `Boussole : soleil à ${Math.round(s.az)}°` : 'Boussole'); }
  else { t.classList.remove('fixe'); t.setAttribute('aria-label', 'Boussole : cap ' + Math.round(CAP.h) + '°'); }
}
soleilRose(); setInterval(soleilRose, 15e3);
(async () => { try { if ((await navigator.permissions?.query({ name: 'geolocation' }))?.state !== 'granted') return;
  navigator.geolocation.watchPosition(p => { const c = p.coords; if (c.heading != null && !isNaN(c.heading) && (c.speed || 0) > .8) lireCap({ gps: c.heading }); }, () => {}, { enableHighAccuracy: true, maximumAge: 5e3 }); } catch (e) {} })();
window.PolisBoussole = { CAP, lireCap, activerCap };


}
