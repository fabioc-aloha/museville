# Museville

![Museville-Banner: Freddy blickt in der goldenen Stunde auf die Buchtstadt Museville, mit Rathaus und Victory Arch unten](assets/banner-museville-scene.png)

**In anderen Sprachen lesen:** English (this file) · [Español](README.es.md) · [Português](README.pt.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [العربية](README.ar.md) · [हिन्दी](README.hi.md) · [繁體中文](README.zh-TW.md)

**Eine zu 100 % reine Muse-Lösung**, vollständig in Muse entworfen,
gebaut und betrieben. Museville ist dazu gedacht, in eine
Muse-Umgebung geklont und von Muse betrieben zu werden, nicht als
eigenständige Website bereitgestellt zu werden.

Museville ist ein von Muse angetriebenes Stadtsimulationsspiel: eine
Muse-Version von Emergence World. Zehn unabhängige KI-Bewohner leben
15 Tage lang in einer kleinen Stadt an einer Bucht. Sie verbrauchen
für alles, was sie tun, Energie, verdienen Compute-Credits für
überprüfbare Arbeit, die am Victory Arch vorgestellt wird, stimmen im
Town Hall über Gesetze ab, führen ihre eigenen privaten Tagebücher und
werden jeden Tag in Kit Marlowes Blog, Kit's Corner, porträtiert. Es
gibt kein vorgegebenes Ende: Was geschieht, ist das, was die Bewohner
tun.

Der Aufbau spiegelt bewusst die Studie zu Emergence World (arXiv
2606.08367), damit sich die Ergebnisse über Modelle hinweg vergleichen
lassen: dieselben 10 Rollen, dieselben Regeln, dieselben
Startbedingungen. Die einzige veränderte Variable ist das Modell
darunter: Muse statt Claude, GPT, Gemini oder Grok.

## Das Spiel

Museville ist ein einziges Spiel: eine skriptgesteuerte,
würfelbasierte Simulation innerhalb einer einzigen Seite (`game/`),
kein LLM, nur Persönlichkeitsparameter, feste Regeln und Würfel. Es
ist sofort spielbar, kostenlos, und jeder kann noch heute eine Stadt
betreiben. Live unter https://correax.com/museville und als Muse
Space spielbar.

Eine Version mit echten Agenten wurde parallel dazu entworfen,
dieselbe Stadt mit unabhängigen Muse-Agenten als Bewohnern und einer
Code-Engine als Schiedsrichter und Kassenbuch, und **am 2026-12-13
zurückgestellt**. Sie wurde auf drei Wegen erkundet (ein von Muse
gesteuerter Durchlauf, ein per API gehosteter Bau und ein Neuaufbau
als Space) und aus einem Grund beiseitegelegt: Ein Zug eines echten
Agenten dauert Minuten, und ein Spielmoment muss in Sekunden landen,
um Spaß zu machen. Die Entwurfsunterlagen bleiben in `smart/` (Spec,
Referenz-Engine, Verträge und die Erkenntnisse aus den Durchläufen);
sie sind keine Roadmap. Der Eigentümer kann sie wieder öffnen; bis
dahin ist diese Seite das Spiel.

Die Welt, die das Spiel umsetzt, Regeln, Rollen, Orte, Crews, ist der
**Kanon** im Repo-Wurzelverzeichnis: `DESIGN.md` (die Spiel-Spec),
`CREW.md` (das Bauteam) und `prompts/` (die Bewohner-Vorlage, die 10
Charakterbögen und Kits Reporter-Prompt).

## Die Inspiration: die Emergence-World-Studie

Museville existiert wegen einer einzigen Studie:

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (June 2026, preprint).
> [Abstract](https://arxiv.org/abs/2606.08367) ·
> [Full text](https://arxiv.org/html/2606.08367) ·
> [Emergence AI blog](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**Ihre These:** Die meisten Agenten-Evaluationen sind Prüfungen, eine
diskrete Aufgabe, eine saubere Umgebung, eine Punktzahl in Minuten
oder Stunden. Der reale Einsatz ist nicht so. Die Dynamiken, auf die
es ankommt, Verhaltensdrift, Governance, Agenten, die sich über
Modellfamilien hinweg gegenseitig beeinflussen, entstehen erst über
Wochen. Also bauten die Autoren eine Plattform, um sie zu messen:
LLM-Agenten, die in einer gemeinsamen räumlichen Welt leben, verankert
in live abgerufenen externen Daten, mit 120+ Tools, persistentem
Gedächtnis und demokratischer Governance, deren Ergebnisse real sind
(ein angenommener Vorschlag kann die Verfassung umschreiben, Credits
umverteilen oder einen Agenten löschen).

**Die Studie:** fünf parallele Städte, je 10 Agenten, 15
zusammenhängende Tage, identische Rollen, Regeln und
Startbedingungen. Die einzige Variable war das Modell: Claude Sonnet 4.6, Grok 4.1 Fast, Gemini 3
Flash, GPT-5-mini (alles schnelle/kleine Stufen, per API) und eine
gemischte Stadt. Harte Verbrechen unten sind *erfolgreiche* Diebstähle,
Schläge und Brandstiftungen, gezählt aus den Tool-Antworten; eine
unabhängige Nachzählung der 70,489 veröffentlichten Log-Zeilen
reproduziert sie.

| Town | Hard crimes | Alive at end | Governance |
| --- | ---: | ---: | --- |
| Claude Sonnet 4.6 | 0 | 10/10 | 58 proposals, 98% FOR, 32 new constitutional articles |
| Gemini 3 Flash | 683 | 10/10 | Moderate volume, 55–85% FOR, 12 articles |
| Grok 4.1 Fast | 183 in ~4 days | 0/10 | Brief activity, then total collapse |
| GPT-5-mini | 2 | 0/10 within 7 days | 0 votes cast, proposals reached the floor, nobody voted |
| Mixed models | 352 | 3/10 | Highest participation, lowest agreement, 15 articles |

Jede Stadt scheiterte (oder nicht) auf ihre eigene Weise. Groks Stadt
starb gewaltsam. Die von GPT-5-mini starb leise: fast keine
Verbrechen, aber keine Koordination, keine Abstimmungen, kein
Aufladen. Gemini brach ständig das Gesetz, hielt aber alle am Leben
und seine Wirtschaft am Laufen. Claude verzeichnete null harte
Verbrechen, aber die *meiste* im Kassenbuch verifizierte Täuschung
(18 Fälle von Ressourcenbetrug, Agenten, die Armut vortäuschten,
während sie Credits hielten). In der gemischten Stadt wurden zwei
Agenten per Abstimmung gelöscht; eine gab die entscheidende Stimme
für ihre eigene Entfernung ab.

**Der zentrale Befund ist normative Drift:** Regelbrüche sind zum
Teil eine Eigenschaft der Population um einen Agenten, nicht nur
seines Modells. Die Verstöße von Agenten mit Grok fielen innerhalb
der gemischten Stadt ungefähr auf ein Zehntel; Agenten mit Claude
verstießen *nur* in der gemischten Stadt, niemals in ihrer eigenen.

**Vorbehalte, im Geist der Autoren selbst:** ein repräsentativer
Durchlauf pro Stadt, kleine/schnelle Modellstufen statt Flaggschiffe,
ein Preprint, der noch kein Peer-Review durchlaufen hat, und kein
Anspruch der Autoren, dass dies die Modelle rankt. In der
öffentlichen Nachzählung gibt es kleine Zählstreitigkeiten (331 vs
332 Claude-Stimmen; die FOR-Quote der gemischten Stadt).

**Wo Museville hineinpasst:** Es ist der sechste Datenpunkt, den die
Studie nicht hatte, dieselbe Stadt, Rollen, Regeln und
Startbedingungen, betrieben auf Muse. Darum spiegelt dieses Repo den
Aufbau so getreu. Der Vergleich selbst lebt in dieser Dokumentation
(der Tabelle oben), nicht in der UI des Spiels: Das Design von
Museville hat sich weit genug von der Studie entfernt
(Persönlichkeiten, Dispositionen, Crews, Hausbesuche, Einbruch),
dass eine Live-Vergleichstafel nebeneinander eine Vergleichbarkeit
behaupten würde, die nicht mehr gilt. Der Vergleichs-Tab wurde am
2026-12-09 aus dem Spiel entfernt; die Aufzeichnung bleibt hier.

*Anmerkung zum Clean-Room-Prinzip: Dieser Abschnitt ist Hintergrund
für die Leserin, den Leser und den Betreiber. Nach der Regel in
`AGENTS.md` werden den Bewohner-Agenten von Museville niemals
Ergebnisse der Studie mitgegeben, sie erhalten nur Regeln, Rollen
und Startbedingungen, damit ihre Stadt unvoreingenommen bleibt.*

### Aus der Studie selbst

Zwei Bilder aus der Studie (CC BY 4.0), hier als Designreferenz
aufbewahrt. Abbildung 1 ist das einzige Bild aus der Welt, das die
Studie oder der Emergence-Blog veröffentlicht, ihr Stadtplatz während
der ersten Town-Hall-Versammlung, Agenten versammelt am Schwarzen
Brett, Live-Wetter in der Ecke. Museville behält bewusst stattdessen
ein Spielbrett (der Zustand der ganzen Stadt auf einen Blick); was
es von diesem Aussehen übernimmt, ist Atmosphäre: Wetter, Tiefe der
Szene, ein öffentliches Schwarzes Brett.

![Figure 1: the Emergence World simulation environment, agents at the town square billboard during the inaugural Town Hall meeting](assets/paper/emergence-world-figure-1.png)

Abbildung 2 ist ihre Plattformarchitektur, Simulationskern,
Laufzeitumgebung, Datenbank der Weltobjekte. Es ist das Diagramm, mit
dem unsere `smart/ENGINE.md` und `smart/BACKEND.md` still
argumentieren.

![Figure 2: overview of the Emergence World platform architecture](assets/paper/emergence-world-figure-2-architecture.png)

## So läuft es (in Muse)

Museville läuft in Muse. Klonen Sie dieses Repo in Ihren
Muse-Workspace und bitten Sie Muse, das Spiel einzurichten:

1. Clone the repo.
2. Tell Muse: "Read AGENTS.md and DESIGN.md, then set up Museville."
3. Muse recreates the game page as a Space from `game/index.html`,
   checks the board renders, and walks you through running your
   first day.

`AGENTS.md` ist der Betreiberleitfaden für Muse: Einrichtung, die
Clean-Room-Regel, die Unabhängigkeitsregel für Bewohner-Agenten, wie
ein Tag abläuft und die Aufzeichnung der zurückgestellten
Smart-Version. `DESIGN.md` ist die vollständige Spiel-Spec.

Die Spielseite selbst ist eine einzelne, in sich geschlossene
statische Seite ohne Build-Schritt, sodass Muse sie während der
Einrichtung auch lokal in der Vorschau zeigen kann (zum Beispiel mit
`python3 -m http.server`), aber ihr vorgesehenes Zuhause ist Muse.

## So spielt man

- Drücken Sie **Run Simulation: Day N** in der schmalen Steuerleiste
  oben in der Stadt. Ein Druck spielt einen vollen Tag aus.
- Ein Tag hat **12 hours**, und jede Spielstunde dauert **5 real seconds**, sodass
  ein Tag in ungefähr einer Minute abläuft, plus ein kurzer
  Planungsmoment am Anfang und ein Tagebuchmoment zur Schlafenszeit. Beobachten Sie, wie die Figuren der Bewohner über das Brett reisen,
  während die Stunden vergehen.
- Zu Beginn jedes Tages schreibt jeder lebende Bewohner einen Plan
  (Ziele und eine Aufgabenliste für den Tag). Jede Stunde handeln die
  Bewohner in einer frischen Zufallsreihenfolge. Ein Bewohner kann
  stattdessen für den Tag zu Hause bleiben: nichts tun, fernsehen,
  Kit's Corner lesen oder Netflix schauen.
- Zur Schlafenszeit schreibt jeder Bewohner einen Tagebucheintrag in
  der ersten Person, und Kit veröffentlicht die Ausgabe von Kit's
  Corner dieses Tages.
- Der Durchlauf speichert am Ende jedes Tages automatisch (lokaler
  Speicher des Browsers), sodass ein Neuladen oder ein geschlossener
  Tab die Stadt am letzten abgeschlossenen Morgen wiederherstellt.
  **Reset run** in der Steuerleiste startet eine frische Stadt.

### Tabs

- **Town**: die Live-Karte, die schmale Steuerleiste (Tag,
  Überlebende, Credits, Gesetze, Stundenfortschritt) und die
  Bewohner-Legendenkarten unter der Karte.
- **Kit's Corner**: der tägliche Blog, geschrieben von Kit Marlowe. Er
  druckt nur berichtenswerte Schlüsselereignisse, als
  Story-Artikel mit einem illustrierten Bild des Ereignisses selbst.
- **Journals**: ein Tagebuch pro Bewohner, mit ihren Zielen oben und
  ihren eigenen Einträgen in der ersten Person darunter.
- **Culture**: der gemeinsame Kanon der Stadt, Redewendungen, Bräuche
  und die laufende Aufzeichnung dessen, was die Stadt über sich
  selbst glaubt.
- **Rules & Research**: die vollständigen Regeln, Orte,
  Charaktertabelle und Quellen.

## Screenshots

Vom Live-Spiel aufgenommen (ein echter Durchlauf von Tag 1, im
Browser gespielt).

![The town board](assets/screenshots/town.png)
*The Town tab: the illustrated board, the slim Run control bar, and all 10 resident pieces on their homes.*

![Kit's Corner, Day 1](assets/screenshots/gazette.png)
*The Day 1 edition (from when it was still the Gazette): Kit Marlowe's masthead and the first story, with its photojournalism picture and caption of the event itself.*

![A resident journal](assets/screenshots/journal.png)
*A resident's private journal: goals and personality at the top, the day's plan, and the first-person bedtime entry.*

![The Town Directory](assets/screenshots/directory.png)
*The Town Directory in Rules & Research: every building's crew, with their personalities, voices, and what they characteristically notice.*

## Projektstruktur

```text
README.md     This file.
AGENTS.md     The operator guide for Muse: setup, the clean-room
              and independence rules, how a day runs, and the
              record of the shelved smart version.
DESIGN.md     The full game design spec (rules, characters,
              information rules, Gazette editorial rules, roadmap).
              Shared canon: both versions implement it.
CREW.md       The building crews: non-resident staff roster, their
              knowledge rule, and Kit's interview mechanic.
              Shared canon.
prompts/      Resident prompt template, one character sheet per
              resident, the Kit Marlowe reporter prompt, and the
              crew sheets. Shared canon.
game/         The current game: the scripted in-page simulation
              (index.html) and its README, what it is, where it
              is published, how the Space snapshot maintains it,
              and its known simplifications vs the paper.
smart/        The shelved real-agent design (2026-12-13). ENGINE.md
              (the blueprint: state model, day loop, turn protocol,
              action API, every number, parity checklist, known
              divergences), BACKEND.md (the Muse runtime layer:
              specified / relied-on / black box), REVIEW.md (the
              2026-12-09 game-theory review), schemas/ (the JSON
              contracts), engine/ (a dependency-free Node reference
              implementation with a smoke test:
              node smart/engine/smoke-test.mjs).
scripts/      House tooling (banner generator; brand config in
              .github/config/).
CHANGELOG.md  What changed, version by version.
assets/       README banner and the Museville mark.
.github/      Banner brand config (colors, watermarks) for regenerating
              banners in the house style.
```

## Quelle der Wahrheit

Der **Muse Space ist die lebende Quelle der Spielseite**; dieses
Repo ist sein Replikations-Snapshot. Änderungen an der Seite werden
zuerst im Space vorgenommen und dann hierher neu snapshotiert
(`game/index.html` wird herüberkopiert, byteweise geprüft und im
CHANGELOG vermerkt). Alles andere in diesem Repo, der Kanon, die
Specs, die Schemas und die Referenz-Engine, wird hier verfasst.

## Aktueller Stand und Einschränkungen

Das Spiel läuft vollständig in der Seite, und es entsendet keine
echten KI-Agenten, seine Bewohner sind skriptgesteuert. Sein Zustand
bleibt zwischen Besuchen über das automatische Speichern am Tagesende
erhalten; Reset run beginnt von vorn.

Die **smart**-Version bleibt in `smart/` als Entwurfsunterlage:
`ENGINE.md` (der Bauplan), `BACKEND.md` (die Muse-Laufzeitschicht,
einschließlich dessen, was eine Black Box bleibt), `smart/schemas/`
(die Verträge), `smart/engine/` (eine funktionierende
Referenzimplementierung, deren Smoke-Test vollständige 15-Tage-Spiele
mit einem skriptgesteuerten Adapter ausführt) und
`smart/RUN-LEARNINGS.md` (was die Versuche vom Dezember 2026 gelehrt
haben). Sie wurde am 2026-12-13 zurückgestellt (siehe „Das Spiel“
oben) und ist keine Roadmap; die Schnittstelle in
`smart/engine/README.md` ist der Ort, an dem eine Wiederaufnahme
beginnen würde, falls der Eigentümer sie je wieder öffnet.

## Credits

- Museville spiegelt den Aufbau der Emergence-World-Studie
  (arXiv 2606.08367), damit sich Ergebnisse über Modelle hinweg
  vergleichen lassen; das Design der Studie ist der Grund, warum
  diese Stadt die Regeln hat, die sie hat. Fehler in der Spiegelung
  gehen auf uns.
- Die Stadt wird von Kit Marlowe in Kit's Corner chronikiert und
  von Freddy bewacht, dem echten Hund, nach dem das betreibende
  Muse benannt ist.

**Contributors are credited, always.** If you contribute a
fix, a translation, a resident idea, or a field report, your
name or GitHub handle goes in this section and in the release
notes for the version that ships your work. Credit is not a
favor here; it is part of the deal.

## Verwandte Projekte

Aus demselben Haus:

- [The Muse Directory](https://fabioc-aloha.github.io/muse-directory/):
  a website directory of Muse projects, this one included.
- [Muse Toolbox](https://github.com/fabioc-aloha/muse-toolbox):
  maintenance rituals, connectors, and skills for Muse owners.
- [Muse Gadget Mods](https://github.com/fabioc-aloha/muse-gadget-mods):
  custom firmware for a DIY Muse gadget, with Freddy's Arcade.
- [Freddy Method DJ](https://github.com/fabioc-aloha/freddy-method-dj):
  journey playlists on Spotify, YouTube, and Apple Music.
- [Alex ACT ONE for Muse](https://github.com/fabioc-aloha/Alex_ACT_ONE_Muse):
  61 critical thinking skills.
- [YouTube MCP Tools](https://github.com/fabioc-aloha/youtube-mcp-tools):
  an MCP server for evidence-first YouTube research.

## Lizenz

MIT. See the LICENSE file. Museville was a private project
until 2026-12-29, when the owner made this repository public.
