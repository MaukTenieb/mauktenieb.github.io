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
}
const heure = d => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

// 1. Départs : recherche, arrêt, temps réel
for (const [t, th] of [[[390, 844], "light"], [[200, 260], "light"], [[1440, 900], "dark"]])
  await cas("departs", async (p, m) => {
    await p.goto(SITE + "#transports"); await p.waitForFunction(() => document.querySelector("#statut")?.textContent.startsWith("Flux de"), null, { timeout: 30000 });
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
    await p.goto(SITE + "#meteo"); await p.waitForSelector("#maint .tbig", { timeout: 30000 });
    m.temperature = await p.textContent("#maint .tbig");
    m.heures = await p.locator("#heures > div").count();
    m.jours_meteo_france = await p.locator("#j4 li").count();
    m.jours_tendance = await p.locator("#j14 li").count();
    m.debordement = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  }, t, th);

// 3. Soleil et dates
await cas("soleil", async (p, m) => {
  await p.goto(SITE + "#soleil"); await p.waitForSelector("#sol li", { timeout: 10000 });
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
    await p.goto(SITE + "#agenda");
    await p.waitForFunction(() => { const t = [...document.querySelectorAll(".trajet")]; return t.length === 2 && t.every(x => x.dataset.ok !== undefined && !x.textContent.includes("Calcul")); }, null, { timeout: 90000 });
    m.resumes = (await p.locator(".trajet").allTextContents()).map(s => s.replace(/\s+/g, " ").trim());
    if (!m.resumes.every(s => s.includes("De ta position"))) throw new Error("départ GPS absent : " + m.resumes.join(" | "));
    if (await p.locator('.trajet[data-ok="1"]').count() < 2) throw new Error("itinéraire manquant");
    await p.locator('.trajet[data-ok="1"]').first().click();
    await p.waitForSelector(".etapes li", { timeout: 15000 }); await p.waitForTimeout(2500);
    m.etapes = await p.locator(".etapes li").allTextContents();
    m.traces_carte = await p.locator("#iti-carte path.leaflet-interactive").count();
    m.tuiles = await p.locator("#iti-carte img.leaflet-tile-loaded").count();
  }, t, th);

rapport.fin = new Date().toISOString();
rapport.bilan = rapport.cas.map(c => `${c.ok && !c.erreurs.length ? "OK " : "KO "}${c.nom} ${c.taille} ${c.theme}`);
await writeFile(`${OUT}/rapport.json`, JSON.stringify(rapport, null, 1));
await navigateur.close();
console.log(rapport.bilan.join("\n"));
