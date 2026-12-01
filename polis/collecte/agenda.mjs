// Polis : relais chiffré de l'agenda Google.
// Lit l'adresse iCal secrète (POLIS_ICAL), chiffre le calendrier en AES-256-GCM avec une clé
// dérivée du mot de passe (POLIS_CLE, PBKDF2-SHA-256, 600 000 itérations) et écrit sortie/agenda.chiffre.json.
// Seul un appareil qui connaît le mot de passe lit le contenu. Node 20 et plus, zéro dépendance.
import { writeFile } from "node:fs/promises";

const url = process.env.POLIS_ICAL, cle = process.env.POLIS_CLE, sortie = process.env.POLIS_SORTIE || "sortie";
if (!url || !cle) { console.log("agenda : secrets absents, étape sautée"); process.exit(0); }
if (!url.startsWith("https://")) throw new Error("agenda : adresse https attendue");

const r = await fetch(url, { headers: { "User-Agent": "Polis/1.0 (+https://mauktenieb.github.io/polis/)" } });
if (!r.ok) throw new Error("agenda : réponse " + r.status);
const ics = await r.text();
if (!ics.includes("BEGIN:VCALENDAR")) throw new Error("agenda : contenu iCal attendu");

const enc = new TextEncoder(), sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey("raw", enc.encode(cle), "PBKDF2", false, ["deriveKey"]);
const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: sel, iterations: 600000, hash: "SHA-256" }, base,
  { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(ics)));
const b64 = u => Buffer.from(u).toString("base64");
await writeFile(`${sortie}/agenda.chiffre.json`, JSON.stringify({ v: 1, g: Math.floor(Date.now() / 1000), it: 600000, s: b64(sel), iv: b64(iv), c: b64(c) }));
console.log(`agenda : ${ics.split("BEGIN:VEVENT").length - 1} évènements chiffrés`);
