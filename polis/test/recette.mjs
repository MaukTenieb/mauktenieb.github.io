// Polis : recette sur le site en ligne, avec les vrais services (météo, itinéraires, adresses, flux).
// Écrit recette/rapport.json et des captures d'écran.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const SITE = "https://mauktenieb.github.io/polis/";
const OUT = "recette";
await mkdir(OUT, { recursive: true });
const rapport = { debut: new Date().toISOString(), cas: [] };
const navigateur = await chromium.launch();

async function contexte(largeur, hauteur, theme) {
  const c = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur }, colorScheme: theme, locale: "fr-FR", timezoneId: "Europe/Paris",
    geolocation: { latitude: 43.6045, longitude: 1.444, accuracy: 15 }, permissions: ["geolocation"],
  });
  const p = await c.newPage(), erreurs = [], echecs = [];
  p.on("pageerror", e => erreurs.push(String(e)));
  p.on("console", m => { if (m.type() === "error") erreurs.push(m.text()); });
  p.on("requestfailed", r => echecs.push(r.url().slice(0, 140) + " : " + (r.failure()?.errorText || "")));
  p.on("response", r => { if (r.status() >= 400) echecs.push(r.url().slice(0, 140) + " : " + r.status()); });
  return { c, p, erreurs, echecs };
}
async function cas(nom, fn, taille = [390, 844], theme = "light") {
  const { c, p, erreurs, echecs } = await contexte(taille[0], taille[1], theme);
  const r = { nom, taille: taille.join("x"), theme, ok: false, mesures: {} };
  try { await fn(p, r.mesures); r.ok = true; } catch (e) { r.echec = String(e).slice(0, 400); }
  await p.screenshot({ path: `${OUT}/${nom}-${taille[0]}-${theme}.png`, fullPage: false }).catch(() => {});
  r.erreurs = erreurs; r.requetes_en_echec = echecs.filter(u => !u.includes("tile.openstreetmap.org"));
  rapport.cas.push(r); await c.close();
  await writeFile(`${OUT}/rapport.json`, JSON.stringify(rapport, null, 1)); /* rapport partiel : lisible même si la recette dépasse son temps */
}
const heure = d => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

// 1. Départs : recherche, arrêt, temps réel
for (const [t, th] of [[[390, 844], "light"], [[200, 260], "light"], [[1440, 900], "dark"]])
  await cas("departs", async (p, m) => {
    await p.goto(SITE + "#transports"); m.onglet = await p.evaluate(() => !document.querySelector("#trajet").hidden && !!document.querySelector("#trajet #departs")); if (!m.onglet) throw new Error("départs hors de l'onglet transports"); await p.waitForFunction(() => /⟳/.test(document.querySelector("#statut")?.textContent || ""), null, { timeout: 30000 });
    m.statut = await p.textContent("#statut");
    await p.fill("#q", "capitole"); await p.waitForSelector("#res li button", { timeout: 10000 });
    m.resultats = await p.locator("#res li button").count();
    await p.locator("#res li button").first().click(); await p.waitForSelector(".dep li", { timeout: 15000 });
    m.lignes_affichees = await p.locator(".dep li").count();
    m.passages_temps_reel = await p.locator(".min i.rt").count();
    m.debordement = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  }, t, th);

// 2. Météo réelle
for (const [t, th] of [[[390, 844], "light"], [[390, 844], "dark"], [[200, 260], "light"]])
  await cas("meteo", async (p, m) => {
    await p.goto(SITE + "#meteo"); await p.waitForSelector("#maint .tbig", { timeout: 45000 });
    m.soljour = await p.textContent("#soljour");
    m.temperature = await p.textContent("#maint .tbig");
    m.heures = await p.locator("#heures > div").count();
    m.jours_meteo_france = await p.locator("#j4 li").count();
    m.jours_tendance = await p.locator("#j14 li").count();
    m.debordement = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  }, t, th);

// 3. Soleil et dates
await cas("soleil", async (p, m) => {
  await p.goto(SITE + "#meteo"); await p.click("#meteo details:nth-of-type(2) summary"); await p.waitForSelector("#sol li", { timeout: 10000 });
  m.lignes = await p.locator("#sol li").count();
  m.lever = await p.locator("#sol li").nth(3).textContent();
  m.date_greg = await p.textContent("#greg"); m.date_rep = await p.textContent("#rep");
  m.courbe = await p.locator("#ciel polyline").count();
});

// 4. Agenda : rendez-vous réel, itinéraire réel Transitous, carte
for (const [t, th] of [[[390, 844], "light"], [[1440, 900], "dark"]])
  await cas("agenda-itineraire", async (p, m) => {
    const rdv = new Date(Date.now() + 3 * 3600e3);
    const j = rdv.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
    await p.addInitScript(([d, h]) => {
      if (!localStorage.getItem("polis.agenda")) localStorage.setItem("polis.agenda", JSON.stringify([
        { id: "r1", t: "Concert", d, h, l: "Odyssud, Blagnac" },
        { id: "r2", t: "Rendez-vous", d, h, l: "Gare Matabiau, Toulouse" }]));
    }, [j, heure(rdv)]);
    await p.goto(SITE + "#planning");
    await p.waitForFunction(() => { const t = [...document.querySelectorAll(".trajet")]; return t.length === 2 && t.every(x => x.dataset.ok !== undefined && !x.textContent.includes("Calcul")); }, null, { timeout: 90000 });
    m.resumes = (await p.locator(".trajet").allTextContents()).map(s => s.replace(/\s+/g, " ").trim());
    m.depart_gps = await p.evaluate(() => [...P.TRAJETS.values()].filter(r => r.it).every(r => r.gps)); if (!m.depart_gps) throw new Error("départ GPS absent");
    if (await p.locator('.trajet[data-ok="1"]').count() < 2) throw new Error("itinéraire manquant");
    await p.locator('.trajet[data-ok="1"]').first().click();
    await p.waitForSelector(".etapes li", { timeout: 15000 }); await p.waitForTimeout(2500);
    m.etapes = await p.locator(".etapes li").allTextContents();
    m.traces_carte = await p.locator("#iti-carte path.leaflet-interactive").count();
    m.tuiles = await p.locator("#iti-carte img.leaflet-tile-loaded").count();
  }, t, th);

// 4b. Tableau de bord : ciel, GPS, départs autour de soi
for (const [t, th] of [[[390, 844], "light"], [[1440, 900], "dark"], [[200, 260], "light"]])
  await cas("tableau", async (p, m) => {
    const rdv = new Date(Date.now() + 2 * 3600e3);
    await p.addInitScript(([d, h]) => { localStorage.setItem("polis.agenda", JSON.stringify([{ id: "t1", t: "Train", d, h, l: "Gare Matabiau, Toulouse" }])); localStorage.setItem("polis.trajets-epingles", JSON.stringify([{ n: "Odyssud", lat: 43.6489, lon: 1.3622 }])); }, [rdv.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }), heure(rdv)]);
    await p.goto(SITE); await p.waitForSelector("#t-ciel .w-t", { timeout: 45000 });
    m.ciel = (await p.textContent("#t-ciel")).replace(/\s+/g, " ").trim();
    await p.waitForFunction(() => /±/.test(document.querySelector("#gps-ou")?.textContent || ""), null, { timeout: 30000 });
    m.gps = await p.textContent("#gps-ou");
    await p.waitForSelector("#t-epi .w-dep", { timeout: 45000 }); m.epingle = (await p.textContent("#t-epi")).replace(/\s+/g, " ").trim();
    await p.waitForTimeout(1500); m.tuiles_carte = await p.locator("#gps-carte img.leaflet-tile-loaded").count(); m.arrets_carte = await p.locator("#gps-carte .pin-arret").count(); m.rdv = (await p.textContent("#t-rdv")).replace(/\s+/g, " ").trim(); m.trace_rdv = await p.locator("#gps-carte path.leaflet-interactive").count();
    m.debordement = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  }, t, th);

// 4c. HIIT
await cas("hiit", async (p, m) => {
  await p.goto(SITE + "#hiit");
  for (let k = 0; k < 7; k++) await p.click('[data-ex="dips"]');
  for (let k = 0; k < 4; k++) await p.click('[data-ex="triceps"]');
  await p.click('[data-ex="stretch"]'); await p.click("#h-bande .hb.auj"); await p.click("#h-bande .hb.auj");
  m.dips = await p.textContent('[data-ex="dips"] .h-n'); m.triceps = await p.textContent('[data-ex="triceps"] .h-n'); m.stretch = await p.textContent('[data-ex="stretch"] .h-n');
  m.jour_niveau = await p.getAttribute("#h-bande .hb.auj", "class"); m.ik = await p.getAttribute("#ik-fig", "src");
  m.agenda_hiit = await p.evaluate(() => P.EV.find(e => e.id.startsWith("hiit-")) || null);
  if (m.dips !== "0" || m.triceps !== "0" || m.stretch !== "1" || !/n3/.test(m.jour_niveau)) throw new Error("compteurs HIIT faux");
  if (!m.agenda_hiit?.s || !/1/.test(m.agenda_hiit.n || "")) throw new Error("séance HIIT absente de l'agenda");
  // agenda → HIIT : un rendez-vous sport d'hier allume la case d'hier ; supprimer le rendez-vous HIIT éteint le jour
  m.hier = await p.evaluate(() => { const k = P.ymd(new Date(Date.now() - 864e5)); P.majEV(P.EV.concat({ id: "s1", t: "Muscu", d: k, h: "18:00", a: 1 })); return document.querySelector(`#h-bande [data-j="${k}"]`).className; });
  m.efface = await p.evaluate(() => { P.majEV(P.EV.filter(e => !e.id.startsWith("hiit-"))); return document.querySelector("#h-bande .hb.auj").className; });
  if (!/n1/.test(m.hier) || !/n0/.test(m.efface)) throw new Error("lien agenda ⇄ HIIT faux : " + m.hier + " / " + m.efface); m.ik_charge = await p.evaluate(() => { const i = document.querySelector("#ik-fig"); return i.complete && i.naturalWidth > 0 && i.classList.contains("vu"); }); if (!/fig\/[a-z0-9]+\.webp$/.test(m.ik) || !m.ik_charge) throw new Error("figurine Insert Koin absente");
}, [200, 260]);

// 4 bis. Inventaire (garde-robe, équipement) et bons plans
await cas("inventaire", async (p, m) => {
  await p.goto(SITE + "#inventaire"); await p.click('[data-m="hiver"]');
  await p.click('[data-z="torse"]'); await p.click('[data-add="#2f6fb3"]'); await p.click('[data-add="#1b1b1b"]');
  await p.locator('[data-z="jambes"] rect').first().click(); await p.click('[data-add="#1f3a5f"]');
  m.pourcent = await p.textContent(".inv-pc"); m.zones = await p.getAttribute('[data-z="torse"]', "aria-label");
  await p.click('[data-m="eq"]'); await p.click('[data-e="lit"]'); await p.click('[data-add="#f2f2f0"]'); m.equipement = await p.textContent(".inv-tot b");
  m.debordement = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (m.pourcent.trim() !== "25%" || m.zones !== "Torse 2" || !/^4/.test(m.equipement) || m.debordement) throw new Error("inventaire faux : " + JSON.stringify(m));
}, [390, 844], "dark");
await cas("bons-plans", async (p, m) => {
  await p.goto(SITE + "#bons"); await p.waitForSelector(".bp, #bp .vide:not(.pouls)", { timeout: 30000 });
  m.offres = await p.locator(".bp").count(); m.premieres = (await p.locator(".bp").allTextContents()).slice(0, 5).map(s => s.replace(/\s+/g, " ").trim());
  m.prix = await p.evaluate(() => [...document.querySelectorAll(".bp-p")].map(x => parseInt(x.textContent)));
  m.maj = await p.textContent("#bp-maj");
  if (!m.offres) throw new Error("zéro bon plan publié"); if (m.prix.some((x, i) => i && x < m.prix[i - 1])) throw new Error("classement par prix faux");
}, [390, 844], "light");

await cas("hors-ligne", async (p, m) => {
  await p.goto(SITE); await p.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true), null, { timeout: 20000 });
  await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 }); await p.waitForTimeout(2500);
  await p.context().setOffline(true); await p.reload(); await p.waitForTimeout(2000);
  m.boutons = await p.locator("nav button").count(); m.classe = await p.evaluate(() => document.documentElement.className);
  m.figurine = await p.evaluate(() => document.querySelector("#ik-fig")?.naturalWidth || 0);
  await p.goto(SITE + "#bons").catch(() => {}); await p.waitForSelector(".bp", { timeout: 15000 }).catch(() => {}); m.bons_plans_hors_ligne = await p.locator(".bp").count();
  await p.goto(SITE + "#transports").catch(() => {}); await p.waitForTimeout(3000); m.statut_hors_ligne = (await p.textContent("#statut").catch(() => "")).trim().slice(0, 80);
  m.manifeste = await p.evaluate(async () => { try { const r = await fetch("manifest.webmanifest"); const j = await r.json(); return [j.name, j.display, j.icons.length, j.shortcuts.length]; } catch (e) { return String(e); } });
  await p.context().setOffline(false);
  if (!m.bons_plans_hors_ligne) throw new Error("bons plans absents hors ligne");
  if (m.boutons < 8 || !/hors-ligne/.test(m.classe)) throw new Error("appli indisponible hors ligne : " + JSON.stringify(m));
}, [390, 844], "light");

// 5. Planning : cinq vues
for (const [t, th] of [[[390, 844], "light"], [[1440, 900], "dark"]])
  await cas("planning", async (p, m) => {
    await p.addInitScript(() => { if (!localStorage.getItem("polis.agenda")) localStorage.setItem("polis.agenda", JSON.stringify([{ id: "x", t: "Essai", d: new Date().toLocaleDateString("en-CA"), h: "20:00", h2: "21:00", l: "Capitole, Toulouse" }])); });
    await p.goto(SITE + "#planning");
    for (const v of ["jour", "semaine", "mois", "trimestre", "liste"]) { await p.click(`[data-cv="${v}"]`); await p.waitForTimeout(300); m[v] = await p.locator("#cal [data-ev]").count(); }
    await p.click('[data-cv="semaine"]');
  }, t, th);

// 6. Trajet libre réel : suggestions, options, guidage
for (const [t, th] of [[[390, 844], "light"], [[1440, 900], "dark"]])
  await cas("trajet", async (p, m) => {
    await p.goto(SITE + "#trajet"); await p.fill("#tr-a", "Gare Matabiau");
    await p.waitForSelector("#tr-sugg button", { timeout: 15000 }); m.suggestions = await p.locator("#tr-sugg button").allTextContents();
    await p.locator("#tr-sugg button").first().click();
    await p.waitForSelector(".option", { timeout: 45000 }); m.options = (await p.locator(".option").allTextContents()).map(s => s.replace(/\s+/g, " ").trim()).slice(0, 4);
    await p.waitForTimeout(1500);
    m.trace_carte = await p.locator("#tr-carte path.leaflet-interactive").count();
    if (m.trace_carte < 1) throw new Error("parcours absent de la carte");
    m.gps_onglet = await p.textContent("#tr-ou");
    const verif = async (mode) => p.evaluate(([mode]) => { const l = [...P.TRAJETS.entries()].filter(([k]) => k.startsWith("libre|")).map(([, r]) => r);
      const km = r => P.dist([r.orig.lat, r.orig.lon], [r.dest.lat, r.dest.lon]);
      return l.map(r => ({ dep: Date.parse(r.it.startTime), arr: Date.parse(r.it.endTime), min: Math.round(r.it.duration / 60), km: +km(r).toFixed(2) })); }, [mode]);
    m.maintenant = await verif("now");
    const bornes = m.maintenant.filter(o => o.min > 20 + o.km / 4.5 * 60 * 1.6);
    if (bornes.length) throw new Error("durée aberrante : " + JSON.stringify(bornes));
    const { loc, ms } = await p.evaluate(() => { const d = new Date(Date.now() + 2 * 3600e3); d.setMinutes(0, 0, 0); return { loc: new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16), ms: d.getTime() }; });
    const cible = new Date(ms); m.cible = loc;
    const attendre = async () => { await p.waitForFunction(() => !document.querySelector("#tr-res .pouls"), null, { timeout: 60000 }); const e = await p.locator("#tr-res [data-err]").getAttribute("data-err").catch(() => null); if (e !== null) throw new Error("service : " + e); };
    await p.click('[data-q="arr"]'); await p.fill("#tr-t", loc); await p.click("#tr-f .large"); await attendre();
    m.arriver = await verif("arr");
    if (!m.arriver.length || m.arriver.some(o => o.arr > cible.getTime() + 6e4) || Math.max(...m.arriver.map(o => o.arr)) < cible.getTime() - 40 * 6e4) throw new Error("« Arriver à » faux : " + JSON.stringify(m.arriver.slice(0, 3)) + " cible " + cible.toISOString());
    await p.click('[data-q="dep"]'); await p.fill("#tr-t", loc); await p.click("#tr-f .large"); await attendre();
    m.partir = await verif("dep");
    if (!m.partir.length || m.partir.some(o => o.dep < cible.getTime() - 6e4)) throw new Error("« Partir à » faux : " + JSON.stringify(m.partir.slice(0, 3)) + " cible " + cible.toISOString());
    await p.click('[data-q="now"]'); await p.click("#tr-f .large"); await attendre();
    await p.locator(".option").first().click(); await p.waitForSelector(".etapes li", { timeout: 15000 });
    await p.click("#guider"); await p.waitForSelector("#guide .g-ins", { timeout: 15000 }); await p.waitForTimeout(3000);
    m.guidage = (await p.textContent("#guide")).replace(/\s+/g, " ").trim();
    if (/Marche jusqu|Arrivée prévue|ensuite|Passage à|direction|descends/.test(m.guidage)) throw new Error("phrases dans le guidage : " + m.guidage);
    // marche simulée le long de la première étape à pied, puis sortie du trajet
    const pts = await p.evaluate(() => { const l = P.courant.it.legs[0]; return l.mode === "WALK" && l.legGeometry?.points ? P.polyligne(l.legGeometry.points, l.legGeometry.precision) : null; });
    if (pts && pts.length > 1) {
      const n = Math.min(10, pts.length);
      for (let k = 0; k < n; k++) { const q = pts[Math.round(k * (pts.length - 1) / (n - 1))]; await p.context().setGeolocation({ latitude: q[0], longitude: q[1], accuracy: 8 }); await p.waitForTimeout(900); }
      const fin = pts[pts.length - 1]; await p.context().setGeolocation({ latitude: fin[0], longitude: fin[1], accuracy: 5 }); await p.waitForTimeout(1500);
      m.guidage_apres_marche = (await p.textContent("#guide")).replace(/\s+/g, " ").trim();
      if (m.guidage_apres_marche === m.guidage) throw new Error("étape restée identique après la marche");
      await p.click("#guider"); await p.context().setGeolocation({ latitude: pts[0][0], longitude: pts[0][1], accuracy: 8 }); await p.click("#guider"); await p.waitForTimeout(1500);
      for (let k = 1; k <= 4; k++) { await p.context().setGeolocation({ latitude: pts[0][0] + 0.006 + k * 0.0003, longitude: pts[0][1] - 0.006, accuracy: 8 }); await p.waitForTimeout(1200); }
      await p.waitForTimeout(8000);
      m.guidage_hors_trajet = (await p.textContent("#guide")).replace(/\s+/g, " ").trim();
      m.depart_recalcule = await p.evaluate(() => P.courant?.orig ? [P.courant.orig.lat, P.courant.orig.lon] : null);
    } else m.marche = "première étape sans tracé à pied";
  }, t, th);

// 7. Post-its
await cas("postits", async (p, m) => {
  await p.goto(SITE + "#postits"); await p.fill("#pi-t", "Note d'essai"); await p.click("#pi-f .plus");
  await p.locator(".pi .n-pin").first().click(); await p.goto(SITE + "#console"); m.epinglees = await p.locator("#notes-pin .db-pi").count();
});

// 8. Un seul onglet visible à la fois
await cas("onglets", async (p, m) => {
  await p.goto(SITE); const vues = await p.$$eval("nav button[data-v]", l => l.map(b => b.dataset.v)); m.onglets = vues.length;
  for (const v of vues) { await p.goto(SITE + "#" + v); await p.waitForTimeout(300);
    const vis = await p.evaluate(l => l.filter(x => { const e = document.getElementById(x); return e && getComputedStyle(e).display !== "none"; }), vues);
    if (vis.length !== 1 || vis[0] !== v) throw new Error(`#${v} : sections visibles ${vis.join(", ")}`); }
});

// 9. DuoRhogo : phrase du jour, décorticage, fiche dans les Post-its
for (const [t, th] of [[[390, 844], "light"], [[1440, 900], "dark"]])
  await cas("duorhogo", async (p, m) => {
    await p.goto(SITE + "#duo"); await p.waitForSelector("#duo-ph .duo-w, #duo-ph .duo-hu", { timeout: 15000 });
    m.revision = await p.locator("#duo-q", { hasText: "Révision" }).count(); m.voix_hongroise = await p.evaluate(() => !document.querySelector("#duo-dire").hidden);
    for (let i = 0; i < 200 && !(await p.$("#duo-re")); i++) {
      const w = await p.$$("#duo-ph button.duo-w:not([disabled])");
      if (w.length) { for (const x of w) { if (!(await p.$("#duo-ph button.duo-w:not([disabled])"))) break; await x.click({ timeout: 2000 }).catch(() => {}); } await p.waitForTimeout(400); if (await p.$("#duo-go")) await p.click("#duo-go"); await p.waitForTimeout(700); continue; }
      const o = await p.$(".duo-o:not([disabled])"); if (o) { await o.click(); await p.click("#duo-go"); await p.waitForTimeout(700); continue; }
      if (await p.$(".duo-t:not([disabled])")) { for (let k = 0; k < 12 && await p.$(".duo-t:not([disabled])"); k++) for (const x of await p.$$(".duo-t:not([disabled])")) await x.click().catch(() => {}); await p.click("#duo-go"); await p.waitForTimeout(1200); continue; }
      await p.waitForTimeout(300);
    }
    m.phrase = (await p.textContent(".duo-ctx.fin").catch(() => "")).trim().slice(0, 90); m.erreurs_quiz = await p.evaluate(() => JSON.parse(localStorage.getItem("polis.duo") || "{}").err);
    m.fiche = !!(await p.$("#duo-re")); m.figure_tourne = !!(await p.$(".duo-tour"));
    m.postit = await p.evaluate(() => JSON.parse(localStorage.getItem("polis.notes") || "[]").filter(n => n.t.startsWith("DuoRhogo")).length);
    if (!m.fiche || m.postit !== 1) throw new Error("fiche ou Post-it absent");
  }, t, th);

// 10. À voir plus tard : partage d'une vidéo, titre par oEmbed, vignette, retrait
for (const [t, th] of [[[390, 844], "light"], [[1440, 900], "dark"]])
  await cas("avoir", async (p, m) => {
    await p.goto(SITE + "?text=" + encodeURIComponent("https://youtu.be/jNQXAC9IVRw?si=x et https://www.youtube.com/watch?v=dQw4w9WgXcQ"));
    await p.waitForSelector("#av-l li[data-id]", { timeout: 10000 }); m.url = await p.evaluate(() => location.search + location.hash);
    await p.waitForFunction(() => [...document.querySelectorAll("#av-l .av-t")].every(e => !/^[\w-]{11}$/.test(e.textContent)), null, { timeout: 20000 }).catch(() => {});
    m.titres = await p.$$eval("#av-l .av-t", l => l.map(e => e.textContent)); m.chaines = await p.$$eval("#av-l small", l => l.map(e => e.textContent));
    m.vignettes = await p.$$eval("#av-l img", l => l.map(i => i.naturalWidth));
    await p.click("#av-l li:first-child .av-x"); m.apres_retrait = await p.locator("#av-l li[data-id]").count();
    if (m.titres.some(x => /^[\w-]{11}$/.test(x)) || m.vignettes.some(w => !w)) throw new Error("titre ou vignette manquant");
  }, t, th);

// 11. Designing Your Life : jauges, journal, plan retenu, persistance
for (const [t, th] of [[[390, 844], "light"], [[1440, 900], "dark"]])
  await cas("vie", async (p, m) => {
    await p.goto(SITE + "#vie"); await p.click('[data-g="g.jeu"][data-v="2"]'); await p.fill('[data-p="pb"]', "Remonter la jauge du jeu");
    await p.click('#vie-mode [data-m="journal"]'); await p.fill("#vie-jf [name=act]", "Marche au bord de la Garonne"); await p.click('[data-e="en"][data-v="2"]'); await p.click("#vie-jf .vie-ok");
    await p.click('#vie-mode [data-m="odyssee"]'); await p.fill('[data-p="o.0.ti"]', "Essai de plan"); await p.click('[data-oc="0"]');
    await p.click('#vie-mode [data-m="tableau"]'); await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(800);
    m.etat = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("polis.vie")); return { jeu: s.g.jeu, pb: s.pb, journal: s.j.length, plan: s.oc }; });
    m.tableau = (await p.textContent("#vie-z")).replace(/\s+/g, " ").slice(0, 200);
    if (m.etat.jeu !== 2 || m.etat.journal !== 1 || m.etat.plan !== 0) throw new Error("état perdu");
  }, t, th);

rapport.fin = new Date().toISOString();
rapport.bilan = rapport.cas.map(c => `${c.ok && !c.erreurs.length ? "OK " : "KO "}${c.nom} ${c.taille} ${c.theme}`);
await writeFile(`${OUT}/rapport.json`, JSON.stringify(rapport, null, 1));
await navigateur.close();
console.log(rapport.bilan.join("\n"));
