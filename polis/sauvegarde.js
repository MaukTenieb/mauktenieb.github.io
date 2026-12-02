/* Polis : sauvegarde. Instantanés quotidiens dans le téléphone (IndexedDB, 14 jours), stockage persistant,
   copie chiffrée (AES-256-GCM, PBKDF2-SHA-256 600 000 tours) envoyée d'un tap vers Drive, mail, WhatsApp, Fichiers, et restauration. */
{
const { $, esc, garde } = window.P;
const PRE = 'polis.', GARDER = 14, RAPPEL = 7 * 864e5;
const etat = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE) && !k.startsWith(PRE + 'sv-')) o[k] = localStorage.getItem(k); } return o; };
const empreinte = o => { let h = 0; const s = JSON.stringify(o); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
function base() { return new Promise((ok, ko) => { const r = indexedDB.open('polis-sauvegarde', 1); r.onupgradeneeded = () => r.result.createObjectStore('inst', { keyPath: 't' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); }
async function tx(mode, f) { const db = await base(); return new Promise((ok, ko) => { const t = db.transaction('inst', mode), s = t.objectStore('inst'), r = f(s); t.oncomplete = () => ok(r?.result); t.onerror = () => ko(t.error); }); }
const liste = async () => ((await tx('readonly', s => s.getAll())) || []).sort((a, b) => b.t - a.t);
async function instantane(force) {
  try { const o = etat(), h = empreinte(o), l = await liste();
    if (!force && l[0]?.h === h) return;
    const jour = t => new Date(t).toDateString(); let reste = l;
    if (!force && l[0] && jour(l[0].t) === jour(Date.now())) { await tx('readwrite', s => s.delete(l[0].t)); reste = l.slice(1); } /* un instantané par jour, le dernier état du jour */
    await tx('readwrite', s => s.put({ t: Date.now(), h, o, n: Object.keys(o).length }));
    for (const x of reste.slice(GARDER - 1)) await tx('readwrite', s => s.delete(x.t));
  } catch (e) {}
}
/* chiffrement */
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), deb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function cle(mdp, sel) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: 600000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function chiffrer(o, mdp) { const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cle(mdp, sel), new TextEncoder().encode(JSON.stringify(o)));
  return JSON.stringify({ polis: 1, kdf: 'PBKDF2-SHA256-600000', s: b64(sel), iv: b64(iv), c: b64(c) }); }
async function dechiffrer(txt, mdp) { const j = JSON.parse(txt); if (!j.c) return j.o || j;
  const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(j.iv) }, await cle(mdp, deb64(j.s)), deb64(j.c)); return JSON.parse(new TextDecoder().decode(p)); }
function restaurer(o) { for (const k of Object.keys(etat())) localStorage.removeItem(k); for (const [k, v] of Object.entries(o)) if (k.startsWith(PRE)) localStorage.setItem(k, v); location.reload(); }

/* interface */
const dlg = $('#dlg-sv'), voyant = () => { const t = garde('sv-ext') || 0; $('#sv-btn').classList.toggle('retard', Date.now() - t > RAPPEL); };
const jd = t => new Date(t).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
async function ouvrir() {
  await instantane(); const l = await liste(), ext = garde('sv-ext');
  $('#sv-ext').textContent = ext ? jd(ext) : '—';
  $('#sv-pers').dataset.ok = String(!!(await navigator.storage?.persisted?.()));
  $('#sv-l').innerHTML = l.map(x => `<li><span>${esc(jd(x.t))}</span><small>${x.n}</small><button type="button" class="ico" data-t="${x.t}" aria-label="Restaurer l'instantané du ${esc(jd(x.t))}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></button></li>`).join('');
  $('#sv-msg').textContent = ''; $('#sv-mdp-z').hidden = true; dlg.showModal();
}
const msg = (t, ok) => { const z = $('#sv-msg'); z.textContent = t; z.dataset.ok = ok ? '1' : '0'; };
$('#sv-btn').onclick = ouvrir;
$('#sv-fermer').onclick = () => dlg.close();
$('#sv-envoi').onclick = async () => {
  /* le mot de passe ne sert qu'à chiffrer la copie : demandé une seule fois, puis gardé sur ce téléphone */
  const saisi = $('#sv-mdp').value, mdp = saisi || garde('sv-k') || '';
  if (mdp.length < 8) { $('#sv-mdp-z').hidden = false; msg('', true); $('#sv-mdp').focus(); return; }
  if (saisi) { garde('sv-k', saisi); $('#sv-mdp').value = ''; $('#sv-mdp-z').hidden = true; }
  const txt = await chiffrer(etat(), mdp), nom = `polis-${new Date().toISOString().slice(0, 10)}.polis.json`, f = new File([txt], nom, { type: 'application/json' });
  let fait = false;
  if (window.PolisNatif) { const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); PolisNatif.partager(f.name, f.type || 'application/octet-stream', btoa(s)); fait = true;  }
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); fait = true; } } catch (e) { if (e.name === 'AbortError') return; }
  if (!fait) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); }
  garde('sv-ext', Date.now()); voyant(); $('#sv-ext').textContent = jd(Date.now()); msg('✓ ' + nom, true);
};
$('#sv-imp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const o = await dechiffrer(await f.text(), $('#sv-mdp').value || garde('sv-k') || ''); await instantane(true); restaurer(o); }
  catch (x) { $('#sv-mdp-z').hidden = false; msg(x.name === 'OperationError' ? '' : '⚠ ' + f.name, false); $('#sv-mdp').focus(); } };
$('#sv-l').onclick = async e => { const b = e.target.closest('[data-t]'); if (!b) return; const x = (await liste()).find(y => y.t === +b.dataset.t); if (!x) return; await instantane(true); restaurer(x.o); };

navigator.storage?.persist?.().catch(() => {});
instantane(); voyant(); setInterval(() => { if (!document.hidden) instantane(); }, 36e5);
addEventListener('pagehide', () => instantane());
window.PolisSauvegarde = { instantane, liste, chiffrer, dechiffrer };
}
