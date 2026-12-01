"""Polis : bons plans aller-retour depuis Toulouse, classés par prix.

Sources publiques sans clé :
- Ryanair, recherche de tarifs aller-retour (farfnd v4), toutes destinations depuis TLS ;
- FlixBus / FlixTrain, recherche de trajets (search/service/v4), vers une liste de capitales.
Bibliothèque standard seulement. Sortie : $POLIS_SORTIE/bons-plans.json
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

SORTIE = os.environ.get("POLIS_SORTIE", "sortie")
UA = {"User-Agent": "Mozilla/5.0 (Polis; github.com/MaukTenieb)", "Accept": "application/json"}
EUROPE = set("AD AL AM AT AZ BA BE BG BY CH CY CZ DE DK EE ES FI GB GE GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK".split())
journal, offres = [], []


def get(url, essais=2):
    for n in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            corps = ""
            try:
                corps = e.read().decode("utf-8", "replace")[:300]  # type: ignore[attr-defined]
            except Exception:  # noqa: BLE001
                pass
            err = f"{type(e).__name__}: {e} {corps}".strip()
            time.sleep(2 + 3 * n)
    journal.append(f"échec {url.split('?')[0]} : {err}")
    return None


def zone(pays):
    return "fr" if pays == "FR" else "eu" if pays in EUROPE else "monde"


def ryanair():
    auj = dt.date.today()
    fenetres, d = [], None
    for k in range(6):  # six fenêtres de deux semaines : l'API rend les huit destinations les moins chères de chaque fenêtre
        o1, o2 = auj + dt.timedelta(days=2 + 14 * k), auj + dt.timedelta(days=15 + 14 * k)
        q = {"departureAirportIataCode": "TLS", "market": "fr-fr", "adultPaxCount": 1,
             "outboundDepartureDateFrom": o1.isoformat(), "outboundDepartureDateTo": o2.isoformat(),
             "inboundDepartureDateFrom": (o1 + dt.timedelta(days=2)).isoformat(), "inboundDepartureDateTo": (o2 + dt.timedelta(days=7)).isoformat(),
             "outboundDepartureTimeFrom": "00:00", "outboundDepartureTimeTo": "23:59", "inboundDepartureTimeFrom": "00:00", "inboundDepartureTimeTo": "23:59",
             "durationFrom": 2, "durationTo": 7}
        r = get("https://services-api.ryanair.com/farfnd/v4/roundTripFares?" + urllib.parse.urlencode(q), essais=1)
        if isinstance(r, dict) and isinstance(r.get("fares"), list):
            fenetres += r["fares"]
        time.sleep(0.5)
    journal.append(f"ryanair : {len(fenetres)} tarifs sur six fenêtres")
    d = {"fares": fenetres} if fenetres else None
    if not d:
        return
    fares = d.get("fares") if isinstance(d, dict) else None
    if not isinstance(fares, list):
        journal.append("ryanair, forme inattendue : " + json.dumps(d)[:400])
        return
    for f in fares:
        try:
            o, i = f["outbound"], f["inbound"]
            a = o["arrivalAirport"]
            total = (f.get("summary") or {}).get("price", {}).get("value") or o["price"]["value"] + i["price"]["value"]
            pays = (a.get("countryCode") or (a.get("city") or {}).get("countryCode") or (a.get("country") or {}).get("code") or "").upper()
            ville = (a.get("city") or {}).get("name") or a.get("name")
            da, dr = o["departureDate"][:10], i["departureDate"][:10]
            offres.append({
                "m": "avion", "v": ville, "p": pays, "z": zone(pays), "code": a.get("iataCode"),
                "aller": {"d": o["departureDate"], "prix": o["price"]["value"]},
                "retour": {"d": i["departureDate"], "prix": i["price"]["value"]},
                "total": round(float(total), 2),
                "lien": "https://www.ryanair.com/fr/fr/trip/flights/select?" + urllib.parse.urlencode({
                    "adults": 1, "teens": 0, "children": 0, "infants": 0, "dateOut": da, "dateIn": dr, "isReturn": "true",
                    "originIata": "TLS", "destinationIata": a.get("iataCode")}),
                "src": "Ryanair",
            })
        except (KeyError, TypeError, ValueError) as e:
            journal.append(f"ryanair, tarif illisible ({e}) : " + json.dumps(f)[:200])


# Capitales (régionales en France, nationales en Europe) desservies par car ou FlixTrain
VILLES = [("Paris", "FR"), ("Bordeaux", "FR"), ("Marseille", "FR"), ("Lyon", "FR"), ("Montpellier", "FR"), ("Nantes", "FR"),
          ("Lille", "FR"), ("Strasbourg", "FR"), ("Rennes", "FR"), ("Dijon", "FR"), ("Orléans", "FR"), ("Rouen", "FR"),
          ("Madrid", "ES"), ("Lisbonne", "PT"), ("Andorre-la-Vieille", "AD"), ("Bruxelles", "BE"), ("Amsterdam", "NL"),
          ("Rome", "IT"), ("Luxembourg", "LU"), ("Berne", "CH"), ("Londres", "GB")]
FX = "https://global.api.flixbus.com"


def flix_ville(nom, pays):
    q = urllib.parse.urlencode({"q": nom, "lang": "fr", "country": pays.lower(), "flixbus_cities_only": "false", "stations": "false", "popular_stations": "false"})
    d = get(f"{FX}/search/autocomplete/cities?{q}")
    if isinstance(d, dict):
        d = d.get("cities") or d.get("result") or []
    if not isinstance(d, list) or not d:
        journal.append(f"flixbus, ville introuvable : {nom}")
        return None
    return d[0].get("id") or d[0].get("uuid")


def flix_min(de, a, jour):
    q = urllib.parse.urlencode({"from_city_id": de, "to_city_id": a, "departure_date": jour.strftime("%d.%m.%Y"),
                                "products": json.dumps({"adult": 1}), "currency": "EUR", "locale": "fr", "search_by": "cities",
                                "include_after_midnight_rides": 1})
    d = get(f"{FX}/search/service/v4/search?{q}")
    if not isinstance(d, dict):
        return None
    meilleur = None
    for t in d.get("trips") or []:
        for r in (t.get("results") or {}).values():
            try:
                if r.get("status") not in (None, "available"):
                    continue
                prix = float((r.get("price") or {}).get("total"))
                modes = {(l.get("means_of_transport") or "bus").lower() for l in r.get("legs") or []}
                if meilleur is None or prix < meilleur["prix"]:
                    meilleur = {"d": (r.get("departure") or {}).get("date"), "prix": prix, "train": modes == {"train"}}
            except (TypeError, ValueError):
                continue
    return meilleur


def flixbus():
    tls = flix_ville("Toulouse", "FR")
    if not tls:
        return
    auj = dt.date.today()
    vendredis = [auj + dt.timedelta(days=(4 - auj.weekday()) % 7 + 7 * k) for k in range(1, 4)]
    for nom, pays in VILLES:
        dest = flix_ville(nom, pays)
        if not dest:
            continue
        for v in vendredis:
            al, re_ = flix_min(tls, dest, v), flix_min(dest, tls, v + dt.timedelta(days=2))
            time.sleep(0.4)
            if not al or not re_:
                continue
            offres.append({
                "m": "train" if al["train"] and re_["train"] else "car", "v": nom, "p": pays, "z": zone(pays),
                "aller": al, "retour": re_, "total": round(al["prix"] + re_["prix"], 2),
                "lien": "https://shop.flixbus.fr/search?" + urllib.parse.urlencode({"departureCity": tls, "arrivalCity": dest,
                        "rideDate": v.strftime("%d.%m.%Y"), "backRide": 1, "backRideDate": (v + dt.timedelta(days=2)).strftime("%d.%m.%Y"), "adult": 1}),
                "src": "FlixBus",
            })


# ---------- Flux RSS publics des chasseurs de bons plans : forfaits vol+hôtel, train+hôtel, séjours ----------
import re
import html as _html
import xml.etree.ElementTree as ET

FLUX = [("Voyages Pirates", "https://www.voyagespirates.fr/feed/"),
        ("Fly4free", "https://www.fly4free.com/feed/")]
PRIX = re.compile(r"(?:(\d{1,4}(?:[.,]\d{1,2})?)\s?(?:€|eur\b|euros?))|(?:€\s?(\d{1,4}(?:[.,]\d{1,2})?))", re.I)


def brut(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={**UA, "Accept": "application/rss+xml, application/xml"}), timeout=40) as r:
            return r.read(3_000_000)
    except Exception as e:  # noqa: BLE001
        journal.append(f"flux {url} : {type(e).__name__}: {e}")
        return None


def flux():
    for src, url in FLUX:
        b = brut(url)
        if not b:
            continue
        try:
            items = ET.fromstring(b).iter("item")
        except ET.ParseError as e:
            journal.append(f"flux {src} illisible : {e}")
            continue
        n = 0
        for it in items:
            titre = _html.unescape(it.findtext("title") or "").strip()
            desc = re.sub(r"<[^>]+>", " ", _html.unescape(it.findtext("description") or ""))
            texte = f"{titre} {desc}"
            m = PRIX.search(titre) or PRIX.search(desc)
            if not m:
                continue
            prix = float((m.group(1) or m.group(2)).replace(",", "."))
            if prix < 5:
                continue
            t = texte.lower()
            hotel = any(w in t for w in ("hôtel", "hotel", "séjour", "nuits", "nuit", "all inclusive", "tout inclus", "airbnb"))
            tl = titre.lower()
            mode = ("avion" if re.search(r"\bvols?\b|flight|avion|a/r", tl) else "train" if re.search(r"\btrain|tgv|ouigo|eurostar", t)
                    else "car" if re.search(r"flixbus|autocar|blablacar|\ben bus\b", t) else "avion" if re.search(r"\bvols?\b|flights?\b", t) else "sejour")
            depart_ici = bool(re.search(r"toulouse|blagnac|depuis la france|from france|au départ de (?:paris|toulouse|bordeaux|lyon|marseille|nantes|montpellier)|from (?:paris|toulouse|bordeaux|lyon|marseille|nice|nantes)", t))
            if src != "Voyages Pirates" and mode != "sejour" and not depart_ici:
                continue  # vols au départ d'autres pays : hors sujet
            offres.append({"m": mode, "v": titre[:90], "p": "", "z": "forfait", "hotel": hotel or mode == "sejour", "tls": "toulouse" in t or "blagnac" in t,
                           "aller": {"d": it.findtext("pubDate") or "", "prix": prix}, "retour": {"d": "", "prix": 0}, "total": prix,
                           "lien": (it.findtext("link") or "").strip(), "src": src})
            n += 1
        journal.append(f"flux {src} : {n} offres chiffrées")


# ---------- SNCF Open Data : tarifs TGV INOUI et OUIGO au départ de Toulouse (licence ODbL) ----------
SNCF = "https://ressources.data.sncf.com/api/explore/v2.1/catalog/datasets"


def sncf():
    ids = ["tarifs-tgv-inoui-ouigo"]
    cat = get(f"{SNCF}?" + urllib.parse.urlencode({"where": 'search(title,"tarif")', "limit": 30, "select": "dataset_id"}))
    for r in (cat or {}).get("results", []):
        if r.get("dataset_id") not in ids and "tgv" in r.get("dataset_id", ""):
            ids.append(r["dataset_id"])
    journal.append("sncf, jeux de tarifs : " + ", ".join(ids))
    for i in ids:
        res = []
        for off in range(0, 1000, 100):
            d = get(f"{SNCF}/{i}/records?" + urllib.parse.urlencode({"where": 'gare_origine like "TOULOUSE%"', "limit": 100, "offset": off}), essais=1)
            lot = (d or {}).get("results") or []
            res += lot
            if len(lot) < 100:
                break
        if not res:
            continue
        journal.append(f"sncf {i} : {len(res)} lignes depuis Toulouse, exemple {json.dumps(res[0], ensure_ascii=False)[:240]}")
        par = {}
        for r in res:
            o = str(r.get("gare_origine") or next((v for k, v in r.items() if "origine" in k and v), ""))
            de = str(r.get("gare_destination") or next((v for k, v in r.items() if "destination" in k and v), ""))
            nums = []
            for k, v in r.items():
                if ("prix" in k or "tarif" in k) and "max" not in k:
                    try:
                        if float(str(v).replace(",", ".")) > 0:
                            nums.append(float(str(v).replace(",", ".")))
                    except ValueError:
                        pass
            if "toulouse" not in o.lower() or not de or not nums:
                continue
            v = re.split(r"[ (-]", de.strip().title())[0]
            ouigo = "ouigo" in json.dumps(r).lower()
            p = min(nums)
            if v not in par or p < par[v][0]:
                par[v] = (p, ouigo)
        for v, (p, ouigo) in par.items():
            offres.append({"m": "train", "v": v, "p": "FR", "z": "fr", "aller": {"d": "", "prix": p}, "retour": {"d": "", "prix": p},
                           "total": round(2 * p, 2), "lien": "https://www.sncf-connect.com/", "src": "SNCF " + ("OUIGO" if ouigo else "TGV INOUI") + " (tarif d'appel)"})
        if par:
            break


# ---------- Travelpayouts (API officielle, jeton POLIS_TP) : vols toutes compagnies et hôtels ----------
TP = os.environ.get("POLIS_TP", "").strip()


def travelpayouts():
    if not TP:
        journal.append("travelpayouts : jeton POLIS_TP absent, source en veille")
        return
    h = {**UA, "X-Access-Token": TP}
    def tp(url):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=40) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            journal.append(f"travelpayouts {url.split('?')[0]} : {type(e).__name__}: {e}")
            return None
    villes = {}
    for x in get("https://api.travelpayouts.com/data/fr/cities.json") or []:
        if isinstance(x, dict) and x.get("code"):
            villes[x["code"]] = (x.get("name") or (x.get("name_translations") or {}).get("en") or x["code"], (x.get("country_code") or "").upper())
    journal.append(f"travelpayouts : {len(villes)} villes connues")
    auj = dt.date.today()
    for mois in (auj, (auj.replace(day=1) + dt.timedelta(days=32))):
        d = tp("https://api.travelpayouts.com/aviasales/v3/prices_for_dates?" + urllib.parse.urlencode({
            "origin": "TLS", "departure_at": mois.strftime("%Y-%m"), "return_at": "", "one_way": "false", "unique": "true",
            "sorting": "price", "currency": "eur", "limit": 1000, "market": "fr"}))
        for f in (d or {}).get("data") or []:
            try:
                dest = f.get("destination")
                nom, pays = villes.get(dest, (dest, ""))
                offres.append({"m": "avion", "v": nom, "code": dest, "p": pays, "z": "",
                               "aller": {"d": f.get("departure_at"), "prix": f["price"]}, "retour": {"d": f.get("return_at") or "", "prix": 0},
                               "total": float(f["price"]), "lien": "https://www.aviasales.com" + f.get("link", ""), "src": "Aviasales"})
            except (KeyError, TypeError, ValueError):
                continue
    journal.append(f"travelpayouts : {sum(o.get('src') == 'Aviasales' for o in offres)} vols")


def geo_tripadvisor(l):
    """Identifiants géographiques TripAdvisor des villes (propriété Wikidata P3134), une petite requête SPARQL par ville."""
    vus, cles = [], {}
    for o in l:
        if o["z"] == "forfait" or not (o["aller"].get("d") and o["retour"].get("d")):
            continue
        k = (o["v"], (o.get("p") or "").upper())
        if k not in vus:
            vus.append(k)
        if len(vus) >= 40:
            break
    for v, _p in vus:
        for lg in ("fr", "en"):
            q = ('SELECT ?ta ?pop WHERE { ?c rdfs:label "%s"@%s ; wdt:P3134 ?ta ; wdt:P17 ?pays . ?pays wdt:P297 "%s" . OPTIONAL { ?c wdt:P1082 ?pop } }'
                 % (v.replace('"', ""), lg, _p) if _p else
                 'SELECT ?ta ?pop WHERE { ?c rdfs:label "%s"@%s ; wdt:P3134 ?ta . OPTIONAL { ?c wdt:P1082 ?pop } }' % (v.replace('"', ""), lg))
            try:
                req = urllib.request.Request("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"}),
                                             headers={"User-Agent": "Polis/1.0 (https://mauktenieb.github.io/polis/; github.com/MaukTenieb)", "Accept": "application/sparql-results+json"})
                with urllib.request.urlopen(req, timeout=40) as r:
                    res = json.loads(r.read().decode("utf-8"))["results"]["bindings"]
            except Exception as e:  # noqa: BLE001
                journal.append(f"wikidata {v} : {type(e).__name__}: {e}")
                res = []
            time.sleep(0.3)
            best = None
            for b in res:
                m = re.search(r"(?:^|g)(\d+)", b["ta"]["value"])
                pop = float(b.get("pop", {}).get("value") or 0)
                if m and (best is None or pop > best[1]):
                    best = ("g" + m.group(1), pop)
            if res and not any("valeur P3134" in j for j in journal):
                journal.append(f"wikidata, valeur P3134 pour {v} : {[b['ta']['value'] for b in res][:3]}")
            if best:
                cles[(v, _p)] = best[0]
                break
    journal.append(f"wikidata : {len(cles)} villes sur {len(vus)} avec identifiant TripAdvisor" + (f", ex. {next(iter(cles.items()))}" if cles else ""))
    return cles


def hotels(l):
    """Prix d'hôtel réel aux dates du voyage : API publique gratuite Xotelo (données TripAdvisor, data.xotelo.com).
    Pour chaque destination datée parmi les 30 moins chères : ville -> location_key -> 30 hôtels « meilleur rapport »
    -> tarifs réels des 8 premiers aux dates aller/retour -> le moins cher, total du séjour."""
    X = "https://data.xotelo.com/api"
    cles, n = geo_tripadvisor(l), 0
    for o in l:
        if n >= 30:
            break
        a, r = (o["aller"].get("d") or "")[:10], (o["retour"].get("d") or "")[:10]
        if not a or not r or o["z"] == "forfait":
            continue
        try:
            nuits = (dt.date.fromisoformat(r) - dt.date.fromisoformat(a)).days
        except ValueError:
            continue
        if nuits < 1:
            continue
        n += 1
        v = o["v"]
        lk = cles.get((v, (o.get("p") or "").upper()))
        if not lk:
            continue
        d = get(f"{X}/list?" + urllib.parse.urlencode({"location_key": lk, "limit": 30, "sort": "best_value"}), essais=1)
        if not any("exemple de liste" in j for j in journal):
            journal.append("xotelo, exemple de liste : " + json.dumps(d, ensure_ascii=False)[:400])
        liste = (((d or {}).get("result") or {}).get("list") or [])
        liste.sort(key=lambda h: (h.get("price_ranges") or {}).get("minimum") or 1e9)
        best = None
        for h in liste[:8]:
            q = get(f"{X}/rates?" + urllib.parse.urlencode({"hotel_key": h["key"], "chk_in": a, "chk_out": r, "currency": "EUR", "adults": 1}), essais=1)
            if not any("exemple de tarifs" in j for j in journal):
                journal.append("xotelo, exemple de tarifs : " + json.dumps({"pr": h.get("price_ranges"), "q": q}, ensure_ascii=False)[:500])
            rates = [x.get("rate") for x in (((q or {}).get("result") or {}).get("rates") or []) if x.get("rate")]
            time.sleep(0.4)
            if rates:
                nuit = min(rates)
                if best is None or nuit < best["nuit"]:
                    best = {"n": h.get("name"), "nuit": nuit, "prix": round(nuit * nuits, 2), "nuits": nuits,
                            "note": (h.get("review_summary") or {}).get("rating"), "type": h.get("accommodation_type"), "url": h.get("url")}
        if best:
            o["hotel"] = best
            o["total_hotel"] = round(o["total"] + best["prix"], 2)
    journal.append(f"xotelo : {sum(isinstance(o.get('hotel'), dict) for o in l)} séjours chiffrés sur {n} destinations datées")


def main():
    for f in (ryanair, flixbus, sncf, travelpayouts, flux):
        try:
            f()
        except Exception as e:  # noqa: BLE001
            journal.append(f"{f.__name__} : {type(e).__name__}: {e}")
    # meilleure offre par destination et par mode, puis classement par prix
    garde = {}
    for o in offres:
        k = (o["m"], o["v"])
        if k not in garde or o["total"] < garde[k]["total"]:
            garde[k] = o
    for o in garde.values():
        if not o.get("z"):
            o["z"] = zone((o.get("p") or "").upper())
    l = sorted(garde.values(), key=lambda o: o["total"])
    hotels(l)
    os.makedirs(SORTIE, exist_ok=True)
    with open(os.path.join(SORTIE, "bons-plans.json"), "w", encoding="utf-8") as fh:
        json.dump({"maj": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "offres": l, "journal": journal[-60:]},
                  fh, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(l)} offres ({len(offres)} brutes) ; {len(journal)} remarques")
    for j in journal[:20]:
        print(" ·", j)
    return 0 if l else 1


if __name__ == "__main__":
    sys.exit(main())
