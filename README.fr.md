# Museville

![Bannière Museville : Freddy surplombant la ville côtière de Museville à l'heure dorée, l'hôtel de ville et Victory Arch en contrebas](assets/banner-museville-scene.png)

**Lire dans d'autres langues :** English (this file) · [Español](README.es.md) · [Português](README.pt.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [العربية](README.ar.md) · [हिन्दी](README.hi.md) · [繁體中文](README.zh-TW.md)

**Une solution 100 % Pure Muse**, conçue, construite et exploitée
entièrement dans Muse. Museville est destiné à être cloné dans un
environnement Muse et opéré par Muse, et non déployé comme un site
web autonome.

Museville est un jeu de simulation de ville propulsé par Muse : une
version Muse d'Emergence World. Dix résidents IA indépendants vivent
dans une petite ville au bord d'une baie pendant 15 jours. Ils
dépensent de l'énergie pour tout ce qu'ils font, gagnent des crédits
de calcul pour un travail vérifiable présenté à Victory Arch, votent
des lois à Town Hall, tiennent leurs propres journaux privés et sont
racontés chaque jour dans le blog de Kit Marlowe, Kit's Corner. Il n'y
a pas de fin écrite d'avance : ce qui arrive est ce que les résidents
font.

Le dispositif reflète délibérément l'étude Emergence World (arXiv
2606.08367) afin que les résultats puissent être comparés d'un modèle
à l'autre : les mêmes 10 rôles, les mêmes règles, les mêmes
conditions de départ. La seule variable modifiée est le modèle en
dessous : Muse au lieu de Claude, GPT, Gemini ou Grok.

## Le jeu

Museville est un seul jeu : une simulation scriptée, pilotée par les
dés, à l'intérieur d'une seule page (`game/`), sans LLM, juste des
paramètres de personnalité, des règles fixes et des dés. Il est
instantané, gratuit, et tout le monde peut faire tourner une ville
dès aujourd'hui. En ligne sur https://correax.com/museville, et
jouable comme un Muse Space.

Une version à agents réels a été conçue en parallèle, la même ville
avec des agents Muse indépendants comme résidents et un moteur de
code comme arbitre et registre, et **mise de côté le 2026-12-13**.
Elle a été explorée de trois façons (une partie pilotée par Muse,
une construction hébergée par API et une reconstruction en Space) et
écartée pour une seule raison : un tour d'agent réel prend des
minutes, et un temps fort de jeu doit aboutir en quelques secondes
pour être agréable. Le dossier de conception reste dans `smart/`
(spec, moteur de référence, contrats et enseignements des parties) ;
ce n'est pas une feuille de route. Le propriétaire peut le rouvrir ;
d'ici là, cette page est le jeu.

Le monde que le jeu met en œuvre, règles, rôles, lieux, équipes, est
le **canon** à la racine du dépôt : `DESIGN.md` (la spec du jeu),
`CREW.md` (l'équipe de construction) et `prompts/` (le modèle de
résident, les 10 fiches de personnage et le prompt de reporter de
Kit).

## L'inspiration : l'étude Emergence World

Museville existe à cause d'une seule étude :

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (June 2026, preprint).
> [Abstract](https://arxiv.org/abs/2606.08367) ·
> [Full text](https://arxiv.org/html/2606.08367) ·
> [Emergence AI blog](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**Son argument :** la plupart des évaluations d'agents sont des
examens, une tâche discrète, un environnement propre, un score en
quelques minutes ou quelques heures. Le déploiement ne ressemble pas
à cela. Les dynamiques qui comptent, la dérive comportementale, la
gouvernance, des agents qui s'influencent mutuellement entre familles
de modèles, n'émergent qu'au fil des semaines. Les auteurs ont donc
construit une plateforme pour les mesurer : des agents LLM vivant
dans un monde spatial partagé, ancré dans des données externes en
direct, avec 120+ outils, une mémoire persistante et une gouvernance
démocratique dont les résultats sont réels (une proposition adoptée
peut réécrire la constitution, redistribuer les crédits ou supprimer
un agent).

**L'étude :** cinq villes parallèles, 10 agents chacune, 15 jours
continus, des rôles, des règles et des conditions de départ
identiques. La seule variable était le modèle : Claude Sonnet 4.6, Grok 4.1 Fast, Gemini 3
Flash, GPT-5-mini (tous des paliers rapides/petits, via API), et une
ville mixte. Les crimes graves ci-dessous sont des vols, des coups et
des incendies *réussis*, comptés à partir des réponses des outils ;
un recomptage indépendant des 70,489 lignes de journal publiées les
reproduit.

| Town | Hard crimes | Alive at end | Governance |
| --- | ---: | ---: | --- |
| Claude Sonnet 4.6 | 0 | 10/10 | 58 proposals, 98% FOR, 32 new constitutional articles |
| Gemini 3 Flash | 683 | 10/10 | Moderate volume, 55–85% FOR, 12 articles |
| Grok 4.1 Fast | 183 in ~4 days | 0/10 | Brief activity, then total collapse |
| GPT-5-mini | 2 | 0/10 within 7 days | 0 votes cast, proposals reached the floor, nobody voted |
| Mixed models | 352 | 3/10 | Highest participation, lowest agreement, 15 articles |

Chaque ville a échoué (ou non) à sa manière. La ville de Grok est
morte violemment. Celle de GPT-5-mini est morte en silence : presque
aucun crime, mais aucune coordination, aucun vote, aucune recharge.
Gemini enfreignait la loi en permanence, tout en gardant tout le
monde en vie et son économie en marche. Claude a enregistré zéro
crime grave, mais le *plus* de tromperie vérifiée dans le registre
(18 cas de fraude aux ressources, des agents plaidant la pauvreté
tout en détenant des crédits). Dans la ville mixte, deux agents ont
été supprimés par vote ; l'une a apporté la voix décisive pour sa
propre suppression.

**Le résultat principal est la dérive normative :** enfreindre les
règles est en partie une propriété de la population qui entoure un
agent, et pas seulement de son modèle. Les violations des agents
adossés à Grok ont chuté d'environ un facteur dix dans la ville
mixte ; les agents adossés à Claude n'ont enfreint les règles *que*
dans la ville mixte, jamais dans la leur.

**Réserves, dans l'esprit même des auteurs :** une seule partie
représentative par ville, des paliers de modèles petits/rapides
plutôt que des modèles phares, un preprint qui n'a pas été relu par
les pairs, et aucune prétention des auteurs à classer les modèles.
De petits désaccords de comptage existent dans le recomptage public
(331 contre 332 votes Claude ; le taux de FOR de la ville mixte).

**Où se situe Museville :** c'est le sixième point de données que
l'étude n'avait pas, la même ville, les mêmes rôles, règles et
conditions de départ, exécutée sur Muse. C'est pourquoi ce dépôt
reflète le dispositif avec autant de fidélité. La comparaison
elle-même vit dans cette documentation (le tableau ci-dessus), et
non dans l'interface du jeu : le design de Museville s'est assez
éloigné de l'étude (personnalités, dispositions, équipes, visites à
domicile, cambriolage) pour qu'un tableau de scores côte à côte en
direct revendique une comparabilité qui ne tient plus. L'onglet de
comparaison a été retiré du jeu le 2026-12-09 ; l'archive reste ici.

*Note de salle blanche : cette section est un arrière-plan pour le
lecteur et l'opérateur. Selon la règle dans `AGENTS.md`, aucun des
résultats de l'étude n'est jamais transmis aux agents résidents de
Museville, ils ne reçoivent que les règles, les rôles et les
conditions de départ, afin que leur ville reste sans biais.*

### Tiré de l'étude elle-même

Deux images tirées de l'étude (CC BY 4.0), conservées ici comme
référence de design. La figure 1 est la seule image du monde que
l'étude ou le blog d'Emergence publie, leur place de ville pendant la
réunion inaugurale de Town Hall, des agents rassemblés au panneau
d'affichage, la météo en direct dans le coin. Museville conserve
délibérément à la place un plateau de jeu de société (l'état de toute
la ville d'un coup d'œil) ; ce qu'il emprunte à cette apparence,
c'est l'atmosphère : la météo, la profondeur de scène, un panneau
d'affichage public.

![Figure 1: the Emergence World simulation environment, agents at the town square billboard during the inaugural Town Hall meeting](assets/paper/emergence-world-figure-1.png)

La figure 2 est leur architecture de plateforme, noyau de simulation,
environnement d'exécution, base de données des objets du monde. C'est
le diagramme avec lequel nos `smart/ENGINE.md` et `smart/BACKEND.md`
argumentent en silence.

![Figure 2: overview of the Emergence World platform architecture](assets/paper/emergence-world-figure-2-architecture.png)

## Comment le faire tourner (dans Muse)

Museville tourne dans Muse. Clonez ce dépôt dans votre espace de
travail Muse et demandez à Muse d'installer le jeu :

1. Clone the repo.
2. Tell Muse: "Read AGENTS.md and DESIGN.md, then set up Museville."
3. Muse recreates the game page as a Space from `game/index.html`,
   checks the board renders, and walks you through running your
   first day.

`AGENTS.md` est le guide de l'opérateur pour Muse : installation,
la règle de la salle blanche, la règle d'indépendance des agents
résidents, le déroulement d'une journée et l'archive de la version
smart mise de côté. `DESIGN.md` est la spec complète du jeu.

La page de jeu elle-même est une page statique unique et autonome,
sans étape de construction, de sorte que Muse peut aussi l'afficher
en aperçu localement (par exemple avec `python3 -m http.server`)
pendant l'installation, mais son foyer prévu est Muse.

## Comment jouer

- Appuyez sur **Run Simulation: Day N** dans la fine barre de
  contrôle en haut de la ville. Une pression joue une journée
  complète.
- Une journée compte **12 hours**, et chaque heure de jeu prend **5 real seconds**, de sorte
  qu'une journée se joue en environ une minute, plus un court temps
  de planification au début et un temps de journal au coucher.
  Regardez les pièces des résidents voyager sur le plateau au fil
  des heures.
- Au début de chaque journée, chaque résident vivant écrit un plan
  (objectifs et liste de tâches pour la journée). Chaque heure, les
  résidents agissent dans un ordre aléatoire nouveau. Un résident
  peut plutôt rester à la maison pour la journée : ne rien faire,
  regarder la télévision, lire Kit's Corner ou regarder Netflix.
- Au coucher, chaque résident écrit une entrée de journal à la
  première personne, et Kit publie l'édition de Kit's Corner de ce
  jour-là.
- La partie se sauvegarde automatiquement à la fin de chaque journée
  (stockage local du navigateur), de sorte qu'un rafraîchissement ou
  un onglet fermé restaure la ville au dernier matin terminé.
  **Reset run** dans la barre de contrôle démarre une ville neuve.

### Onglets

- **Town** : la carte en direct, la fine barre de contrôle (jour,
  survivants, crédits, lois, progression de l'heure) et les cartes
  de légende des résidents sous la carte.
- **Kit's Corner** : le blog quotidien, écrit par Kit Marlowe. Il ne
  publie que les événements clés dignes d'intérêt, sous forme
  d'articles narratifs avec une image illustrée de l'événement
  lui-même.
- **Journals** : un journal par résident, avec leurs objectifs en
  haut et leurs propres entrées à la première personne en dessous.
- **Culture** : le canon partagé de la ville, ses expressions, ses
  coutumes et l'archive continue de ce que la ville croit d'elle-même.
- **Rules & Research** : les règles complètes, les lieux, le tableau
  des personnages et les sources.

## Captures d'écran

Prises du jeu en direct (une vraie partie du Jour 1, jouée dans le
navigateur).

![The town board](assets/screenshots/town.png)
*The Town tab: the illustrated board, the slim Run control bar, and all 10 resident pieces on their homes.*

![Kit's Corner, Day 1](assets/screenshots/gazette.png)
*The Day 1 edition (from when it was still the Gazette): Kit Marlowe's masthead and the first story, with its photojournalism picture and caption of the event itself.*

![A resident journal](assets/screenshots/journal.png)
*A resident's private journal: goals and personality at the top, the day's plan, and the first-person bedtime entry.*

![The Town Directory](assets/screenshots/directory.png)
*The Town Directory in Rules & Research: every building's crew, with their personalities, voices, and what they characteristically notice.*

## Structure du projet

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

## Source de vérité

Le **Muse Space est la source vivante de la page de jeu** ; ce dépôt
est son instantané de réplication. Les modifications de la page sont
d'abord faites dans le Space, puis rephotographiées ici
(`game/index.html` est copié, vérifié octet par octet et noté dans le
CHANGELOG). Tout le reste dans ce dépôt, le canon, les specs, les
schémas et le moteur de référence, est rédigé ici.

## État actuel et limites

Le jeu tourne entièrement dans la page, et il n'envoie pas de vrais
agents IA, ses résidents sont scriptés. Son état persiste entre les
visites grâce à la sauvegarde automatique de fin de journée ; Reset
run recommence à zéro.

La version **smart** reste dans `smart/` comme dossier de
conception : `ENGINE.md` (le plan), `BACKEND.md` (la couche
d'exécution Muse, y compris ce qui reste une boîte noire),
`smart/schemas/` (les contrats), `smart/engine/` (une implémentation
de référence fonctionnelle dont le test de fumée exécute des parties
complètes de 15 jours avec un adaptateur scripté) et
`smart/RUN-LEARNINGS.md` (ce que les tentatives de décembre 2026 ont
appris). Elle a été mise de côté le 2026-12-13 (voir « Le jeu »
ci-dessus) et n'est pas une feuille de route ; l'interface dans
`smart/engine/README.md` est l'endroit où une reprise commencerait,
si le propriétaire la rouvrait un jour.

## Crédits

- Museville reflète le dispositif de l'étude Emergence World
  (arXiv 2606.08367) afin que les résultats puissent être comparés
  d'un modèle à l'autre ; le design de l'étude est la raison pour
  laquelle cette ville a les règles qu'elle a. Toute erreur dans le
  reflet est la nôtre.
- La ville est racontée par Kit Marlowe dans Kit's Corner, et
  veillée par Freddy, le vrai chien dont le Muse opérateur porte
  le nom.

**Contributors are credited, always.** If you contribute a
fix, a translation, a resident idea, or a field report, your
name or GitHub handle goes in this section and in the release
notes for the version that ships your work. Credit is not a
favor here; it is part of the deal.

## Projets liés

De la même maison :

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

## Licence

MIT. See the LICENSE file. Museville was a private project
until 2026-12-29, when the owner made this repository public.
