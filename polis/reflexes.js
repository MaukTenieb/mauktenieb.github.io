/* Polis : réflexes. Figurine Insert Koin selon le ciel (parapluie, sommeil, saut sur bon plan), « pars maintenant »
   (notification à l'heure de départ calculée, alarme dans le calendrier du téléphone), mode hors ligne (service worker). */
{
const { $, esc, garde, hm } = window.P;
const svg = (p, c = '') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;

/* ---------- Hors ligne ---------- */
if ('serviceWorker' in navigator) addEventListener('load', async () => { try { await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
  /* appli installée : mise à jour des données en arrière-plan, même fermée (Chrome, Brave, Edge, Samsung) */
  try { if (reg.periodicSync && (await navigator.permissions.query({ name: 'periodic-background-sync' })).state === 'granted') await reg.periodicSync.register('polis-maj', { minInterval: 36e5 }); } catch (e) {}
  addEventListener('online', () => { reg.active?.postMessage('rafraichir'); reg.sync?.register('polis-maj').catch(() => {}); });
} catch (e) {} });
/* installation : bouton visible tant que Polis n'est pas installée */
const autonome = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let invite = null; const btnI = $('#installer');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; if (btnI) btnI.hidden = false; });
addEventListener('appinstalled', () => { if (btnI) btnI.hidden = true; invite = null; });
/* Android hors appli (Brave compris) : le bouton télécharge l'appli Android de Polis, qui lit elle-même la boussole du téléphone */
const APK = 'https://github.com/MaukTenieb/mauktenieb.github.io/releases/latest/download/polis.apk';
const androidWeb = /Android/i.test(navigator.userAgent) && !/PolisAndroid/.test(navigator.userAgent);
if (btnI && androidWeb && !autonome()) { btnI.hidden = false; btnI.setAttribute('aria-label', 'Installer l\'appli Polis pour Android'); }
btnI?.addEventListener('click', async () => { if (invite) { invite.prompt(); const r = await invite.userChoice; if (r.outcome === 'accepted') btnI.hidden = true; invite = null; }
  else if (androidWeb) location.href = APK;
  else if (/iphone|ipad|ipod/i.test(navigator.userAgent)) P.toast('Partager ⎋, puis « Sur l\'écran d\'accueil »');
  else P.toast('Menu ⋮, puis « Ajouter à l\'écran d\'accueil » ou « Installer l\'application »'); });
const reseau = () => document.documentElement.classList.toggle('hors-ligne', !navigator.onLine);
addEventListener('online', reseau); addEventListener('offline', reseau); reseau();

/* ---------- Figurine météo ---------- */
const ik = document.querySelector('.nav-ik'), fx = document.createElement('i'); fx.className = 'ik-fx'; fx.setAttribute('aria-hidden', 'true'); ik?.append(fx);
/* Picto du temps (dessins originaux de Polis) posé dans le coin du bouton : soleil, nuage, pluie, neige */
const PIC = {
  soleil: '<circle cx="12" cy="12" r="4.5" fill="#e6b422" stroke="#e6b422"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="#e6b422"/>',
  nuage: '<path d="M7 18h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18z" fill="#c9cdd3" stroke="#8a9099"/>',
  pluie: '<path d="M7 14h10a3.6 3.6 0 0 0 .4-7.2A5 5 0 0 0 7.8 8.2 3 3 0 0 0 7 14z" fill="#c9cdd3" stroke="#8a9099"/><path d="M8.5 17l-1 3M12.5 17l-1 3M16.5 17l-1 3" stroke="#2f6fb3"/>',
  neige: '<path d="M7 14h10a3.6 3.6 0 0 0 .4-7.2A5 5 0 0 0 7.8 8.2 3 3 0 0 0 7 14z" fill="#c9cdd3" stroke="#8a9099"/><g fill="#8fb8de" stroke="none"><circle cx="8" cy="18.5" r="1.4"/><circle cx="12" cy="20.5" r="1.4"/><circle cx="16" cy="18.5" r="1.4"/></g>',
};
const genre = (w, jour) => w >= 71 && w <= 77 || w === 85 || w === 86 ? 'neige' : w >= 51 && w <= 67 || w >= 80 && w <= 82 || w >= 95 ? 'pluie' : w >= 2 ? 'nuage' : jour ? 'soleil' : '';
function humeur() {
  const m = window.METEO_C; if (!m?.c || !ik) return;
  const h = m.a?.hourly || {}, now = Date.now(); let pluie = (m.c.precipitation || 0) >= .1;
  (h.time || []).forEach((t, i) => { const d = P.dateParis(t.slice(0, 10), t.slice(11, 16)); if (d >= now - 18e5 && d <= now + 36e5 && (h.precipitation?.[i] || 0) >= .2) pluie = true; });
  let k = genre(m.c.weather_code, m.c.is_day !== 0); if (pluie && k !== 'neige') k = 'pluie';
  fx.innerHTML = k ? `<svg class="ik-temps" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${PIC[k]}</svg>` : '';
  ik.dataset.temps = k;
}
addEventListener('polis-meteo', humeur); humeur(); setInterval(humeur, 6e5);
async function saut() {
  try { const r = await fetch('https://raw.githubusercontent.com/MaukTenieb/mauktenieb.github.io/polis-bons-plans/bons-plans.json', { cache: 'no-cache' }); if (!r.ok) return;
    const l = (await r.json()).offres || [], min = Math.min(...l.filter(o => o.z !== 'forfait').map(o => o.total)); if (!isFinite(min)) return;
    const avant = garde('bp-min'); garde('bp-min', min);
    if (avant && min < avant - .5 && ik) { ik.classList.remove('ik-saut'); void ik.offsetWidth; ik.classList.add('ik-saut'); ik.dataset.bp = Math.round(min) + ' €'; }
  } catch (e) {}
}
setTimeout(saut, 4000); setInterval(saut, 36e5);

/* ---------- Pars maintenant ---------- */
const AVANT = 10 * 6e4; /* prévenir 10 min avant l'heure de départ */
const envoyes = () => new Set(garde('notifs') || []);
function partir(r) { return Date.parse(r.it.startTime); }
function texte(r, titre) { const l = (r.it.legs || []).filter(g => g.mode !== 'WALK')[0];
  return { titre: `${hm(partir(r))} ↦ ${titre || r.dest?.n || ''}`, corps: `${l ? (l.routeShortName || l.displayName || '') + ' ' + (l.from?.name || '') + ' → ' + (l.headsign || l.to?.name || '') + ' · ' : ''}${hm(Date.parse(r.it.endTime))} ${r.dest?.n || ''}` }; }
async function notifier(cle, r) {
  const ev = [...P.EV, ...P.EXT].find(e => cle.startsWith(e.id + '|')), t = texte(r, ev?.t);
  const o = { body: t.corps, tag: 'pars-' + cle, icon: 'icone-192.png', badge: 'icone-192.png', vibrate: [120, 60, 120], requireInteraction: true };
  if (window.PolisNatif) { PolisNatif.notifier(t.titre, t.corps, o.tag); return; } /* appli Android : notification native */
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await reg.showNotification(t.titre, o); else new Notification(t.titre, o); } catch (e) {}
}
function verifier() {
  if (!garde('notif-on') || (!window.PolisNatif && window.Notification?.permission !== 'granted')) return;
  const vu = envoyes(), now = Date.now();
  for (const [cle, r] of P.TRAJETS) { if (cle.startsWith('libre|') || !r?.it) continue; const d = partir(r);
    if (now >= d - AVANT && now < d + 3e5 && !vu.has(cle + '@' + d)) { vu.add(cle + '@' + d); notifier(cle, r); } }
  garde('notifs', [...vu].slice(-200));
}
setInterval(verifier, 3e4); document.addEventListener('visibilitychange', verifier);
const cloche = $('#notif-btn');
function etatCloche() { if (!cloche) return; const on = !!garde('notif-on') && (!!window.PolisNatif || window.Notification?.permission === 'granted'); cloche.setAttribute('aria-pressed', on); }
cloche?.addEventListener('click', async () => {
  if (window.PolisNatif) { const on = !garde('notif-on'); garde('notif-on', on); if (on) PolisNatif.demanderNotifications(); etatCloche(); if (on) verifier(); return; }
  if (!('Notification' in window)) { P.toast('Notifications indisponibles sur ce navigateur'); return; }
  if (garde('notif-on') && Notification.permission === 'granted') { garde('notif-on', false); etatCloche(); return; }
  const p = await Notification.requestPermission(); garde('notif-on', p === 'granted'); etatCloche(); if (p === 'granted') verifier();
});
etatCloche();

/* Alarme dans le calendrier du téléphone : fichier .ics avec rappels à -10 min et à l'heure de départ */
const ics = d => new Date(d).toISOString().replace(/[-:]|\.\d+/g, '');
$('#pt-alarme')?.addEventListener('click', async () => {
  const r = P.courant; if (!r?.it) return; const d = partir(r), t = texte(r);
  const s = v => String(v).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const c = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Polis//FR', 'BEGIN:VEVENT', `UID:polis-${d}-${Math.random().toString(36).slice(2)}`, `DTSTAMP:${ics(Date.now())}`,
    `DTSTART:${ics(d)}`, `DTEND:${ics(Date.parse(r.it.endTime))}`, `SUMMARY:${s(t.titre)}`, `DESCRIPTION:${s(t.corps)}`, `LOCATION:${s(r.dest?.n || '')}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${s(t.titre)}`, 'TRIGGER:-PT10M', 'END:VALARM', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${s(t.titre)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const f = new File([c], `partir-${hm(d).replace(':', 'h')}.ics`, { type: 'text/calendar' });
  if (window.PolisNatif) { const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); PolisNatif.partager(f.name, f.type || 'application/octet-stream', btoa(s)); return;  }
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
});
window.PolisReflexes = { humeur, verifier, texte };
}
