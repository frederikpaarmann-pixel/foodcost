# FoodCost Pro v1

Erste funktionsfähige Version der Gastro-Kalkulations-App.

## Kernfunktionen
- Artikelstamm mit Lieferant und Artikelnummer
- Grundpreise konsequent auf 1 kg, 1 Liter oder 1 Stück normiert
- Gebindelogik wie 30 x 160 g, 6 x 1 l oder 5 kg
- Ausbeute/Putzverlust
- Preishistorie statt Überschreiben alter Preise
- Preisänderungsübersicht
- Gerichte und Unterrezepte
- Unterrezepte in anderen Rezepten verwendbar
- Rezeptversionierung bei Änderungen
- Wareneinsatz je Ausgabeeinheit
- Ziel-Wareneinsatz und empfohlener Verkaufspreis
- Mengenhochrechnung
- Freigegebene Kalkulations-Snapshots
- Vergleich von freigegebenen und aktuellen Kosten
- CSV-Artikelimport
- JSON-Backup und Wiederherstellung
- Offline-fähige PWA
- lokale Datenspeicherung

## Beispieldaten
Die App startet mit einem Beispiel:
- Beilagensalat als Unterrezept
- Schnitzel mit Pommes & Salat als Gericht
- dazu passende Beispielartikel

Die Beispielpreise sind nur Demo-Daten und keine echten Lieferantenpreise.

## CSV-Format
Nutze am besten die in der App angebotene CSV-Vorlage.

Spalten:
name;supplier;supplierNo;baseUnit;packCount;packSize;packUnit;packPrice;priceDate

Beispiel:
Schweineschnitzel;Transgourmet;123456;kg;1;5;kg;44,50;2026-09-06
Ei;Transgourmet;654321;piece;30;1;piece;7,50;2026-09-06

## Installation auf dem iPhone
Wie bei WIDERSTANDEN:
1. Repository anlegen.
2. Alle Dateien direkt ins Hauptverzeichnis hochladen.
3. GitHub Pages auf main / (root) aktivieren.
4. Seite in Safari öffnen.
5. Teilen -> Zum Home-Bildschirm.

## Datenschutz
Eigene Preise, Rezepte und Kalkulationen werden in Version 1 nur lokal im Browser gespeichert.
Sie stehen nicht im GitHub-Quellcode.
