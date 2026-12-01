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
    base = {
        "departureAirportIataCode": "TLS", "market": "fr-fr", "adultPaxCount": 1,
        "outboundDepartureDateFrom": (auj + dt.timedelta(days=2)).isoformat(),
        "outboundDepartureDateTo": (auj + dt.timedelta(days=60)).isoformat(),
        "inboundDepartureDateFrom": (auj + dt.timedelta(days=4)).isoformat(),
        "inboundDepartureDateTo": (auj + dt.timedelta(days=67)).isoformat(),
        "outboundDepartureTimeFrom": "00:00", "outboundDepartureTimeTo": "23:59",
        "inboundDepartureTimeFrom": "00:00", "inboundDepartureTimeTo": "23:59",
    }
    d = None
    for q in ({**base, "durationFrom": 2, "durationTo": 7, "limit": 100}, {**base, "durationFrom": 2, "durationTo": 7}, base,
              {k: v for k, v in base.items() if "Time" not in k}):
        d = get("https://services-api.ryanair.com/farfnd/v4/roundTripFares?" + urllib.parse.urlencode(q), essais=1)
        if d:
            journal.append(f"ryanair : {len(d.get('fares') or [])} tarifs avec {sorted(q)}")
            if d.get("fares"):
                journal.append("ryanair, exemple d'aéroport : " + json.dumps(d["fares"][0]["outbound"]["arrivalAirport"], ensure_ascii=False)[:300])
            break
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


def main():
    for f in (ryanair, flixbus):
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
    l = sorted(garde.values(), key=lambda o: o["total"])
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
