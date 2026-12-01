"""Polis : collecte des flux de transport public de Toulouse et de son agglomération.

Sources (licence ODbL) : Tisséo (GTFS + GTFS-RT), SNCF Voyageurs (GTFS + GTFS-RT),
Région Occitanie, cars liO (GTFS + GTFS-RT). Le script fusionne horaires théoriques
et temps réel, arrêt par arrêt, pour les 150 minutes à venir, et écrit des fichiers
JSON légers dans le dossier de sortie.
"""
import csv, hashlib, html, io, json, math, os, re, sys, time, urllib.request, zipfile
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from google.transit import gtfs_realtime_pb2

TZ = ZoneInfo("Europe/Paris")
CENTRE = (43.6045, 1.4440)  # Capitole
RAYON_KM = 40
FENETRE = (-120, 150 * 60)  # secondes autour de maintenant
CACHE = os.environ.get("POLIS_CACHE", "cache")
SORTIE = os.environ.get("POLIS_SORTIE", "sortie")
MAX_OCTETS = 400 * 1024 * 1024  # garde-fou contre un fichier démesuré
UA = {"User-Agent": "Polis/1.0 (+https://mauktenieb.github.io/polis/)"}

RESEAUX = [
    # code, nom, jeu data.gouv statique, jeu data.gouv temps réel, filtre géographique
    ("T", "Tisséo", "tisseo-offre-de-transport-gtfs", "tisseo-offre-de-transport-gtfs", False),
    ("S", "SNCF", "horaires-sncf", "horaires-sncf", True),
    ("L", "liO", "reseau-lio-occitanie", "reseau-lio-occitanie", True),
]
RT_DIRECT = {"T": ["https://api.tisseo.fr/opendata/gtfsrt/GtfsRt.pb"],
             "S": ["https://proxy.transport.data.gouv.fr/resource/sncf-gtfs-rt-trip-updates",
                   "https://proxy.transport.data.gouv.fr/resource/sncf-gtfs-rt-service-alerts"]}
STATIQUE_DIRECT = {"T": "https://www.data.gouv.fr/api/1/datasets/r/64318177-f5b5-4144-a6be-2d0f22d26c77"}

statut = {"genere": 0, "reseaux": {}, "erreurs": []}


def lire(url, timeout=90):
    if not url.startswith("https://"):
        raise ValueError("adresse refusée : https seulement")
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read(MAX_OCTETS + 1)
    if len(data) > MAX_OCTETS:
        raise ValueError("fichier trop lourd")
    return data


def ressources(slug):
    data = json.loads(lire(f"https://www.data.gouv.fr/api/1/datasets/{slug}/"))
    return data.get("resources", [])


def choisir_statique(slug):
    for r in ressources(slug):
        f = (r.get("format") or "").lower()
        t = (r.get("title") or "").lower() + " " + (r.get("url") or "").lower()
        if f == "gtfs":
            return r["url"]
        if f in ("zip", "octet-stream", "") and "gtfs" in t and not any(x in t for x in ("netex", "gtfs-rt", "gtfsrt", ".pdf")):
            return r["url"]
    return None


def choisir_rt(slug):
    urls = []
    for r in ressources(slug):
        f = (r.get("format") or "").lower()
        u = r.get("url") or ""
        if f in ("gtfs-rt", "gtfsrt", "pb", "protobuf") or u.endswith(".pb"):
            urls.append(u)
    return urls


def zip_statique(code, url):
    os.makedirs(CACHE, exist_ok=True)
    chemin = os.path.join(CACHE, f"{code}-{datetime.now(TZ).date().isoformat()}.zip")
    if not os.path.exists(chemin):
        for vieux in os.listdir(CACHE):
            if vieux.startswith(code + "-"):
                os.remove(os.path.join(CACHE, vieux))
        with open(chemin, "wb") as f:
            f.write(lire(url, 300))
    return zipfile.ZipFile(chemin)


def table(z, nom):
    if nom not in z.namelist():
        return
    with z.open(nom) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def secondes(hms):
    h, m, s = hms.strip().split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def mode(route_type):
    t = int(route_type or 3)
    if t in (0, 900, 901, 902, 905, 906): return "tram"
    if t in (1, 400, 401, 402, 403, 404): return "metro"
    if t == 2 or 100 <= t < 200: return "train"
    if t in (6, 1300, 1301, 1302, 1303, 1304, 1305, 1306, 1307): return "cable"
    if t == 7 or t == 1400: return "funi"
    if 200 <= t < 300: return "car"
    return "bus"


def services_actifs(z, jours):
    actifs = {j: set() for j in jours}
    noms = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    for r in table(z, "calendar.txt"):
        debut, fin = r["start_date"], r["end_date"]
        for j in jours:
            k = j.strftime("%Y%m%d")
            if debut <= k <= fin and r[noms[j.weekday()]] == "1":
                actifs[j].add(r["service_id"])
    for r in table(z, "calendar_dates.txt"):
        for j in jours:
            if r["date"] == j.strftime("%Y%m%d"):
                (actifs[j].add if r["exception_type"] == "1" else actifs[j].discard)(r["service_id"])
    return actifs


def base_jour(j):
    # Les horaires GTFS partent de « midi moins 12 h » du jour de service.
    midi = datetime(j.year, j.month, j.day, 12, tzinfo=TZ)
    return int(midi.timestamp()) - 43200


def texte_brut(t):
    t = re.sub(r"(?i)<br\s*/?>|</p>|</li>|</h\d>", "\n", t or "")
    t = html.unescape(re.sub(r"<[^>]+>", "", t))
    return re.sub(r"\n{3,}", "\n\n", t).strip()


def charger_rt(urls):
    trajets, alertes = {}, []
    for u in urls:
        msg = None
        for essai, delai in enumerate((45, 120)):
            try:
                msg = gtfs_realtime_pb2.FeedMessage()
                msg.ParseFromString(lire(u, delai))
                break
            except Exception as e:
                msg = None
                if essai:
                    statut["erreurs"].append(f"temps réel {u.split('?')[0]} : {e}")
                else:
                    time.sleep(5)
        if msg is None:
            continue
        for ent in msg.entity:
            if ent.HasField("trip_update"):
                tu = ent.trip_update
                maj = []
                for s in tu.stop_time_update:
                    ev = s.departure if s.HasField("departure") else s.arrival
                    maj.append((s.stop_sequence if s.HasField("stop_sequence") else -1, s.stop_id,
                                ev.time if ev.HasField("time") else 0,
                                ev.delay if ev.HasField("delay") else None,
                                s.schedule_relationship))
                trajets[tu.trip.trip_id] = (tu.trip.schedule_relationship, maj)
            if ent.HasField("alert"):
                a = ent.alert
                def texte(ts):
                    tr = list(ts.translation)
                    for t in tr:
                        if t.language.lower().startswith("fr"):
                            return t.text
                    return tr[0].text if tr else ""
                alertes.append({
                    "titre": texte_brut(texte(a.header_text)), "texte": texte_brut(texte(a.description_text)),
                    "routes": sorted({e.route_id for e in a.informed_entity if e.route_id}),
                    "trajets": sorted({e.trip.trip_id for e in a.informed_entity if e.HasField("trip") and e.trip.trip_id}),
                    "arrets": sorted({e.stop_id for e in a.informed_entity if e.stop_id}),
                    "periodes": [[p.start or 0, p.end or 0] for p in a.active_period],
                })
    return trajets, alertes


def heure_rt(trajet_rt, stop_id, seq, prevue):
    rel, maj = trajet_rt
    if rel == 3:  # CANCELED
        return prevue, 1
    retard, statut_arret = None, 0
    for s_seq, s_id, s_time, s_delay, s_rel in maj:
        meme = (s_id and s_id == stop_id) or (not s_id and s_seq == seq)
        if meme:
            if s_rel == 1:  # SKIPPED
                return prevue, 2
            if s_time:
                return s_time, 0
            if s_delay is not None:
                return prevue + s_delay, 0
        if s_seq != -1 and s_seq < seq and s_delay is not None:
            retard = s_delay  # le retard se propage aux arrêts suivants
    if retard is not None:
        return prevue + retard, statut_arret
    return None, 0


def traiter(code, nom, slug_s, slug_rt, filtrer, maintenant, lignes, index_lignes, zones, departs, alertes_sortie):
    info = {"nom": nom}
    statut["reseaux"][code] = info
    url_s = STATIQUE_DIRECT.get(code) or choisir_statique(slug_s)
    urls_rt = RT_DIRECT.get(code) or choisir_rt(slug_rt)
    info["statique"], info["temps_reel"] = (url_s or "").split("?")[0], [u.split("?")[0] for u in urls_rt]
    if not url_s:
        raise RuntimeError("horaires théoriques introuvables")
    z = zip_statique(code, url_s)

    arrets, parents = {}, {}
    for r in table(z, "stops.txt"):
        lt = r.get("location_type") or "0"
        if lt == "1":
            parents[r["stop_id"]] = r["stop_name"]
            continue
        if lt not in ("0", ""):
            continue
        pos = (float(r["stop_lat"]), float(r["stop_lon"]))
        if filtrer and km(CENTRE, pos) > RAYON_KM:
            continue
        arrets[r["stop_id"]] = (r.get("parent_station") or "", r["stop_name"], pos, r.get("platform_code") or "")

    routes = {}
    for r in table(z, "routes.txt"):
        cle = code + ":" + r["route_id"]
        if cle not in index_lignes:
            index_lignes[cle] = len(lignes)
            lignes.append([code, r.get("route_short_name") or r.get("route_long_name") or "?",
                           r.get("route_long_name") or "", mode(r.get("route_type")),
                           (r.get("route_color") or "").upper(), (r.get("route_text_color") or "").upper()])
        routes[r["route_id"]] = index_lignes[cle]

    jour = datetime.fromtimestamp(maintenant, TZ).date()
    jours = [jour - timedelta(days=1), jour, jour + timedelta(days=1)]
    actifs = services_actifs(z, jours)
    trajets = {}
    for r in table(z, "trips.txt"):
        js = [j for j in jours if r["service_id"] in actifs[j]]
        if js:
            trajets[r["trip_id"]] = (routes.get(r["route_id"], 0), r.get("trip_headsign") or "", js)

    debut, fin = maintenant + FENETRE[0], maintenant + FENETRE[1]
    candidats, derniere = [], {}
    for r in table(z, "stop_times.txt"):
        t = trajets.get(r["trip_id"])
        if not t:
            continue
        seq = int(r["stop_sequence"])
        if seq > derniere.get(r["trip_id"], -1):
            derniere[r["trip_id"]] = seq
        a = arrets.get(r["stop_id"])
        if not a or r.get("pickup_type") == "1":
            continue
        h = r.get("departure_time") or r.get("arrival_time")
        if not h:
            continue
        s = secondes(h)
        for j in t[2]:
            e = base_jour(j) + s
            if debut - 3600 <= e <= fin:
                candidats.append((r["trip_id"], seq, r["stop_id"], e))

    rt, alertes = charger_rt(urls_rt) if urls_rt else ({}, [])
    n_rt = 0
    for trip, seq, stop_id, prevue in candidats:
        if seq >= derniere.get(trip, 0):
            continue  # terminus : arrivée seule
        reel, etat = (None, 0)
        if trip in rt:
            reel, etat = heure_rt(rt[trip], stop_id, seq, prevue)
        quand = reel or prevue
        if not (debut <= quand <= fin):
            continue
        parent, nom_arret, pos, quai = arrets[stop_id]
        cle_zone = code + ":" + (parent or nom_arret)
        zone = zones.setdefault(cle_zone, {"n": parents.get(parent, nom_arret), "p": [], "m": set(), "l": set()})
        zone["p"].append(pos)
        route, direction, _ = trajets[trip]
        zone["m"].add(lignes[route][3])
        zone.setdefault("l", set()).add(route)
        if reel:
            n_rt += 1
        departs.setdefault(cle_zone, []).append([prevue, reel or 0, etat, route, direction, quai])

    # zones sans départ dans la fenêtre : on les garde dans l'index
    for stop_id, (parent, nom_arret, pos, _) in arrets.items():
        cle_zone = code + ":" + (parent or nom_arret)
        zones.setdefault(cle_zone, {"n": parents.get(parent, nom_arret), "p": [pos], "m": set()})

    nos_trajets = {c[0] for c in candidats}
    nos_index = {trajets[t][0] for t in nos_trajets}
    nos_routes = {rid for rid, i in routes.items() if i in nos_index}
    for a in alertes:
        if filtrer and not (set(a["trajets"]) & nos_trajets or set(a["routes"]) & nos_routes or set(a["arrets"]) & set(arrets)):
            continue
        fin_a = max([p[1] for p in a["periodes"]] or [0])
        if fin_a and fin_a < maintenant:
            continue
        a["lignes"] = sorted({routes[r] for r in a["routes"] if r in routes} |
                             {trajets[t][0] for t in a["trajets"] if t in trajets})
        a["reseau"] = code
        for k in ("routes", "trajets", "arrets"):
            del a[k]
        alertes_sortie.append(a)

    supp = {}
    for trip, (rel, _) in rt.items():
        if rel == 3 and trip in trajets:
            nom_l = lignes[trajets[trip][0]][1]
            supp[nom_l] = supp.get(nom_l, 0) + 1
    info["trajets_supprimes_par_ligne"] = dict(sorted(supp.items(), key=lambda x: -x[1])[:15])
    info.update({"arrets": len(arrets), "trajets_du_jour": len(trajets), "departs": len(candidats),
                 "trajets_temps_reel": len(rt), "departs_temps_reel": n_rt})


def ecrire(chemin, obj):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


def main():
    maintenant = int(time.time())
    statut["genere"] = maintenant
    lignes, index_lignes, zones, departs, alertes = [], {}, {}, {}, []
    for code, nom, slug_s, slug_rt, filtrer in RESEAUX:
        try:
            traiter(code, nom, slug_s, slug_rt, filtrer, maintenant, lignes, index_lignes, zones, departs, alertes)
        except Exception as e:
            statut["erreurs"].append(f"{nom} : {type(e).__name__} : {e}")

    index = []
    for cle, z in zones.items():
        lat = sum(p[0] for p in z["p"]) / len(z["p"])
        lon = sum(p[1] for p in z["p"]) / len(z["p"])
        fichier = hashlib.sha1(cle.encode()).hexdigest()[:10]
        index.append([fichier, cle[0], z["n"], round(lat, 5), round(lon, 5), sorted(z["m"]), sorted(z.get("l", ()))])
        d = sorted(departs.get(cle, []), key=lambda x: x[1] or x[0])
        if d:
            ecrire(os.path.join(SORTIE, "a", fichier + ".json"), {"g": maintenant, "d": d})
    # Contrôle : les services lus directement par la page acceptent-ils l'origine du site ?
    statut["cors"] = {}
    for nom_s, url in [("transitous", "https://api.transitous.org/api/v1/geocode?text=Capitole%20Toulouse"),
                       ("adresse", "https://api-adresse.data.gouv.fr/search/?q=Capitole%20Toulouse&limit=1"),
                       ("open-meteo", "https://api.open-meteo.com/v1/forecast?latitude=43.6&longitude=1.44&current=temperature_2m"),
                       ("site-polis", "https://mauktenieb.github.io/polis/polis.js"),
                       ("google-agenda", "https://calendar.google.com/calendar/ical/fr.french%23holiday%40group.v.calendar.google.com/public/basic.ics"),
                       ("tisseo-rt-direct", "https://api.tisseo.fr/opendata/gtfsrt/GtfsRt.pb")]:
        try:
            req = urllib.request.Request(url, headers={**UA, "Origin": "https://mauktenieb.github.io"})
            with urllib.request.urlopen(req, timeout=20) as r:
                statut["cors"][nom_s] = [r.status, r.headers.get("Access-Control-Allow-Origin"), r.headers.get("Last-Modified")]
        except Exception as e:
            statut["cors"][nom_s] = [0, str(e)[:120]]
    index.sort(key=lambda x: x[2])
    ecrire(os.path.join(SORTIE, "index.json"), {"g": maintenant, "lignes": lignes, "zones": index})
    ecrire(os.path.join(SORTIE, "alertes.json"), {"g": maintenant, "a": alertes})
    statut["zones"] = len(index)
    statut["fichiers_departs"] = sum(1 for k in departs if departs[k])
    ecrire(os.path.join(SORTIE, "statut.json"), statut)
    print(json.dumps(statut, ensure_ascii=False, indent=1))
    if len(statut["erreurs"]) >= len(RESEAUX):
        sys.exit(1)


if __name__ == "__main__":
    main()
