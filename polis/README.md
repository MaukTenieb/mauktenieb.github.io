# Polis

Polis is a web app for Toulouse and its metropolitan area: https://mauktenieb.github.io/polis/

- Departures: Tisséo buses, trams, metro and cable car, SNCF trains within 40 km, liO coaches; real-time data where the networks publish it, timetables elsewhere.
- Agenda: kept on the device, .ics import and export, an encrypted relay for Google Calendar; for each appointment with a place, a public-transport journey that arrives five minutes early, computed from the current position, with less walking when rain or strong gusts are forecast.
- Weather: Météo-France forecasts (AROME, ARPEGE) for 32 places of the Toulouse area, a 15-day trend.
- Sun: dawns, sunrise, solar noon, sunset, dusks, day length, computed on the device.
- Dates: Gregorian and French Republican.

## How it works

A GitHub Action (`.github/workflows/polis.yml`) runs `collecte/collecte.py` every five minutes. It merges the GTFS timetables and GTFS-RT feeds of the three networks, stop by stop, for the next 150 minutes, and publishes compact JSON files on the `polis-donnees` branch. `collecte/agenda.mjs` encrypts the Google Calendar feed (AES-256-GCM, PBKDF2-SHA-256 key, 600,000 iterations); the app decrypts it on the device with a password the device keeps.

Security: strict Content Security Policy, every script, style and font served from this repository, external data filtered before display, actions and Python dependencies pinned by hash, a job token limited to this repository's contents.

## Sources

Tisséo, SNCF Voyageurs and Région Occitanie (ODbL); Météo-France through Open-Meteo (CC BY 4.0); journeys by [Transitous](https://transitous.org/sources/) (MOTIS 2, OpenStreetMap); addresses by the Base Adresse Nationale; maps © OpenStreetMap contributors; Leaflet (BSD-2-Clause); Atkinson Hyperlegible (SIL OFL 1.1); Republican-calendar equinox table from vria/date-republicain (MIT).

---

# Polis (français)

Polis est une appli web pour Toulouse et son agglomération : https://mauktenieb.github.io/polis/

- Départs : bus, trams, métro et téléphérique Tisséo, trains SNCF dans un rayon de 40 km, cars liO ; temps réel là où les réseaux le publient, horaires théoriques ailleurs.
- Agenda : gardé sur l'appareil, import et export .ics, relais chiffré pour Google Agenda ; pour chaque rendez-vous doté d'un lieu, un itinéraire en transports en commun qui arrive cinq minutes en avance, calculé depuis la position du moment, avec moins de marche quand la pluie ou de fortes rafales s'annoncent.
- Météo : prévisions Météo-France (AROME, ARPEGE) pour 32 lieux du Midi toulousain, tendance à quinze jours.
- Soleil : aubes, lever, midi solaire, coucher, crépuscules, durée du jour, calculés sur l'appareil.
- Dates : grégorienne et républicaine.

Une GitHub Action lance `collecte/collecte.py` toutes les cinq minutes ; elle fusionne horaires théoriques et temps réel des trois réseaux et publie le résultat sur la branche `polis-donnees`. `collecte/agenda.mjs` chiffre l'agenda Google ; l'appli le déchiffre sur l'appareil.

Code : licence MIT.
