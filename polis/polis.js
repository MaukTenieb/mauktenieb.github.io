// Polis — code MIT. La page refuse d'être affichée dans le cadre d'un autre site.
try{if(top!==self)top.location.replace(self.location.href)}catch(e){document.documentElement.hidden=true}
{
const DONNEES='https://raw.githubusercontent.com/MaukTenieb/mauktenieb.github.io/polis-donnees/';
const $=s=>document.querySelector(s);
const hex=c=>/^[0-9A-Fa-f]{6}$/.test(c||'')?'#'+c:null; // couleurs venues des flux : six chiffres hexadécimaux ou rien
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const garde=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('polis.'+k));localStorage.setItem('polis.'+k,JSON.stringify(v))}catch(e){return null}};
const hm=t=>new Date(t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'});
const sansAccent=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[-'’]/g,' ');

/* ---------- Dates ---------- */
const EQ='22332233223322332233223322332223222322232223222322232223222322222222222222222222222222222222222222222223332333233323332333223322332233223322332233223322332223222322232223222322232223222322222222222222223';
const MOIS=['vendémiaire','brumaire','frimaire','nivôse','pluviôse','ventôse','germinal','floréal','prairial','messidor','thermidor','fructidor'];
const romain=n=>[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']].reduce((s,[v,l])=>{while(n>=v){s+=l;n-=v}return s},'');
function republicain(d){
  let y=d.getFullYear();const eq=a=>Date.UTC(a,8,20+(+EQ[a-2000]||2));
  const j=Date.UTC(y,d.getMonth(),d.getDate());if(j<eq(y))y--;
  const n=Math.round((j-eq(y))/864e5),m=Math.floor(n/30),q=n%30+1,an='an '+romain(y-1791);
  return m<12?(q===1?'1er':q)+' '+MOIS[m]+' '+an:(n-359)+(n===360?'er':'e')+' jour complémentaire '+an;
}
function horloge(){
  const d=new Date(),p=new Date(d.toLocaleString('en-US',{timeZone:'Europe/Paris'}));
  let g=d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Paris'});
  if(p.getDate()===1)g=g.replace(/ 1 /,' 1er ');
  $('#greg').textContent=g;$('#heure').textContent=hm(d);$('#rep').textContent=republicain(p);
}

/* ---------- Navigation ---------- */
const VUES=['console','meteo','planning','trajet','postits','hiit','duo','avoir','vie','inventaire','bons'],ALIAS={transports:'trajet',departs:'trajet'};
function vue(){const h=location.hash.slice(1),v=VUES.includes(h)?h:ALIAS[h]||'console';if(ALIAS[h])requestAnimationFrame(()=>$('#departs')?.scrollIntoView());
  for(const n of VUES)$('#'+n).hidden=n!==v;
  document.querySelectorAll('nav button[data-v]').forEach(b=>b.setAttribute('aria-current',b.dataset.v===v));window.dispatchEvent(new CustomEvent('polis-vue',{detail:v}))}
document.querySelectorAll('nav button[data-v]').forEach(b=>b.onclick=()=>{location.hash=b.dataset.v});
addEventListener('hashchange',vue);

/* ---------- Transports ---------- */
const PICTO={
 bus:'<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 21v-3M16 21v-3"/>',
 tram:'<rect x="6" y="6" width="12" height="13" rx="3"/><path d="M9 2h6M12 2v4M6 13h12M9 22l1.5-3M15 22l-1.5-3"/>',
 metro:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 17V7l4.5 6 4.5-6v10"/>',
 train:'<rect x="6" y="2" width="12" height="15" rx="4"/><path d="M6 10h12M8 22l2-4M16 22l-2-4"/>',
 car:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M3 11h18M7 20v-3M17 20v-3"/>',
 cable:'<path d="M2 4l20 4M12 6v5"/><rect x="6" y="11" width="12" height="10" rx="3"/><path d="M6 15h12"/>',
 funi:'<path d="M3 20 21 6"/><rect x="8" y="7" width="8" height="8" rx="2"/>'};
const picto=m=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${PICTO[m]||PICTO.bus}</svg>`;
const NOMMODE={bus:'bus',tram:'tram',metro:'métro',train:'train',car:'car',cable:'téléphérique',funi:'funiculaire'};
const RESEAU={T:'Tisséo',S:'SNCF',L:'liO'};
let IDX=null,ALERTES=[],arretOuvert=null,tArret=null,pos=null;
const v=()=>'?v='+Math.floor(Date.now()/6e4);
async function json(u){const r=await fetch(DONNEES+u+v());if(!r.ok)throw r.status;return r.json()}
let IDXt=0;
async function chargerIndex(){ // index des arrêts : 80 Ko compressés, relu toutes les 30 min ; alertes et état : toutes les 5 min
  try{if(!IDX||Date.now()-IDXt>18e5){IDX=await json('index.json');IDX.zones.forEach(z=>z.s=sansAccent(z[2]));IDXt=Date.now()}
    const a=await json('alertes.json');ALERTES=a.a;majStatut();recherche();if(arretOuvert)ouvrir(arretOuvert,false);alertes()}
  catch(e){$('#statut').textContent='Flux indisponibles pour le moment ; nouvel essai dans une minute.';setTimeout(chargerIndex,6e4)}
}
async function majStatut(){
  try{const s=await json('statut.json');const nets=Object.values(s.reseaux).map(r=>r.nom+(r.departs_temps_reel?'':' (théorique)')).join(', ');
    $('#statut').innerHTML=`<span title="Heure de la collecte">⟳ ${esc(hm(s.genere*1e3))}</span> · <i class="rt-pt"></i> temps réel · Tisséo, SNCF, liO (ODbL)`}catch(e){}
}
function couleurs(l){const c=hex(l[4])||'var(--ink)',t=hex(l[5])||(hex(l[4])?'#fff':'var(--bg)');return `background:${c};color:${t}`}
function ligneZone(z,d){
  const l=(z[6]||[]).map(i=>IDX.lignes[i]).sort((a,b)=>a[1].localeCompare(b[1],'fr',{numeric:true}));
  return `<li><button data-f="${esc(z[0])}"><span class="nm">${esc(z[2])}<span class="lg">${l.slice(0,10).map(x=>`<span class="mini" style="${couleurs(x)}">${esc(x[1])}</span>`).join('')}${l.length>10?'<span class="mini">…</span>':''}</span></span>${z[5].map(picto).join('')}<span class="net">${esc(RESEAU[z[1]])}</span>${d!=null?`<span class="km">${d<1?Math.round(d*1000)+' m':d.toFixed(1)+' km'}</span>`:''}</button></li>`}
function recherche(){
  if(!IDX)return;const q=sansAccent($('#q').value.trim());let l=[];
  if(q.length>=2){const mots=q.split(/\s+/);l=IDX.zones.filter(z=>mots.every(m=>z.s.includes(m))).sort((a,b)=>(a.s.startsWith(q)?0:1)-(b.s.startsWith(q)?0:1)||a[2].length-b[2].length).slice(0,40).map(z=>ligneZone(z))}
  else if(pos){l=IDX.zones.map(z=>[z,dist(pos,[z[3],z[4]])]).sort((a,b)=>a[1]-b[1]).slice(0,15).map(([z,d])=>ligneZone(z,d))}
  $('#res').innerHTML=l.join('')||(q.length>=2?'<li class="vide">Zéro arrêt pour cette recherche.</li>':'');
  favs();
}
function favs(){const f=garde('favoris')||[];if(!IDX){$('#favs').innerHTML='';return}
  $('#favs').innerHTML=f.map(id=>IDX.zones.find(z=>z[0]===id)).filter(Boolean).map(z=>`<button data-f="${esc(z[0])}">${esc(z[2])}</button>`).join('')}
function dist(a,b){const r=Math.PI/180,x=(b[1]-a[1])*r*Math.cos((a[0]+b[0])/2*r),y=(b[0]-a[0])*r;return Math.hypot(x,y)*6371}
document.addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){ouvrir(b.dataset.f,true)}});
$('#q').addEventListener('input',()=>{arretOuvert=null;$('#arret').innerHTML='';recherche()});
$('#pres').onclick=()=>{navigator.geolocation?.getCurrentPosition(p=>{pos=[p.coords.latitude,p.coords.longitude];$('#q').value='';arretOuvert=null;$('#arret').innerHTML='';recherche()},()=>{$('#res').innerHTML='<li class="vide">Le navigateur garde ta position privée : autorise-la pour voir les arrêts proches.</li>'},{timeout:10000})};
async function ouvrir(id,haut){
  arretOuvert=id;clearTimeout(tArret);const z=IDX.zones.find(x=>x[0]===id);if(!z)return;
  $('#res').innerHTML='';const fav=(garde('favoris')||[]).includes(id);
  let d=[];try{d=(await json('a/'+id+'.json')).d}catch(e){}
  const now=Date.now()/1e3,grp=new Map();
  for(const x of d){const t=x[1]||x[0];if(t<now-60)continue;const k=x[3]+'|'+x[4];if(!grp.has(k))grp.set(k,[]);grp.get(k).push(x)}
  const rang=[...grp.values()].sort((a,b)=>(a[0][1]||a[0][0])-(b[0][1]||b[0][0]));
  const lignesIci=new Set(rang.map(g=>g[0][3]));
  $('#arret').innerHTML=`<div class="arret-tete"><h3>${esc(z[2])} <small class="rep">${esc(RESEAU[z[1]])}</small></h3>
   <button class="ico" id="fav" aria-pressed="${fav}" aria-label="${fav?'Retirer des favoris':'Ajouter aux favoris'}"><svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="${fav?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button></div>
   <ul class="dep">${rang.map(g=>{const l=IDX.lignes[g[0][3]];return `<li><span class="badge" style="${couleurs(l)}" title="${esc(NOMMODE[l[3]]+' '+l[1])}">${picto(l[3])}${esc(l[1])}</span>
     <span class="dir">${esc(g[0][4]||l[2])}${g[0][5]?`<small>voie ${esc(g[0][5])}</small>`:''}</span>
     <span class="min">${g.slice(0,3).map(x=>{const t=x[1]||x[0],m=Math.max(0,Math.round((t-now)/60)),r=x[1]&&x[1]-x[0]>=120;
       return x[2]===1?`<s>supprimé</s>`:x[2]===2?`<s>sans arrêt</s>`:`<span${r?' class="tard"':''}><i class="${x[1]?'rt':''}"></i>${m<60?m+' min':esc(hm(t*1e3))}</span>`}).join('')}</span></li>`}).join('')||'<li class="vide">Zéro départ prévu d\'ici deux heures et demie.</li>'}</ul>`;
  $('#fav').onclick=()=>{let f=garde('favoris')||[];f=f.includes(id)?f.filter(x=>x!==id):[id,...f];garde('favoris',f);ouvrir(id,false)};
  alertes(lignesIci);favs();
  if(haut)$('#arret').scrollIntoView({block:'nearest'});
  tArret=setTimeout(()=>arretOuvert===id&&!document.hidden&&ouvrir(id,false),6e4);
}
function alertes(lignesIci){
  const now=Date.now()/1e3;
  const a=ALERTES.filter(x=>!x.periodes.length||x.periodes.some(p=>(!p[0]||p[0]<=now+86400)&&(!p[1]||p[1]>=now)))
    .filter(x=>!lignesIci||x.lignes.some(l=>lignesIci.has(l)));
  {const z=$('#perturb summary');z._i??=z.querySelector('svg')?.outerHTML||'';z.innerHTML=`${z._i}<b>${a.length}</b>`;z.setAttribute('aria-label',`Perturbations${lignesIci?' sur ces lignes':''} : ${a.length}`)}
  $('#alertes').innerHTML=a.map(x=>`<div class="alerte"><p>${x.lignes.slice(0,12).map(i=>{const l=IDX.lignes[i];return `<span class="badge" style="${couleurs(l)}">${esc(l[1])}</span>`}).join(' ')} <small class="rep">${esc(RESEAU[x.reseau])}</small></p><p><b>${esc(x.titre)}</b></p>${x.texte&&x.texte!==x.titre?`<p>${esc(x.texte)}</p>`:''}</div>`).join('')||'<p class="vide">Zéro perturbation signalée.</p>';
}

/* ---------- Agenda ---------- */
// Rendez-vous propres : {id,t,d,h,d2,h2,l,n} gardés sur l'appareil. Calendrier externe : flux iCal relu en direct.
let EV=garde('agenda')||[],EXT=[],annule=null;
const ymd=d=>d.toLocaleDateString('en-CA',{timeZone:'Europe/Paris'});
const pad=n=>String(n).padStart(2,'0');
function depliage(txt){return txt.replace(/\r?\n[ \t]/g,'').split(/\r?\n/)}
function icsDate(v,p){ // renvoie [date AAAA-MM-JJ, heure HH:MM ou '']
  const m=v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?/);if(!m)return null;
  if(!m[4])return[`${m[1]}-${m[2]}-${m[3]}`,''];
  if(m[7]){const d=new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5]));return[ymd(d),hm(d)]}
  return[`${m[1]}-${m[2]}-${m[3]}`,`${m[4]}:${m[5]}`]}
const txt=v=>v.replace(/\\n/gi,'\n').replace(/\\([,;\\])/g,'$1');
function lireIcs(t,src){
  const out=[];let e=null;
  for(const ln of depliage(t)){
    if(ln==='BEGIN:VEVENT'){e={src};continue}
    if(ln==='END:VEVENT'){if(e&&e.d){e.id=e.id||(e.d+(e.h||'')+(e.t||''));out.push(e)}e=null;continue}
    if(!e)continue;const i=ln.indexOf(':');if(i<0)continue;
    const [k,...pp]=ln.slice(0,i).split(';'),v=ln.slice(i+1);
    if(k==='SUMMARY')e.t=txt(v);else if(k==='LOCATION')e.l=txt(v);else if(k==='DESCRIPTION')e.n=txt(v);else if(k==='UID')e.id=v;
    else if(k==='DTSTART'){const x=icsDate(v);if(x)[e.d,e.h]=x}else if(k==='DTEND'){const x=icsDate(v);if(x){[e.d2,e.h2]=x;if(!x[1]){const f=new Date(x[0]+'T12:00');f.setDate(f.getDate()-1);e.d2=ymd(f)}}}
    else if(k==='RRULE')e.r=v;else if(k==='EXDATE'){e.x=(e.x||[]).concat(v.split(',').map(y=>icsDate(y)?.[0]))}}
  return out}
function occurrences(e,de,a){ // dates AAAA-MM-JJ dans [de,a]
  if(!e.r)return e.d<=a&&(e.d2||e.d)>=de?[e.d]:[];
  const R=Object.fromEntries(e.r.split(';').map(x=>x.split('='))),pas=+(R.INTERVAL||1),fin=R.UNTIL?icsDate(R.UNTIL)[0]:'9999',max=+(R.COUNT||1e4);
  const J=['SU','MO','TU','WE','TH','FR','SA'],jours=R.BYDAY?R.BYDAY.split(',').map(x=>J.indexOf(x.slice(-2))):null;
  const res=[];let d=new Date(e.d+'T12:00'),n=0,garde=0;
  while(garde++<3000){const k=ymd(d);if(k>a||k>fin||n>=max)break;
    if(R.FREQ==='WEEKLY'&&jours){const lun=new Date(d);for(let i=0;i<7;i++){const x=new Date(lun);x.setDate(lun.getDate()+i);const kx=ymd(x);
        if(jours.includes(x.getDay())&&kx>=e.d&&kx<=fin&&n<max){n++;if(kx>=de&&kx<=a&&!(e.x||[]).includes(kx))res.push(kx)}}
      d.setDate(d.getDate()+7*pas);continue}
    n++;if(k>=de&&!(e.x||[]).includes(k))res.push(k);
    if(R.FREQ==='DAILY')d.setDate(d.getDate()+pas);else if(R.FREQ==='WEEKLY')d.setDate(d.getDate()+7*pas);
    else if(R.FREQ==='MONTHLY')d.setMonth(d.getMonth()+pas);else if(R.FREQ==='YEARLY')d.setFullYear(d.getFullYear()+pas);else break}
  return res}
function agenda(){
  const auj=ymd(new Date()),fin=ymd(new Date(Date.now()+864e5)),par=new Map();
  for(const e of [...EV,...EXT])for(const k of occurrences(e,auj,fin)){if(!par.has(k))par.set(k,[]);par.get(k).push(e)}
  const cles=[...par.keys()].sort();if(!cles.includes(auj))cles.unshift(auj);
  const nomJ=k=>{const d=new Date(k+'T12:00'),r=k===auj?'Aujourd\'hui':k===ymd(new Date(Date.now()+864e5))?'Demain':'';
    const g=d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}).replace(/^(\S+ )1 /,'$11er ');return r?r+', '+g:g};
  $('#ev').innerHTML=cles.map(k=>{const l=(par.get(k)||[]).sort((a,b)=>(a.h||'').localeCompare(b.h||''));
    return `<h3 class="jour${k===auj?' auj':''}">${esc(nomJ(k))}</h3><ul class="ev">${l.map(e=>`<li><span class="h">${e.h?esc(e.h):'Journée'}${e.h2&&(!e.d2||e.d2===e.d)?`<small>→ ${esc(e.h2)}</small>`:''}</span>
      ${e.src?`<span class="ti">${esc(e.t||'Sans titre')}${e.l?`<small>${esc(e.l)}</small>`:''}</span>`:`<button class="ti" data-e="${esc(e.id)}">${marque(e)}${esc(e.t)}${e.l?`<small>${esc(e.l)}</small>`:''}</button>`}
      <span class="src${e.src?' ext':''}" title="${e.src?'Calendrier externe':'Agenda Polis'}"></span>${e.l&&e.h?(t=>`<div class="trajet" id="tr-${esc(cleEv(e,t))}" data-k="${esc(e.id+'|'+t)}" tabindex="0" role="button" aria-label="Itinéraire détaillé"></div>`)(dateParis(k,e.h)):''}</li>`).join('')||'<li class="vide" style="display:block">Journée libre.</li>'}</ul>`}).join('');
  trajetsAgenda();window.dispatchEvent(new Event('polis-agenda'));
}
const MQ={a:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',s:'<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'};
const marque=e=>['a','s'].filter(k=>e[k]).map(k=>`<svg class="mq mq-${k}" viewBox="0 0 24 24" aria-label="${k==='a'?'amour':'sport'}" role="img" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${MQ[k]}</svg>`).join('');
const dlg=$('#dlg'),frm=$('#frm');let edite=null;
function editer(e,pre){edite=e;frm.reset();const n=new Date(Date.now()+36e5);
  const v=e||pre||{d:ymd(n),h:pad(new Date(n.toLocaleString('en-US',{timeZone:'Europe/Paris'})).getHours())+':00'};
  for(const k of ['t','d','h','d2','h2','l','n'])frm.elements[k].value=v[k]||'';for(const k of ['a','s'])frm.elements[k].checked=!!v[k];
  $('#sup').hidden=!e;dlg.showModal();frm.elements.t.focus()}
$('#ajout').onclick=()=>editer(null);
$('#ann').onclick=()=>dlg.close();
$('#ev').addEventListener('click',x=>{const b=x.target.closest('[data-e]');if(b)editer(EV.find(e=>e.id===b.dataset.e))});
frm.onsubmit=x=>{x.preventDefault();const o={id:edite?.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)};
  for(const k of ['t','d','h','d2','h2','l','n']){const val=frm.elements[k].value.trim();if(val)o[k]=val}for(const k of ['a','s'])if(frm.elements[k].checked)o[k]=1;
  EV=EV.filter(e=>e.id!==o.id).concat(o);garde('agenda',EV);dlg.close();agenda()};
$('#sup').onclick=()=>{const e=edite;EV=EV.filter(x=>x.id!==e.id);garde('agenda',EV);dlg.close();agenda();
  toast(`« ${e.t} » supprimé`,()=>{EV.push(e);garde('agenda',EV);agenda()})};
function toast(m,f){document.querySelector('.toast')?.remove();const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');
  t.innerHTML=`<span>${esc(m)}</span>${f?'<button>Annuler</button>':''}`;document.body.append(t);
  if(f)t.querySelector('button').onclick=()=>{f();t.remove()};clearTimeout(annule);annule=setTimeout(()=>t.remove(),6e3)}
$('#imp').onchange=async x=>{const f=x.target.files[0];if(!f)return;const l=lireIcs(await f.text(),null).map(e=>({...e,src:undefined,id:e.id||Date.now().toString(36)+Math.random().toString(36).slice(2)}));
  const ids=new Set(l.map(e=>e.id));EV=EV.filter(e=>!ids.has(e.id)).concat(l);garde('agenda',EV);agenda();toast(`${l.length} rendez-vous importés`);x.target.value=''};
$('#exp').onclick=()=>{const s=v=>String(v||'').replace(/([,;\\])/g,'\\$1').replace(/\n/g,'\\n'),dt=(d,h)=>d.replace(/-/g,'')+(h?'T'+h.replace(':','')+'00':'');
  const c=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Polis//FR',...EV.flatMap(e=>['BEGIN:VEVENT','UID:'+e.id,'DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),
    (e.h?'DTSTART;TZID=Europe/Paris:':'DTSTART;VALUE=DATE:')+dt(e.d,e.h),...(e.d2||e.h2?[(e.h2?'DTEND;TZID=Europe/Paris:':'DTEND;VALUE=DATE:')+dt(e.d2||e.d,e.h2)]:[]),
    'SUMMARY:'+s(e.t),...(e.l?['LOCATION:'+s(e.l)]:[]),...(e.n?['DESCRIPTION:'+s(e.n)]:[]),...(e.r?['RRULE:'+e.r]:[]),'END:VEVENT']),'END:VCALENDAR'].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([c],{type:'text/calendar'}));a.download='agenda-polis.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)};
const dAbo=$('#dlg-abo'),fAbo=$('#frm-abo');
$('#abo').onclick=()=>{fAbo.elements.u.value=garde('abonnement')||'';fAbo.elements.k.value=garde('agenda-cle')||'';dAbo.showModal()};
$('#abo-ann').onclick=()=>dAbo.close();
$('#abo-sup').onclick=()=>{garde('abonnement','');garde('agenda-cle','');EXT=[];dAbo.close();$('#abo-etat').textContent='';agenda()};
fAbo.onsubmit=x=>{x.preventDefault();garde('agenda-cle',fAbo.elements.k.value);const u=fAbo.elements.u.value.trim().replace(/^webcal:/,'https:');
  if(!u){garde('abonnement','');dAbo.close();externe();return}
  try{if(new URL(u).protocol!=='https:')throw 0}catch(e){$('#abo-etat').textContent='Adresse refusée : seules les adresses https:// sont acceptées.';dAbo.close();return}
  garde('abonnement',u);dAbo.close();externe()};
async function dechiffrer(o,mdp){ // AES-256-GCM, clé PBKDF2-SHA-256 : symétrique de collecte/agenda.mjs
  const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),enc=new TextEncoder();
  const base=await crypto.subtle.importKey('raw',enc.encode(mdp),'PBKDF2',false,['deriveKey']);
  const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b(o.s),iterations:o.it,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b(o.iv)},k,b(o.c)))}
async function externe(){const u=garde('abonnement'),mdp=garde('agenda-cle'),etat=[];EXT=[];
  if(mdp){try{const o=await json('agenda.chiffre.json');EXT=lireIcs(await dechiffrer(o,mdp),'ext');etat.push(`Agenda Google relu à ${hm(o.g*1e3)} : ${EXT.length} évènements.`)}
    catch(e){etat.push(e===404?'Agenda Google : relais en attente de sa première lecture.':'Agenda Google : mot de passe à vérifier.')}}
  if(u){try{const r=await fetch(u);if(!r.ok)throw 0;const l=lireIcs(await r.text(),'ext');EXT=EXT.concat(l);etat.push(`Calendrier externe relu à ${hm(new Date())} : ${l.length} évènements.`)}
    catch(e){etat.push('Ce serveur de calendrier réserve sa lecture aux applis installées : exporte-le en .ics, puis importe le fichier.')}}
  $('#abo-etat').textContent=etat.join(' ');agenda()}

/* ---------- Itinéraires : position, géocodage, calcul, météo ---------- */
// Calcul : Transitous (MOTIS 2, données Tisséo, SNCF, liO, OpenStreetMap). Adresses : Base Adresse Nationale.
const MARGE=5*60,TRAJETS=new Map(),GEOC=garde('geocodes')||{};
let ICI=null,ICIt=0,suivi=null,GPS_OK=false;
const PERM=(navigator.permissions?.query({name:'geolocation'})||Promise.reject()).then(p=>{GPS_OK=p.state==='granted';p.onchange=()=>{GPS_OK=p.state==='granted'}}).catch(()=>{});
addEventListener('polis-ici',e=>{ICI={lat:e.detail[0],lon:e.detail[1],acc:e.detail[2]||50};ICIt=Date.now();GPS_OK=true});
async function position(){await PERM;return new Promise(ok=>{
  if(ICI&&Date.now()-ICIt<6e4)return ok(ICI);
  if(!navigator.geolocation)return ok(null);
  navigator.geolocation.getCurrentPosition(p=>{ICI={lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy};ICIt=Date.now();ok(ICI)},()=>ok(null),{enableHighAccuracy:true,timeout:12000,maximumAge:30000})})}
async function geocoder(txt){
  const k=sansAccent(txt);if(GEOC[k])return GEOC[k];
  let g=null;
  const ban=async()=>{try{const r=await (await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(txt)}&lat=43.6045&lon=1.444&limit=1`)).json();
    const f=r.features?.[0];if(f&&f.properties.score>.45)return{lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0],n:f.properties.label}}catch(e){}return null};
  const tra=async()=>{try{const r=await (await fetch(`https://api.transitous.org/api/v1/geocode?text=${encodeURIComponent(txt)}&language=fr&place=43.6045,1.444`)).json();
    if(r[0])return{lat:r[0].lat,lon:r[0].lon,n:r[0].name}}catch(e){}return null};
  g=/\d/.test(txt)?(await ban())||(await tra()):(await tra())||(await ban());
  if(g){GEOC[k]=g;garde('geocodes',GEOC)}return g}
const METEO_IT={};
async function pluie(lat,lon){ // [{t,mm,raf}] par heure, Météo-France
  const k=lat.toFixed(2)+','+lon.toFixed(2);if(METEO_IT[k]&&Date.now()-METEO_IT[k].t<9e5)return METEO_IT[k].h;
  try{const r=await (await fetch(`${OM}latitude=${lat}&longitude=${lon}&models=meteofrance_seamless&forecast_days=2&hourly=precipitation,wind_gusts_10m&timeformat=unixtime`)).json();
    const h=r.hourly.time.map((t,i)=>({t:t*1e3,mm:r.hourly.precipitation[i],raf:r.hourly.wind_gusts_10m[i]}));METEO_IT[k]={t:Date.now(),h};return h}catch(e){return null}}
function ciel(h,de,a){ // pire heure entre deux instants
  if(!h)return null;const l=h.filter(x=>x.t+36e5>de&&x.t<a);if(!l.length)return null;
  const mm=Math.max(...l.map(x=>x.mm)),raf=Math.max(...l.map(x=>x.raf));
  return mm>=.2||raf>=55?{mm,raf}:null}
const marche=it=>it.legs.filter(l=>l.mode==='WALK').reduce((s,l)=>s+l.duration,0);
async function planifier(ev,quand){ // quand : instant d'arrivée voulu (ms)
  const cle=ev.id+'|'+quand,anc=TRAJETS.get(cle);const o=await position();
  if(anc&&(document.hidden||Date.now()-anc.t<9e5&&!(o&&anc.orig&&dist([o.lat,o.lon],[anc.orig.lat,anc.orig.lon])>.3)))return anc;
  if(!o){const r={t:Date.now(),err:'gps'};TRAJETS.set(cle,r);return r}
  const dep=o,dest=await geocoder(ev.l);
  if(!dest){const r={t:Date.now(),err:'Adresse introuvable : précise le lieu du rendez-vous.'};TRAJETS.set(cle,r);return r}
  const met=await pluie(dep.lat,dep.lon),arrivee=quand-MARGE*1e3;
  const mauvais=ciel(met,arrivee-2*36e5,arrivee);
  const q=new URLSearchParams({fromPlace:dep.lat+','+dep.lon,toPlace:dest.lat+','+dest.lon,time:new Date(arrivee).toISOString(),arriveBy:'true',searchWindow:'2700',language:'fr',detailedTransfers:'true',
    maxPreTransitTime:mauvais?'480':'1200',maxPostTransitTime:mauvais?'480':'1200'});
  let r;
  try{const x=await fetch('https://api.transitous.org/api/v6/plan?'+q);if(!x.ok)throw x.status;r=await x.json()}
  catch(e){const z={t:Date.now(),err:'Calcul d\'itinéraire indisponible pour le moment.'};TRAJETS.set(cle,z);return z}
  let l=(r.itineraries||[]).concat(r.direct||[]);
  const aTemps=l.filter(i=>Date.parse(i.endTime)<=arrivee+6e4);
  let choix;
  if(aTemps.length){aTemps.sort(mauvais?(a,b)=>marche(a)-marche(b)||Date.parse(b.startTime)-Date.parse(a.startTime):(a,b)=>Date.parse(b.startTime)-Date.parse(a.startTime));choix=aTemps[0]}
  else choix=l.sort((a,b)=>Date.parse(a.endTime)-Date.parse(b.endTime))[0];
  const res={t:Date.now(),it:choix,autres:l,dest,orig:dep,gps:!!o,acc:o?.acc,mauvais,ciel:ciel(met,choix?Date.parse(choix.startTime):arrivee,choix?Date.parse(choix.endTime):arrivee),arrivee};
  TRAJETS.set(cle,res);return res}
const GOUTTE='<svg viewBox="0 0 24 24" aria-label="Pluie" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/></svg>',VENT='<svg viewBox="0 0 24 24" aria-label="Rafales" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8"/></svg>';
const MODEP={WALK:'pied',BUS:'bus',COACH:'car',TRAM:'tram',SUBWAY:'metro',AERIAL_LIFT:'cable',FUNICULAR:'funi'};
const pictoLeg=m=>m==='WALK'?'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M8 12l3-4 3 2 2 3M11 8l-1 5"/></svg>':picto(MODEP[m]||(/RAIL|SUBURBAN|LONG|HIGHSPEED|NIGHT/.test(m)?'train':'bus'));
function pastilleLeg(l){if(l.mode==='WALK')return `<span class="pas">${pictoLeg('WALK')}${Math.round(l.duration/60)} min</span>`;
  const c=hex(l.routeColor)||'var(--ink)',t=hex(l.routeTextColor)||'#fff';
  return `<span class="badge" style="background:${c};color:${t}">${pictoLeg(l.mode)}${esc(l.routeShortName||l.displayName||'')}</span>`}
function resume(res){
  if(res.err==='gps')return `<p class="iti-err" aria-label="Position GPS requise"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg></p>`;
  if(res.err)return `<p class="iti-err">${esc(res.err)}</p>`;const i=res.it;if(!i)return '<p class="iti-err">Zéro trajet en transports en commun pour cet horaire.</p>';
  const dep=Date.parse(i.startTime),arr=Date.parse(i.endTime),dans=Math.round((dep-Date.now())/6e4),retard=arr>res.arrivee+6e4;
  const legs=i.legs.filter(l=>!(l.mode==='WALK'&&l.duration<60));
  const pa='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M8 12l3-4 3 2 2 3M11 8l-1 5"/></svg>',dr='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 21V4h10l-1 4h6v8H10l1-4H5"/></svg>';
  return `<div class="iti-l1"><b aria-label="Départ">${pa}${esc(hm(dep))}${dans>0&&dans<90?` <small>${dans}\u00a0min</small>`:''}</b><span aria-label="Arrivée">${dr}${esc(hm(arr))}${retard?' <em>+'+Math.round((arr-res.arrivee)/6e4)+'\u00a0min</em>':''}</span></div>
   <div class="iti-l2">${legs.map(pastilleLeg).join('<span class="sep">›</span>')}</div>
   <p class="iti-dest">${esc(res.dest.n)}</p>
   ${res.ciel?`<p class="iti-met">${res.ciel.mm>=.2?`<span>${GOUTTE}${nf(res.ciel.mm)}\u00a0mm/h</span>`:''}${res.ciel.raf>=55?`<span>${VENT}${Math.round(res.ciel.raf)}\u00a0km/h</span>`:''}</p>`:''}`}
async function trajetsAgenda(){
  const now=Date.now(),fin=now+36*36e5,list=[];
  for(const e of [...EV,...EXT]){if(!e.l||!e.h)continue;
    for(const k of occurrences(e,ymd(new Date()),ymd(new Date(fin)))){const t=dateParis(k,e.h);if(t>now+MARGE*1e3&&t<fin)list.push([e,t])}}
  list.sort((a,b)=>a[1]-b[1]);
  await Promise.all(list.slice(0,5).map(async([e,t])=>{const n=document.getElementById('tr-'+cleEv(e,t));if(!n)return;
    if(!n.innerHTML)n.innerHTML='<p class="iti-err pouls">Calcul de l\'itinéraire…</p>';
    const r=await planifier(e,t);const m=document.getElementById('tr-'+cleEv(e,t));if(m){m.innerHTML=resume(r);m.dataset.ok=r.it?'1':''}}))}
const cleEv=(e,t)=>(e.id||'x').replace(/[^\w-]/g,'')+'-'+t;
function dateParis(k,h){ // AAAA-MM-JJ + HH:MM à Paris → ms
  const [y,mo,d]=k.split('-').map(Number),[hh,mm]=h.split(':').map(Number),g=Date.UTC(y,mo-1,d,hh,mm);
  const off=new Date(g).toLocaleString('en-US',{timeZone:'Europe/Paris',timeZoneName:'shortOffset'}).match(/GMT([+-]\d+)/);return g-(off?+off[1]:1)*36e5}
/* Détail : carte, GPS en continu, étapes */
const dIti=$('#dlg-iti');let carte=null,coucheIti=null,pointIci=null;
function chargerLeaflet(){return window.L?Promise.resolve():new Promise((ok,ko)=>{
  const c=document.createElement('link');c.rel='stylesheet';c.href='lib/leaflet/leaflet.css';document.head.append(c);
  const s=document.createElement('script');s.src='lib/leaflet/leaflet.js';s.onload=ok;s.onerror=ko;document.head.append(s)})}
function polyligne(p,prec){let i=0,la=0,lo=0;const f=10**(prec||6),o=[];
  while(i<p.length){for(const k of [0,1]){let b,sh=0,r=0;do{b=p.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);const d=r&1?~(r>>1):r>>1;if(k)lo+=d;else la+=d}o.push([la/f,lo/f])}return o}
let ITI_COURANT=null;
const gi=p=>`<svg class="gi" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
const GI={horloge:gi('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),minuteur:gi('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'),corresp:gi('<path d="M4 7h13l-3-3M20 17H7l3 3"/>'),
 drapeau:gi('<path d="M5 21V4h11l-2 4 2 4H5"/>'),fleche:gi('<path d="M5 12h14M13 6l6 6-6 6"/>'),descente:gi('<path d="M12 3v11M7 9l5 5 5-5"/><circle cx="12" cy="20" r="2"/>'),
 voie:gi('<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"/>'),arrets:gi('<path d="M3 12h18"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/>'),
 cible:gi('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>'),lieu:gi('<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'),
 recalc:gi('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>')};
const distTxt=m=>m>=1000?(m/1000).toFixed(1).replace('.',',')+'\u00a0km':Math.round(m||0)+'\u00a0m';
async function detail(cle){
  const r=TRAJETS.get(cle);if(!r||!r.it)return;const i=r.it;ITI_COURANT=r;
  $('#iti-etapes').innerHTML=`<p class="iti-tete"><b>${esc(hm(Date.parse(i.startTime)))} → ${esc(hm(Date.parse(i.endTime)))}</b><span class="gk" aria-label="Durée">${GI.minuteur}${Math.round(i.duration/60)}′</span><span class="gk" aria-label="Correspondances">${GI.corresp}${i.transfers}</span><span class="gk" aria-label="Marche">${pictoLeg('WALK')}${Math.round(marche(i)/60)}′</span></p>
   <p class="note gk" id="gps" aria-label="${r.gps?'Départ depuis ta position':'Départ depuis le lieu choisi'}">${r.gps?`${GI.cible}±${Math.round(r.acc)}\u00a0m`:`${GI.lieu}${esc(r.orig?.n||'')}`}</p>
   <ol class="etapes">${i.legs.map(l=>{const d=Date.parse(l.startTime),a=Date.parse(l.endTime),rt=l.realTime?'<i class="rt"></i>':'<i></i>';
     if(l.mode==='WALK')return `<li class="marche"><span class="h">${esc(hm(d))}</span><span>${pictoLeg('WALK')} ${Math.round(l.duration/60)}′ · ${distTxt(l.distance)} ${GI.fleche} ${esc(l.to.name==='END'?r.dest.n:l.to.name)}</span></li>`;
     return `<li><span class="h">${esc(hm(d))}</span><span>${pastilleLeg(l)} <b>${esc(l.from.name)}</b>${l.from.track?` <span class="gk" aria-label="Voie">${GI.voie}${esc(l.from.track)}</span>`:''}<br>${GI.fleche} ${esc(l.headsign||l.tripTo?.name||'')} ${rt}<br><span class="gk" aria-label="Arrêts">${GI.arrets}${(l.intermediateStops||[]).length+1}</span> ${GI.descente} <b>${esc(l.to.name)}</b> ${esc(hm(a))}</span></li>`}).join('')}
    <li class="fin"><span class="h">${esc(hm(Date.parse(i.endTime)))}</span><span>${GI.drapeau} ${esc(r.dest.n)}</span></li></ol>`;
  dIti.showModal();
  try{await chargerLeaflet();
    if(!carte){carte=L.map('iti-carte',{zoomControl:true,attributionControl:true}).setView([r.dest.lat,r.dest.lon],13);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(carte);carte.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>')}
    coucheIti?.remove();coucheIti=L.layerGroup().addTo(carte);const tous=[];
    for(const l of i.legs){if(!l.legGeometry?.points)continue;const pts=polyligne(l.legGeometry.points,l.legGeometry.precision).filter(p=>isFinite(p[0])&&isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180);if(pts.length<2)continue;tous.push(...pts);
      L.polyline(pts,{color:l.mode==='WALK'?'#5d6168':(hex(l.routeColor)||'#b8432f'),weight:l.mode==='WALK'?4:6,dashArray:l.mode==='WALK'?'2 8':null}).addTo(coucheIti)}
    L.circleMarker([r.dest.lat,r.dest.lon],{radius:8,color:'#b8432f',fillOpacity:1}).addTo(coucheIti);
    setTimeout(()=>{carte.invalidateSize();if(tous.length)carte.fitBounds(tous,{padding:[24,24]})},60);
    suivi=navigator.geolocation?.watchPosition(p=>{const ll=[p.coords.latitude,p.coords.longitude];
      if(!pointIci)pointIci=L.circleMarker(ll,{radius:9,color:'#fff',weight:3,fillColor:'#1f5f6b',fillOpacity:1}).addTo(carte);else pointIci.setLatLng(ll);
      $('#gps').innerHTML=`${GI.cible}<i class="rt-pt"></i>±${Math.round(p.coords.accuracy)}\u00a0m`;$('#gps').setAttribute('aria-label','Position suivie en direct')},null,{enableHighAccuracy:true,maximumAge:5000})}
  catch(e){$('#iti-carte').innerHTML=`<p class="vide" aria-label="Carte indisponible">${GI.lieu}</p>`}
}
$('#ev').addEventListener('click',x=>{const b=x.target.closest('.trajet[data-ok="1"]');if(b)detail(b.dataset.k)});
$('#ev').addEventListener('keydown',x=>{const b=x.target.closest('.trajet[data-ok="1"]');if(b&&(x.key==='Enter'||x.key===' ')){x.preventDefault();detail(b.dataset.k)}});
$('#iti-fermer').onclick=()=>dIti.close();
dIti.addEventListener('close',()=>{if(suivi!=null)navigator.geolocation.clearWatch(suivi);suivi=null;pointIci?.remove();pointIci=null});

/* ---------- Lieux ---------- */
const LIEUX=[['Toulouse',43.6045,1.444],['Blagnac',43.6363,1.3897],['Colomiers',43.6116,1.3344],['Tournefeuille',43.5853,1.3449],['Muret',43.4614,1.3267],['Balma',43.6111,1.4994],['Ramonville-Saint-Agne',43.5461,1.4783],['Saint-Orens-de-Gameville',43.5531,1.5339],['Castanet-Tolosan',43.5161,1.4986],['L\'Union',43.6578,1.4847],['Cugnaux',43.5375,1.3447],['Plaisance-du-Touch',43.5656,1.2969],['Fenouillet',43.6806,1.3917],['L\'Isle-Jourdain',43.6136,1.0815],['Grenade',43.7714,1.2942],['Fronton',43.8397,1.3897],['Villemur-sur-Tarn',43.8667,1.5022],['Lavaur',43.699,1.819],['Villefranche-de-Lauragais',43.3998,1.7172],['Revel',43.4583,2.0042],['Castelnaudary',43.3182,1.9539],['Auterive',43.3508,1.4775],['Carbonne',43.2986,1.2244],['Rieumes',43.4122,1.1169],['Montauban',44.0176,1.355],['Albi',43.9289,2.1464],['Castres',43.606,2.24],['Auch',43.646,0.5857],['Pamiers',43.1167,1.6108],['Foix',42.9653,1.607],['Saint-Gaudens',43.1081,0.7234],['Bagnères-de-Luchon',42.79,0.594]];
let LIEU=garde('lieu')||LIEUX[0];
$('#lieu').innerHTML=LIEUX.map((l,i)=>`<option value="${i}">${esc(l[0])}</option>`).join('')+'<option value="moi">Ma position</option>';
function selLieu(){const i=LIEUX.findIndex(l=>l[0]===LIEU[0]);if(i<0){$('#lieu').value='moi'}else $('#lieu').value=i}
$('#lieu').onchange=e=>{if(e.target.value==='moi'){maPosition();return}LIEU=LIEUX[+e.target.value];garde('lieu',LIEU);meteo();soleil()};
$('#geo').onclick=maPosition;
function maPosition(){navigator.geolocation?.getCurrentPosition(p=>{LIEU=['Ma position',+p.coords.latitude.toFixed(4),+p.coords.longitude.toFixed(4)];garde('lieu',LIEU);selLieu();meteo();soleil()},()=>{selLieu();$('#maint').innerHTML='<p class="vide">Le navigateur garde ta position privée : choisis un lieu dans la liste.</p>'},{timeout:10000})}

/* ---------- Météo ---------- */
const WMO={0:['Ciel clair','clair'],1:['Peu nuageux','peu'],2:['Partiellement nuageux','peu'],3:['Couvert','nuage'],45:['Brouillard','brume'],48:['Brouillard givrant','brume'],51:['Bruine faible','bruine'],53:['Bruine','bruine'],55:['Bruine dense','bruine'],56:['Bruine verglaçante','bruine'],57:['Bruine verglaçante dense','bruine'],61:['Pluie faible','pluie'],63:['Pluie','pluie'],65:['Pluie forte','pluie'],66:['Pluie verglaçante','pluie'],67:['Pluie verglaçante forte','pluie'],71:['Neige faible','neige'],73:['Neige','neige'],75:['Neige forte','neige'],77:['Grains de neige','neige'],80:['Averses faibles','averse'],81:['Averses','averse'],82:['Averses violentes','averse'],85:['Averses de neige','neige'],86:['Fortes averses de neige','neige'],95:['Orage','orage'],96:['Orage avec grêle','orage'],99:['Orage avec forte grêle','orage']};
const NUAGE='<path d="M9 30h17a6 6 0 0 0 .6-12A9 9 0 0 0 9.4 20 5 5 0 0 0 9 30z" fill="var(--soft)" stroke="var(--mute)" stroke-width="2"/>';
const SOL=(x,y,r,o)=>`<g opacity="${o}" stroke="var(--brique)" stroke-width="2.2" stroke-linecap="round"><circle cx="${x}" cy="${y}" r="${r*.62}" fill="var(--brique)"/>${[0,45,90,135,180,225,270,315].map(a=>{const c=Math.cos(a*R),s=Math.sin(a*R);return `<line x1="${x+c*r*.95}" y1="${y+s*r*.95}" x2="${x+c*r*1.35}" y2="${y+s*r*1.35}"/>`}).join('')}</g>`;
function icone(c,jour=1){const k=(WMO[c]||['','nuage'])[1],o=jour?1:.45;
  const g={clair:SOL(20,20,8,o),peu:SOL(25,13,6,o)+NUAGE,nuage:NUAGE,brume:'<path d="M6 14h28M4 20h28M8 26h26" stroke="var(--mute)" stroke-width="2.5" stroke-linecap="round"/>',
   bruine:NUAGE+'<path d="M14 34v1M20 34v1M26 34v1" stroke="var(--garonne)" stroke-width="2.5" stroke-linecap="round"/>',
   pluie:NUAGE+'<path d="M14 33l-2 4M20 33l-2 4M26 33l-2 4" stroke="var(--garonne)" stroke-width="2.5" stroke-linecap="round"/>',
   averse:SOL(27,11,5,o)+NUAGE+'<path d="M15 33l-2 4M23 33l-2 4" stroke="var(--garonne)" stroke-width="2.5" stroke-linecap="round"/>',
   neige:NUAGE+'<g fill="var(--garonne)"><circle cx="14" cy="35" r="1.8"/><circle cx="20" cy="37" r="1.8"/><circle cx="26" cy="35" r="1.8"/></g>',
   orage:NUAGE+'<path d="M21 30l-4 6h4l-2 5 6-7h-4l2-4z" fill="var(--brique)"/>'}[k];
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${g}</svg>`}
const fleche=d=>`<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="transform:rotate(${d+180}deg);vertical-align:-3px"><path d="M12 3l5 14-5-3-5 3z" fill="currentColor"/></svg>`;
const nf=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:1});
const OM='https://api.open-meteo.com/v1/forecast?timezone=Europe%2FParis&';
const essai=(u,ms=9000)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);return fetch(u,{signal:c.signal}).then(r=>{clearTimeout(t);if(!r.ok)throw r.status;return r.json()})};
async function meteo(){
  const [n,la,lo]=LIEU;$('#lieu-s').textContent=n;let cache=null;
  try{
    const q=`latitude=${la}&longitude=${lo}`;
    let a,b;
    try{[a,b]=await Promise.all([essai(`${OM}${q}&models=meteofrance_seamless&forecast_days=4&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day&hourly=temperature_2m,precipitation,weather_code,wind_gusts_10m,is_day,cloud_cover&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max`),
      essai(`${OM}${q}&forecast_days=16&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max`)]);garde('meteo-cache',{n,a,b,t:Date.now()})}
    catch(e){const c=garde('meteo-cache');if(!c||c.n!==n)throw e;[a,b]=[c.a,c.b];cache=c.t}
    const c=a.current,w=WMO[c.weather_code]||['—'];
    $('#maint').innerHTML=`<div class="maint">${icone(c.weather_code,c.is_day)}<span class="tbig">${Math.round(c.temperature_2m)}°</span><span>${esc(w[0])}, ressenti ${Math.round(c.apparent_temperature)}°</span></div>
     <div class="grille"><div><small>Nuages</small><b>${c.cloud_cover} %</b></div><div><small>Pluie</small><b>${nf(c.precipitation)} mm</b></div>
     <div><small>Vent</small><b>${fleche(c.wind_direction_10m)} ${Math.round(c.wind_speed_10m)} km/h</b><small>rafales ${Math.round(c.wind_gusts_10m)}</small></div></div>
     <p class="note">${esc(n)}, relevé modélisé de ${esc(c.time.slice(11))}${cache?` · service météo injoignable : dernier relevé reçu à ${esc(hm(cache))}`:''}</p>`;
    window.METEO_C={c,n,a};window.dispatchEvent(new CustomEvent('polis-meteo',{detail:{c,n,a}}));
    const h=a.hourly,i0=Math.max(0,h.time.findIndex(t=>t>=c.time.slice(0,13)));
    const mid=new Date(new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Paris'})+'T12:00:00'),sol=[];
    for(const d of [0,1]){const o=heures(new Date(+mid+d*864e5),la,lo);if(o.lever)sol.push(['lever',o.lever[0]],['coucher',o.lever[1]])}
    const tuiles=[];
    h.time.slice(i0,i0+36).forEach((t,k)=>{const i=i0+k,d0=new Date(t+':00').getTime();
      for(const [nm,x] of sol)if(x>=d0&&x<d0+36e5)tuiles.push(`<div class="sol-t"><small>${esc(hm(x))}</small><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 28h28" stroke="var(--mute)" stroke-width="2"/><path d="M11 28a9 9 0 0 1 18 0" fill="var(--brique)"/><path d="M20 ${nm==='lever'?'14l-4 4M20 14l4 4M20 14v-8':'6l-4 4M20 6l4 4M20 6v8'}" stroke="var(--brique)" stroke-width="2" fill="none"/></svg><b>${nm}</b><small>&nbsp;</small></div>`);
      tuiles.push(`<div><small>${t.slice(11,13)} h</small>${icone(h.weather_code[i],h.is_day[i])}<b>${Math.round(h.temperature_2m[i])}°</b><small class="nua">${h.cloud_cover?h.cloud_cover[i]+' % nuages':''}</small><small>${h.precipitation[i]>0?nf(h.precipitation[i])+' mm':'&nbsp;'}</small></div>`)});
    $('#heures').innerHTML=tuiles.join('');
    const jour=(t,i)=>i===0?'Aujourd\'hui':i===1?'Demain':new Date(t+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric'});
    const rangJ=(d,i,t,pr)=>`<li><span>${esc(jour(t,i))}</span>${icone(d.weather_code[i])}<div><small>${esc((WMO[d.weather_code[i]]||['—'])[0])}</small><small>${d.precipitation_sum[i]>0?' · '+nf(d.precipitation_sum[i])+' mm':''}${pr!=null?' · '+pr+' %':''} · rafales ${Math.round(d.wind_gusts_10m_max[i])} km/h</small></div><span class="t">${Math.round(d.temperature_2m_max[i])}° <span>${Math.round(d.temperature_2m_min[i])}°</span></span></li>`;
    $('#j4').innerHTML=a.daily.time.slice(0,4).map((t,i)=>rangJ(a.daily,i,t)).join('');
    $('#j14').innerHTML=b.daily.time.map((t,i)=>i<4?'':rangJ(b.daily,i,t,b.daily.precipitation_probability_max[i])).join('');
  }catch(e){$('#maint').innerHTML='<p class="vide pouls">…</p>';meteo.essais=(meteo.essais||0)+1;setTimeout(meteo,Math.min(6e4,8e3*meteo.essais))}
}

/* ---------- Soleil (formules de Meeus, d'après SunCalc, licence BSD) ---------- */
const R=Math.PI/180,E=R*23.4397,J0=.0009;
const jd=d=>d/864e5-.5+2440588,dj=j=>new Date((j+.5-2440588)*864e5),js=d=>jd(d)-2451545;
const anom=d=>R*(357.5291+.98560028*d);
const ecl=M=>M+R*(1.9148*Math.sin(M)+.02*Math.sin(2*M)+.0003*Math.sin(3*M))+R*102.9372+Math.PI;
const decl=L=>Math.asin(Math.sin(E)*Math.sin(L));
function hauteur(date,la,lo){const d=js(date),M=anom(d),L=ecl(M),dec=decl(L),ra=Math.atan2(Math.sin(L)*Math.cos(E),Math.cos(L));
  const H=R*(280.16+360.9856235*d)+lo*R-ra,p=la*R;
  return{h:Math.asin(Math.sin(p)*Math.sin(dec)+Math.cos(p)*Math.cos(dec)*Math.cos(H))/R,az:(Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(p)-Math.tan(dec)*Math.cos(p))/R+180)%360}}
function heures(date,la,lo){
  const lw=-lo*R,p=la*R,d=js(date),n=Math.round(d-J0-lw/(2*Math.PI)),ds=J0+lw/(2*Math.PI)+n,M=anom(ds),L=ecl(M),dec=decl(L);
  const noon=2451545+ds+.0053*Math.sin(M)-.0069*Math.sin(2*L),o={midi:dj(noon),dec};
  for(const [k,a] of [['lever',-.833],['civil',-6],['nautique',-12],['astro',-18]]){
    const c=(Math.sin(a*R)-Math.sin(p)*Math.sin(dec))/(Math.cos(p)*Math.cos(dec));
    if(Math.abs(c)>1){o[k]=null;continue}
    const w=Math.acos(c),set=2451545+J0+(w+lw)/(2*Math.PI)+n+.0053*Math.sin(M)-.0069*Math.sin(2*L);
    o[k]=[dj(noon-(set-noon)),dj(set)]}
  return o}
let tCiel;
function soleil(){
  const [n,la,lo]=LIEU;$('#lieu-s').textContent=n;
  const now=new Date(),mid=new Date(now.toLocaleDateString('en-CA',{timeZone:'Europe/Paris'})+'T12:00:00');
  const o=heures(mid,la,lo),hier=heures(new Date(mid-864e5),la,lo),hmx=hauteur(o.midi,la,lo).h,ici=hauteur(now,la,lo);
  const duree=x=>x?(x[1]-x[0])/6e4:0,dd=duree(o.lever),dv=Math.round(dd-duree(hier.lever));
  const t=x=>x?hm(x):'—';
  const az=a=>['nord','nord-est','est','sud-est','sud','sud-ouest','ouest','nord-ouest'][Math.round(a/45)%8];
  $('#sol').innerHTML=[['Aube astronomique',t(o.astro?.[0])],['Aube nautique',t(o.nautique?.[0])],['Aube civile',t(o.civil?.[0])],['Lever',t(o.lever?.[0]),1],['Midi solaire',`${t(o.midi)} · ${hmx.toFixed(1)}°`],['Coucher',t(o.lever?.[1]),1],['Crépuscule civil',t(o.civil?.[1])],['Crépuscule nautique',t(o.nautique?.[1])],['Crépuscule astronomique',t(o.astro?.[1])],
    ['Durée du jour',`${Math.floor(dd/60)} h ${String(Math.round(dd%60)).padStart(2,'0')}`,1],['Depuis hier',`${dv>0?'+':dv<0?'−':''}${Math.abs(dv)} min`],['Soleil maintenant',ici.h>-.833?`${ici.h.toFixed(1)}° au ${az(ici.az)}`:`${Math.abs(ici.h).toFixed(1)}° sous l'horizon`]]
    .map(([a,b,f])=>`<li${f?' class="fort"':''}><span>${a}</span><span>${esc(b)}</span></li>`).join('');
  dessinCiel();
}
function dessinCiel(){
  const s=$('#ciel'),W=s.clientWidth,H=s.clientHeight;if(!W)return;
  const [,la,lo]=LIEU,j=new Date(new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Paris'})+'T00:00:00');
  const pts=[];for(let m=0;m<=1440;m+=10)pts.push([m,hauteur(new Date(+j+m*6e4),la,lo).h]);
  const max=72,min=-20,y0=(H-22)*max/(max-min),y=h=>Math.max(min,h)<0?y0+(-Math.max(min,h))/(-min)*(H-22-y0):y0-h/max*(y0-8),x=m=>m/1440*W;
  const bande=(a,b,c)=>`<rect x="0" y="${y(a)}" width="${W}" height="${y(b)-y(a)}" fill="${c}"/>`;
  const now=(Date.now()-j)/6e4,hn=hauteur(new Date(),la,lo).h;
  s.innerHTML=bande(max,0,'light-dark(#fbf3ea,#1c2229)')+bande(0,-6,'light-dark(#f1ddd0,#232a33)')+bande(-6,-12,'light-dark(#dfe6ea,#1a2028)')+bande(-12,min,'light-dark(#ccd6dd,#141920)')
   +`<line x1="0" x2="${W}" y1="${y0}" y2="${y0}" stroke="var(--mute)"/>`
   +[[30,'jour'],[-3,'civil'],[-9,'nautique'],[-15,'astronomique']].map(([h,l])=>`<text x="${W-6}" y="${y(h)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${l}</text>`).join('')
   +`<polyline fill="none" stroke="var(--brique)" stroke-width="2" stroke-linejoin="round" points="${pts.map(p=>x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(' ')}"/>`
   +`<g id="ciel-survol" visibility="hidden"><line y1="0" y2="${H-18}" stroke="var(--mute)" stroke-dasharray="2 3"/><circle r="5" fill="var(--bg)" stroke="var(--brique)" stroke-width="2"/><rect rx="4" height="22" fill="var(--ink)"/><text font-size="12" fill="var(--bg)"></text></g>`
   +[0,6,12,18,24].map(h=>`<text x="${Math.min(W-14,Math.max(2,x(h*60)-8))}" y="${H-4}" font-size="12" fill="var(--mute)">${h} h</text>`).join('')
   +`<text x="4" y="${y0-4}" font-size="12" fill="var(--mute)">horizon</text>`
   +`<circle class="pouls" cx="${x(now)}" cy="${y(hn)}" r="7" fill="var(--brique)"/>`;
}
new ResizeObserver(dessinCiel).observe($('#ciel'));
$('#ciel').addEventListener('pointermove',e=>{const s=$('#ciel'),g=$('#ciel-survol');if(!g)return;const r=s.getBoundingClientRect(),W=r.width,H=r.height,px=Math.max(0,Math.min(W,e.clientX-r.left)),m=Math.round(px/W*1440);
  const [,la,lo]=LIEU,j0=new Date(new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Paris'})+'T00:00:00'),t=new Date(+j0+m*6e4),h=hauteur(t,la,lo).h;
  const max=72,min=-20,y0=(H-22)*max/(max-min),y=v=>Math.max(min,v)<0?y0+(-Math.max(min,v))/(-min)*(H-22-y0):y0-v/max*(y0-8),cy=y(h);
  const txt=`${hm(t)} · ${h.toLocaleString('fr-FR',{maximumFractionDigits:1})}°`,lw=txt.length*6.6+12,tx=Math.min(W-lw-2,Math.max(2,px+8));
  g.setAttribute('visibility','visible');g.querySelector('line').setAttribute('x1',px);g.querySelector('line').setAttribute('x2',px);
  g.querySelector('circle').setAttribute('cx',px);g.querySelector('circle').setAttribute('cy',cy);
  g.querySelector('rect').setAttribute('x',tx);g.querySelector('rect').setAttribute('y',Math.max(2,cy-30));g.querySelector('rect').setAttribute('width',lw);
  const tt=g.querySelector('text');tt.setAttribute('x',tx+6);tt.setAttribute('y',Math.max(2,cy-30)+15);tt.textContent=txt});
$('#ciel').addEventListener('pointerleave',()=>$('#ciel-survol')?.setAttribute('visibility','hidden'));

/* ---------- Démarrage ---------- */
selLieu();vue();horloge();setInterval(horloge,15e3);
chargerIndex();setInterval(()=>{if(!document.hidden)chargerIndex()},3e5);
navigator.permissions?.query({name:'geolocation'}).then(p=>{if(p.state==='granted')navigator.geolocation.getCurrentPosition(x=>{pos=[x.coords.latitude,x.coords.longitude];if(!$('#q').value&&!arretOuvert)recherche()},()=>{},{maximumAge:6e4})}).catch(()=>{});
meteo();setInterval(meteo,9e5);
soleil();setInterval(soleil,6e4);
agenda();externe();setInterval(externe,9e5);setInterval(()=>{if(!$('#console').hidden)agenda()},12e4);
window.P2={get IDX(){return IDX},donnees:json,couleurs,picto,RESEAU};
function majEV(l){EV=l;garde('agenda',EV);agenda()}
window.P={GI,distTxt,planifier,marque,majEV,$,esc,garde,hm,ymd,hex,nf,dist,sansAccent,republicain,heures,hauteur,occurrences,dateParis,editer,agenda,toast,position,geocoder,pluie,ciel,marche,pastilleLeg,pictoLeg,resume,polyligne,chargerLeaflet,detail,TRAJETS,MARGE,get EV(){return EV},get EXT(){return EXT},get LIEU(){return LIEU},get ICI(){return ICI},get courant(){return ITI_COURANT},get carte(){return carte}};
window.dispatchEvent(new Event('polis-pret'));
}
