# oGraf Rundschau Talk

Sendungsgrafiken für den Rundschau Talk als oGraf-Komponenten nach
[EBU OGraf v1](https://ograf.ebu.io/v1/specification/docs/Specification.html).
Ausgespielt werden sie über CasparCG: dessen HTML-Producer spielt die Renderer-Seite,
die DeckLink gibt Key und Fill an den Kayenne.

```
Laptop (Browser, Stream Deck) ──Netz──► oGraf-Rechner :8796  Grafik-Server
                                              │
                        CasparCG Kanal 1 ◄────┘ /renderer  ──► SDI Fill + Key ──► Kayenne
```

Gesteuert wird alles über den Grafik-Server: die Web-App unter `/` und das Stream Deck unter `/sd/…`
rufen dieselben Befehle auf. An CasparCG geht nur ein einziger Befehl, und den schickt der Server selbst.

**Nicht dabei:** der Programmhinweis. Der kommt aus der SAW, nicht aus der Regie.

## Starten

```bash
./"Rundschau Talk starten.sh"      # Linux (Produktion, mit CasparCG)
```
Auf dem Mac `Rundschau Talk starten.command` doppelklicken – dort läuft alles ausser CasparCG,
zum Bauen und Prüfen im Browser.

| Seite | Adresse |
|---|---|
| Controller (Web-App) | <http://localhost:8796/> |
| Vorschau einer Grafik allein | <http://localhost:8796/vorschau> (`?grafik=moderation`, `?grafik=abspann`, `?grafik=angebot`) |
| Renderer-Seite | <http://localhost:8796/renderer> |
| oGraf-Server-API | <http://localhost:8796/ograf/v1/> |

Port 8796, weil 3000 durch die oGraf-Ausgabe belegt ist und 8795 zum Wahlen-Projekt gehört.
Für Stream Deck von einem anderen Rechner startet das Skript den Server mit `--host 0.0.0.0`.

## Die Grafiken

Bauchbinde, Moderation und Abspann sitzen unten links an derselben Stelle, das Logo steht in allen
dreien an genau derselben Stelle. Dazu kommt unten rechts das Angebot. Alle vier teilen sich
denselben Layer – es ist immer nur eine davon auf Sendung.

| Grafik | Felder | Aufbau |
|---|---|---|
| `bauchbinde` | `zeile1`, `zeile2` | Name weiss auf Blau, darunter die Funktion grau auf Weiss |
| `moderation` | `moderation1`, `moderation2` | ein blauer Balken mit beiden Namen, fester Abstand dazwischen |
| `abspann` | `redaktion`, `regie`, `herstellung`, `jahr`, `url`, `datum` | weisser Balken mit Lauftext, danach die stehende Schlusskarte |
| `angebot` | keine | «Ein Angebot der» hell im Bild, dahinter das rote SRG-SSR-Signet, unten rechts. Aus dem ecoTalk übernommen |

`bauchbinde` und `moderation`: `playAction` ein, nochmals `playAction` oder `stopAction` aus,
`updateAction` tauscht den Text auch auf Sendung.

Der `abspann` läuft nach dem Start von selbst durch: Redaktion, Regie und Herstellung laufen einmal
von rechts nach links durch den Balken, dann schiebt sich die Schlusskarte von links herein und
**bleibt stehen**. Ausgeblendet wird er erst auf Knopfdruck (AUS). `playAction` antwortet schon,
sobald der Balken steht – der Lauftext hält die Antwort nicht auf.

### Liste und Daten

`Daten/gaeste.json`. Der Server liest die Datei alle zwei Sekunden neu ein, Änderungen greifen also
auch während der Sendung. `typ` entscheidet, welche Grafik geladen wird; `zeile1`/`zeile2` sind das,
was im Controller und auf dem Stream Deck steht.

```json
{ "gaeste": [
  { "typ": "moderation", "zeile1": "Franziska Ramser", "zeile2": "Gion-Duri Vincenz" },
  { "typ": "gast",       "zeile1": "Mattea Meyer", "zeile2": "Co-Parteipräsidentin SP", "kategorie": "Gast" },
  { "typ": "abspann",    "zeile1": "Abspann", "zeile2": "Rahel Sahli · Christine Rauschmeier",
    "daten": { "redaktion": "Rahel Sahli", "regie": "Christine Rauschmeier",
               "herstellung": "Studio Bundeshaus", "jahr": "2026", "datum": "" } } ] }
```

**Gäste im Controller bearbeiten:** Im Feld „Gast eingeben“ legt „In Liste speichern“ einen neuen Gast
vor dem Abspann an. In der Liste haben Gäste ✎ (in die Eingabe laden), ▲ ▼ und ✕. Der Server schreibt
die Änderungen direkt in die JSON. Moderation und Abspann sind dort nicht änderbar, die stehen fest in der Datei.

Beim Abspann stehen die Felder der Grafik unter `daten`. Ist `datum` leer, setzt der Server das
heutige Datum ein. `kategorie` wird im Controller zum Filter, für Spontanes gibt es das Freitextfeld.

## Bedienung

Die Tastenfläche in der Web-App entspricht 1:1 dem Stream Deck XL (8×4): Reihen 1–3 sind 24 Einträge
der Liste, Reihe 4 die Befehle. Beides ruft dieselben Befehle auf.

| | Web-App | Stream Deck |
|---|---|---|
| Einblenden | `Enter` oder EIN | `/sd/ein` |
| Ausblenden | `Esc` oder AUS | `/sd/aus` |
| Auswahl | `↑` `↓` oder anklicken | `/sd/vorherige`, `/sd/naechste`, `/sd/slot/1…24` |
| Ein und nächste wählen | `Leertaste` | `/sd/ein-weiter` |
| Auto-Aus (0/5/8/12 s) | AUTO-AUS | `/sd/auto/zyklus` |

Ist etwas auf Sendung und wird ein anderer Eintrag **desselben Typs** gewählt, tauscht die Grafik den
Text direkt auf Sendung (`updateAction`). Bei einem Typwechsel blendet der Server erst sauber aus.
Alle Befehle stehen in `Komponenten/_server/companion/LIESMICH.md`.

### Wenn etwas hängt

Stürzt CasparCG ab oder wird die Renderer-Seite neu geladen, merkt sich der Grafik-Server, was geladen
und sichtbar war, und stellt es beim nächsten Verbinden von selbst wieder her. Von Hand geht das im
Controller über **CasparCG neu laden**. Ist gar kein Renderer verbunden, scheitert EIN mit einer klaren
Meldung, AUS und LEEREN gelingen trotzdem – es ist ja nichts zu sehen.

## Inhalt

```
Komponenten/
  bauchbinde/ moderation/ abspann/   je ein eigenständiges oGraf-Paket
    *.ograf.json                     Manifest
    graphic.mjs                      Web Component, Default-Export
    gemeinsam.mjs  fonts/            Kopien aus _gemeinsam
  _gemeinsam/
    js/gemeinsam.mjs                 Logo, Farben, Schriftladen, oGraf-Lebenszyklus
    fonts/                           SRG SSR Type
    verteilen.py                     kopiert beides in jede Grafik
  _server/
    grafik_server.py                 oGraf-Server-API, Renderer, Controller, CasparCG-Wächter
    renderer.html  controller.html  vorschau.html
    casparcg/  companion/            Anleitungen
Daten/gaeste.json
referenz/                            Bildschirmaufnahmen aus der Sendung (nicht im Repo)
```

Jede oGraf-Grafik muss ein vollständiges Paket sein, deshalb liegen Schriften und das gemeinsame
Modul als Kopie in jeder Grafik. Nach Änderungen in `_gemeinsam`:
`python3 Komponenten/_gemeinsam/verteilen.py` (das Startskript macht das bei jedem Start).

## Aus den Referenzen gemessen

Alle drei Aufnahmen wurden Bild für Bild ausgewertet. Gemeinsam für alle Grafiken:

| Element | Wert (1920×1080) |
|---|---|
| Logo | Mitte (192, 928.5), aussen Ø 128, Strich 17 |
| linke Kante der Flächen | 274, Textpolster 22 |
| Ring zeichnet sich ab 12 Uhr gegen den Uhrzeigersinn | 320 ms, gleichmässig |
| R blendet ein | 160 ms, ab 160 ms |
| Pause bis die Fläche aufwischt | 40 ms |
| Ausblenden, alles zusammen | 240 ms, ease-out |

| Grafik | Geometrie | Wisch |
|---|---|---|
| Bauchbinde | Namensbox 71 hoch (Versalhöhe 41, `#0070c8`), Funktionsbox 53 (Versalhöhe 27, `#fbfbfb`, Text `#808080`), Unterkante 992 | 2.0 px/ms, Dauer je nach Textbreite |
| Moderation | ein Balken 898–969, Versalhöhe 41, Abstand zwischen den Namen 170 | 2.0 px/ms |
| Abspann | Balken 876–978, bis zum rechten Bildrand; zwei Zeilen Versalhöhe 27, Grundlinien 920 und 964; Spaltenabstand 56 | Balken 300 ms fest; Lauftext 0.805 px/ms, Schlusskarte 0.925 px/ms |

Der Wisch der Bauchbinden läuft mit konstanter Geschwindigkeit, nicht in fester Zeit – beide Boxen
haben in jedem Einzelbild dieselbe rechte Kante, obwohl sie unterschiedlich breit sind. Gemessen
wurden 1.97 px/ms (Gäste) und 2.08 px/ms (Moderation), eingesetzt ist der Mittelwert. Die Dauer von
`playAction` hängt damit von der Textmenge ab, im Manifest steht deshalb überall `duration: -1`.

### Offen

- Das R im Kreis ist aus dem Video nachgezeichnet. Liegt das offizielle Logo als Vektor vor, kann in
  `_gemeinsam/js/gemeinsam.mjs` der Pfad `R_PFAD` eins zu eins ersetzt werden. Dasselbe gilt für das
  SRF-Signet im Abspann (zurzeit rotes Rechteck mit Schrift).
- `thumbnails` fehlt in den Manifesten, solange es keine Standbilder gibt.
- Das Ausblenden des Abspanns war in der Referenz nicht zu sehen (der SRF-Abbinder legt sich darüber);
  eingesetzt sind die 240 ms der Bauchbinden.
- Für Companion liegt eine Anleitung bereit, aber noch keine fertige `.companionconfig`.

## 📄 Nutzung & Lizenz / Usage & License

**Deutsch:**

Alle Rechte vorbehalten (All Rights Reserved).

Du bist herzlich eingeladen, Dir den Code anzusehen, Dich inspirieren zu lassen oder mir Feedback zu geben! Falls Du das Projekt oder Teile davon für eigene Zwecke nutzen, kopieren oder weiterentwickeln möchtest, schreib mir bitte vorher kurz – ich gebe den Code nach Absprache gerne frei.

**English:**

All Rights Reserved.

You are very welcome to look through the code, draw inspiration from it, or share your thoughts! However, if you would like to use, copy, or build upon this project (or parts of it) for your own purposes, please reach out and ask me first – I am happy to share it upon request.

## 🤝 Feedback & Beiträge / Feedback & Contributions

**Deutsch:**

Ich freue mich sehr über konstruktive Kritik, Verbesserungsvorschläge oder Hinweise auf Fehler:

- **Bugs & Ideen:** Erstelle gerne einfach ein [Issue](https://github.com/ThommiTechnik2/oGraf-RundschauTalk/issues) direkt hier auf GitHub.
- **Nutzungsanfragen:** Erstelle bitte ebenfalls ein [Issue](https://github.com/ThommiTechnik2/oGraf-RundschauTalk/issues).

**English:**

I greatly appreciate constructive criticism, suggestions for improvement, or bug reports:

- **Bugs & Ideas:** Feel free to open an [Issue](https://github.com/ThommiTechnik2/oGraf-RundschauTalk/issues) directly here on GitHub.
- **Usage Requests:** Please open an [Issue](https://github.com/ThommiTechnik2/oGraf-RundschauTalk/issues) as well.
