/* À voir plus tard : vidéos YouTube mises de côté. Ajout par partage depuis l'appli YouTube (appli Polis Android, Polis installée : ?text=…&url=…&title=…),
   par liens collés ou par fichier (export Takeout « Watch later », liste de liens). La liste reste dans l'appareil. */
{
const { $, esc, garde, toast } = window.P;
const I = p => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
const RX = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*?&)?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})(?![\w-])/g;
const RXID = /(?:^|[\s,;"'])([\w-]{11})(?=[\s,;"']|$)/gm;
let L = garde('avoir') || [], q = '', enCours = false;

/* Identifiants trouvés dans un texte : liens YouTube, ou à défaut identifiants nus d'un export Takeout (CSV) */
function ids(txt) {
  const s = new Set(); for (const m of txt.matchAll(RX)) s.add(m[1]);
  if (!s.size) for (const m of txt.matchAll(RXID)) if (/[\d_-]/.test(m[1]) || /[a-z][A-Z]/.test(m[1])) s.add(m[1]);
  return [...s];
}
function ajouter(l) {
  const deja = new Set(L.map(v => v.id)), n = l.filter(id => !deja.has(id));
  const t = Date.now(); L = n.map((id, i) => ({ id, ts: t - i })).concat(L); garde('avoir', L);
  toast(n.length ? `${n.length} vidéo${n.length > 1 ? 's' : ''} ajoutée${n.length > 1 ? 's' : ''}` : 'Déjà dans la liste');
  rendu(); details(); return n.length;
}
/* Titre et chaîne par oEmbed (public, sans clé) ; une vidéo privée ou supprimée garde son seul identifiant */
async function details() {
  if (enCours) return; enCours = true;
  try {
    const manque = L.filter(v => v.t == null && !v.e);
    for (let i = 0; i < manque.length; i += 4) {
      await Promise.all(manque.slice(i, i + 4).map(async v => {
        try { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v.id)}`);
          if (r.ok) { const j = await r.json(); v.t = j.title || ''; v.a = j.author_name || ''; } else if (r.status === 401 || r.status === 403 || r.status === 404) v.e = 1;
        } catch (e) { /* hors ligne : on réessaiera */ }
      }));
      garde('avoir', L); rendu();
    }
  } finally { enCours = false; }
}
function rendu() {
  const ul = $('#av-l'); if (!ul) return;
  const m = q ? L.filter(v => `${v.t || ''} ${v.a || ''} ${v.id}`.toLowerCase().includes(q)) : L;
  $('#av-n').textContent = L.length ? (q ? `${m.length} / ${L.length}` : L.length) : '';
  ul.innerHTML = m.map(v => `<li data-id="${v.id}"><a class="av-v" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">
    <span class="av-img"><img src="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg" alt="" loading="lazy" width="320" height="180"></span>
    <span class="av-tx"><span class="av-t">${esc(v.t || (v.e ? 'Vidéo indisponible' : v.id))}</span><small>${esc(v.a || '')}</small></span></a>
    <button type="button" class="ico av-x" aria-label="Vue : retirer de la liste">${I('<path d="M5 12l5 5L20 7"/>')}</button></li>`).join('')
    || `<li class="av-vide">${I('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>')}</li>`;
}
function init() {
  $('#av-f').onsubmit = e => { e.preventDefault(); const l = ids($('#av-in').value); if (!l.length) { $('#av-in').select(); return; } ajouter(l); $('#av-in').value = ''; };
  $('#av-in').onpaste = () => setTimeout(() => { const l = ids($('#av-in').value); if (l.length) { ajouter(l); $('#av-in').value = ''; } }, 0);
  $('#av-fi').onchange = async e => { const f = e.target.files[0]; if (!f) return; const l = ids(await f.text()); e.target.value = ''; if (l.length) ajouter(l.reverse()); else toast('Aucune vidéo YouTube dans ce fichier'); };
  $('#av-q').oninput = e => { q = e.target.value.trim().toLowerCase(); rendu(); };
  $('#av-l').onclick = e => { const b = e.target.closest('.av-x'); if (!b) return; const id = b.closest('li').dataset.id, i = L.findIndex(v => v.id === id), v = L[i];
    L.splice(i, 1); garde('avoir', L); rendu(); toast('Retirée', () => { L.splice(i, 0, v); garde('avoir', L); rendu(); }); };
  rendu(); details();
}
/* Arrivée par le partage (Web Share Target ou appli Android) */
function partage() {
  const p = new URLSearchParams(location.search); if (!['title', 'text', 'url'].some(k => p.has(k))) return;
  const l = ids([p.get('title'), p.get('text'), p.get('url')].filter(Boolean).join(' '));
  history.replaceState(null, '', location.pathname + '#avoir'); dispatchEvent(new HashChangeEvent('hashchange'));
  if (l.length) ajouter(l); else toast('Aucune vidéo YouTube dans ce partage');
}
init(); partage();
addEventListener('polis-vue', e => { if (e.detail === 'avoir') { L = garde('avoir') || L; rendu(); details(); } });
}
