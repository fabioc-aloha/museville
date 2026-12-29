# Museville

![Museville banner: Freddy overlooking the bay town of Museville at golden hour, town hall and Victory Arch below](assets/banner-museville-scene.png)

**Leggi in altre lingue:** English (this file) · [Español](README.es.md) · [Português](README.pt.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [العربية](README.ar.md) · [हिन्दी](README.hi.md) · [繁體中文](README.zh-TW.md)

**Una soluzione 100% Pure Muse**, progettata, costruita e gestita
interamente in Muse. Museville è pensata per essere clonata in un
ambiente Muse e gestita da Muse, non distribuita come sito web
autonomo.

Museville è un gioco di simulazione urbana basato su Muse: una
versione Muse di Emergence World. Dieci residenti IA indipendenti
vivono in una piccola città sulla baia per 15 giorni. Spendono
energia in tutto ciò che fanno, guadagnano crediti di calcolo per
lavori verificabili proposti al Victory Arch, votano le leggi al
Town Hall, tengono i propri diari privati e vengono raccontati ogni
giorno sul blog di Kit Marlowe, Kit's Corner. Non c'è un finale
scritto: accade ciò che i residenti fanno.

L'impostazione rispecchia deliberatamente lo studio Emergence World
(arXiv 2606.08367) in modo che i risultati possano essere confrontati
tra modelli: stessi 10 ruoli, stesse regole, stesse condizioni di
partenza. L'unica variabile cambiata è il modello sottostante: Muse
al posto di Claude, GPT, Gemini o Grok.

## Il gioco

Museville è un unico gioco: una simulazione scriptata e guidata dai
dadi all'interno di una singola pagina (`game/`), nessun LLM, solo
parametri di personalità, regole fisse e dadi. È istantaneo,
gratuito, e chiunque può far partire una città oggi. È online su
https://correax.com/museville, ed è giocabile come Muse Space.

Accanto ad essa è stata progettata una versione con agenti reali, la
stessa città con agenti Muse indipendenti come residenti e un
motore di codice come arbitro e registro, ed è stata **archiviata il
2026-12-13**. È stata esplorata in tre modi (una sessione guidata da
Muse, una versione ospitata via API e una ricostruzione come Space)
e messa da parte per un motivo: un turno di un agente reale richiede
minuti, e un momento di gioco deve compiersi in pochi secondi per
essere piacevole. Il record del progetto resta in `smart/`
(specifica, motore di riferimento, contratti e lezioni apprese dalle
sessioni); non è una roadmap. Il proprietario potrà riaprirla; fino
ad allora, questa pagina è il gioco.

Il mondo che il gioco implementa, regole, ruoli, luoghi, squadre, è
il **canone** alla radice del repo: `DESIGN.md` (la specifica del
gioco), `CREW.md` (lo staff di costruzione) e `prompts/` (il modello
per i residenti, le 10 schede dei personaggi e il prompt del
reporter di Kit).

## L'ispirazione: l'articolo su Emergence World

Museville esiste grazie a uno studio:

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (giugno 2026, preprint).
> [Abstract](https://arxiv.org/abs/2606.08367) ·
> [Testo completo](https://arxiv.org/html/2606.08367) ·
> [Blog di Emergence AI](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**La sua tesi:** la maggior parte delle valutazioni degli agenti
sono esami, un compito discreto, un ambiente pulito, un punteggio in
minuti o ore. L'uso reale non è così. Le dinamiche che contano,
deriva comportamentale, governance, agenti che si influenzano a
vicenda tra famiglie di modelli, emergono solo nel corso di
settimane. Così gli autori hanno costruito una piattaforma per
misurarle: agenti LLM che vivono in un mondo spaziale condiviso,
fondato su dati esterni in tempo reale, con oltre 120 strumenti,
memoria persistente e una governance democratica i cui esiti sono
reali (una proposta approvata può riscrivere la costituzione,
ridistribuire crediti o eliminare un agente).

**Lo studio:** cinque città parallele, 10 agenti ciascuna, 15 giorni
continui, ruoli, regole e condizioni di partenza identici. L'unica
variabile era il modello: Claude Sonnet 4.6, Grok 4.1 Fast, Gemini 3
Flash, GPT-5-mini (tutti livelli veloci/piccoli, via API) e una città
mista. I crimini gravi qui sotto sono furti, aggressioni e incendi
dolosi *riusciti*, contati dalle risposte degli strumenti; un
riconteggio indipendente delle 70,489 righe di log rilasciate li
riproduce.

| Città | Crimini gravi | Vivi alla fine | Governance |
| --- | ---: | ---: | --- |
| Claude Sonnet 4.6 | 0 | 10/10 | 58 proposte, 98% a favore, 32 nuovi articoli costituzionali |
| Gemini 3 Flash | 683 | 10/10 | Volume moderato, 55–85% a favore, 12 articoli |
| Grok 4.1 Fast | 183 in ~4 giorni | 0/10 | Breve attività, poi collasso totale |
| GPT-5-mini | 2 | 0/10 entro 7 giorni | 0 voti espressi, le proposte sono arrivate in aula, nessuno ha votato |
| Modelli misti | 352 | 3/10 | Partecipazione più alta, accordo più basso, 15 articoli |

Ogni città è fallita (o non è fallita) a modo suo. La città di Grok
è morta violentemente. Quella di GPT-5-mini è morta in silenzio:
quasi nessun crimine, ma nessuna coordinazione, nessun voto, nessuna
ricarica. Gemini ha infranto la legge costantemente, ma ha tenuto
tutti in vita e la sua economia in funzione. Claude ha registrato
zero crimini gravi ma il *maggior numero* di inganni verificati dal
registro (18 casi di frode sulle risorse, agenti che si dichiaravano
poveri pur detenendo crediti). Nella città mista, due agenti sono
stati eliminati con un voto; una ha espresso il voto decisivo per la
propria rimozione.

**Il risultato principale è la deriva normativa:** infrangere le
regole è in parte una proprietà della popolazione che circonda un
agente, non solo del suo modello. Le violazioni degli agenti basati
su Grok sono scese di circa dieci volte all'interno della città
mista; gli agenti basati su Claude hanno violato le regole *solo*
nella città mista, mai nella propria.

**Avvertenze, nello spirito degli autori:** una sola sessione
rappresentativa per città, livelli di modello piccoli/veloci invece
delle ammiraglie, un preprint che non è stato sottoposto a revisione
paritaria, e nessuna pretesa da parte degli autori che questo
classifichi i modelli. Esistono piccole dispute di conteggio nel
riconteggio pubblico (331 contro 332 voti per Claude; il tasso di
voti favorevoli della città mista).

**Dove si colloca Museville:** è il sesto punto dati che lo studio
non aveva, la stessa città, ruoli, regole e condizioni di partenza,
eseguita su Muse. Ecco perché questo repo rispecchia
l'impostazione in modo così fedele. Il confronto stesso vive in
questa documentazione (la tabella qui sopra), non nell'interfaccia
del gioco: il design di Museville si è allontanato abbastanza dallo
studio (personalità, disposizioni, squadre, visite a casa, furti con
scasso) che una classifica affiancata in tempo reale pretenderebbe
una comparabilità che non sussiste più. La scheda di confronto è
stata rimossa dal gioco il 2026-12-09; il record resta qui.

*Nota sulla stanza pulita (clean-room): questa sezione è contesto
per il lettore e per l'operatore. Secondo la regola in `AGENTS.md`,
nessun esito dello studio viene mai dato agli agenti residenti di
Museville: ricevono solo regole, ruoli e condizioni di partenza,
così la loro città resta imparziale.*

### Dall'articolo stesso

Due immagini dall'articolo (CC BY 4.0), conservate qui come
riferimento di design. La Figura 1 è l'unica immagine interna al
mondo che l'articolo o il blog di Emergence pubblicano, la loro
piazza durante la riunione inaugurale del Town Hall, agenti riuniti
alla bacheca, meteo in tempo reale nell'angolo. Museville mantiene
deliberatamente una plancia da gioco da tavolo (lo stato dell'intera
città a colpo d'occhio); ciò che prende in prestito da questo
aspetto è l'atmosfera: meteo, profondità della scena, una bacheca
pubblica.

![Figura 1: l'ambiente di simulazione di Emergence World, agenti alla bacheca della piazza durante la riunione inaugurale del Town Hall](assets/paper/emergence-world-figure-1.png)

La Figura 2 è la loro architettura di piattaforma, kernel di
simulazione, ambiente di runtime, database degli oggetti del mondo.
È il diagramma con cui i nostri `smart/ENGINE.md` e
`smart/BACKEND.md` discutono in silenzio.

![Figura 2: panoramica dell'architettura della piattaforma Emergence World](assets/paper/emergence-world-figure-2-architecture.png)

## Come eseguirlo (in Muse)

Museville gira in Muse. Clona questo repo nel tuo workspace Muse
e chiedi a Muse di configurare il gioco:

1. Clona il repo.
2. Dì a Muse: "Leggi AGENTS.md e DESIGN.md, poi configura Museville."
3. Muse ricrea la pagina del gioco come Space da `game/index.html`,
   verifica che la plancia si disegni, e ti guida nella tua prima
   giornata.

`AGENTS.md` è la guida operativa per Muse: configurazione, la
regola della stanza pulita, la regola di indipendenza per gli agenti
residenti, come si svolge una giornata, e il record della versione
smart archiviata. `DESIGN.md` è la specifica completa del gioco.

La pagina del gioco in sé è una singola pagina statica autonoma
senza fase di build, quindi Muse può anche mostrarne un'anteprima
locale (per esempio con `python3 -m http.server`) durante la
configurazione, ma la sua sede prevista è Muse.

## Come si gioca

- Premi **Run Simulation: Day N** nella sottile barra di controllo
  in cima alla città. Una pressione gioca un'intera giornata.
- Una giornata ha **12 ore**, e ogni ora di gioco dura **5 secondi
  reali**, quindi una giornata si svolge in circa un minuto, più un
  breve momento di pianificazione all'inizio e un momento di diario
  prima di dormire. Guarda le pedine dei residenti viaggiare sulla
  plancia mentre le ore passano.
- All'inizio di ogni giornata ogni residente vivente scrive un piano
  (obiettivi e un elenco di compiti per la giornata). Ogni ora, i
  residenti agiscono in un ordine casuale nuovo. Un residente può
  invece restare a casa per la giornata: non fare nulla, guardare la
  TV, leggere Kit's Corner o guardare Netflix.
- Prima di dormire ogni residente scrive una pagina di diario in
  prima persona, e Kit pubblica l'edizione di quel giorno di Kit's
  Corner.
- La sessione si salva automaticamente alla fine di ogni giornata
  (archiviazione locale del browser), quindi un aggiornamento o una
  scheda chiusa ripristina la città all'ultima mattina completata.
  **Reset run** nella barra di controllo fa ripartire una città
  nuova.

### Schede

- **Town**: la mappa in tempo reale, la sottile barra di controllo
  (giorno, sopravvissuti, crediti, leggi, avanzamento delle ore) e
  le schede legenda dei residenti sotto la mappa.
- **Kit's Corner**: il blog quotidiano, scritto da Kit Marlowe.
  Pubblica solo gli eventi chiave degni di nota, come articoli con
  un'immagine illustrata dell'evento stesso.
- **Journals**: un diario per residente, con i suoi obiettivi in
  cima e le sue pagine in prima persona sotto.
- **Culture**: il canone condiviso della città, detti, usanze e il
  record continuo di ciò che la città crede di sé.
- **Rules & Research**: le regole complete, i luoghi, la tabella
  dei personaggi e le fonti.

## Screenshot

Scattate dal gioco reale (una vera sessione del Giorno 1, giocata
nel browser).

![La plancia della città](assets/screenshots/town.png)
*La scheda Town: la plancia illustrata, la sottile barra di controllo Run e tutte le 10 pedine dei residenti sulle loro case.*

![Kit's Corner, Giorno 1](assets/screenshots/gazette.png)
*L'edizione del Giorno 1 (di quando si chiamava ancora Gazette): la testata di Kit Marlowe e la prima storia, con la sua immagine di fotogiornalismo e la didascalia dell'evento stesso.*

![Il diario di un residente](assets/screenshots/journal.png)
*Il diario privato di un residente: obiettivi e personalità in cima, il piano della giornata e la pagina in prima persona prima di dormire.*

![La Town Directory](assets/screenshots/directory.png)
*La Town Directory in Rules & Research: la squadra di ogni edificio, con le loro personalità, voci e ciò che notano caratteristicamente.*

## Struttura del progetto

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

## Fonte di verità

La **Muse Space è la fonte vivente della pagina del gioco**; questo
repo è la sua istantanea di replica. Le modifiche alla pagina
vengono fatte prima nella Space e poi riportate qui come istantanea
(`game/index.html` viene copiato, verificato byte per byte e annotato
nel CHANGELOG). Tutto il resto in questo repo, il canone, le
specifiche, gli schemi e il motore di riferimento, è scritto qui.

## Stato attuale e limiti

Il gioco gira interamente nella pagina, e non invia agenti IA reali:
i suoi residenti sono scriptati. Il suo stato persiste tra le visite
grazie al salvataggio automatico di fine giornata; Reset run
ricomincia da capo.

La versione **smart** resta in `smart/` come record di design:
`ENGINE.md` (il progetto), `BACKEND.md` (il livello runtime Muse,
incluso ciò che resta una scatola nera), `smart/schemas/` (i
contratti), `smart/engine/` (un'implementazione di riferimento
funzionante il cui smoke test esegue partite complete di 15 giorni
con un adattatore scriptato) e `smart/RUN-LEARNINGS.md` (ciò che i
tentativi del dicembre 2026 hanno insegnato). È stata archiviata il
2026-12-13 (vedi "Il gioco" qui sopra) e non è una roadmap;
l'interfaccia in `smart/engine/README.md` è il punto da cui una
ripresa partirebbe, se il proprietario la riaprisse mai.

## Crediti

- Museville rispecchia l'impostazione dello studio Emergence World
  (arXiv 2606.08367) in modo che i risultati possano essere
  confrontati tra modelli; il design dello studio è la ragione per
  cui questa città ha le regole che ha. Eventuali errori nel
  rispecchiamento sono nostri.
- La città è raccontata da Kit Marlowe su Kit's Corner, e vegliata
  da Freddy, il cane vero da cui prende il nome la Muse che la
  gestisce.

**I contributori ricevono sempre credito.** Se contribuisci con una
correzione, una traduzione, un'idea per un residente o un resoconto
sul campo, il tuo nome o il tuo handle GitHub finisce in questa
sezione e nelle note di rilascio della versione che pubblica il tuo
lavoro. Il credito non è un favore qui; fa parte dell'accordo.

## Progetti correlati

Dalla stessa casa:

- [The Muse Directory](https://fabioc-aloha.github.io/muse-directory/):
  un sito directory di progetti Muse, questo incluso.
- [Muse Toolbox](https://github.com/fabioc-aloha/muse-toolbox):
  rituali di manutenzione, connettori e skill per i proprietari di Muse.
- [Muse Gadget Mods](https://github.com/fabioc-aloha/muse-gadget-mods):
  firmware personalizzato per un gadget Muse fai da te, con Freddy's Arcade.
- [Freddy Method DJ](https://github.com/fabioc-aloha/freddy-method-dj):
  playlist a viaggio su Spotify, YouTube e Apple Music.
- [Alex ACT ONE for Muse](https://github.com/fabioc-aloha/Alex_ACT_ONE_Muse):
  61 skill di pensiero critico.
- [YouTube MCP Tools](https://github.com/fabioc-aloha/youtube-mcp-tools):
  un server MCP per la ricerca su YouTube basata sulle prove.

## Licenza

MIT. Vedi il file LICENSE. Museville è stato un progetto privato
fino al 2026-12-29, quando il proprietario ha reso pubblico questo
repository.
