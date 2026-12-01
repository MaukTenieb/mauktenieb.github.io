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
  if (zone && !$('#meteo').hidden) zone.innerHTML = ciel(t, L[1], L[2], 240, 1.9) + `<p class="note">${esc(L[0])} · Hipparcos · <a href="https://github.com/ofrohn/d3-celestial">d3-celestial</a> (BSD)</p>`;
}
addEventListener('polis-vue', e => { if (e.detail === 'console' || e.detail === 'meteo') dessiner(); });
dessiner(); setInterval(() => { if (!document.hidden) dessiner(); }, 12e4);
window.PolisEtoiles = { dessiner, ciel, charger };
}
