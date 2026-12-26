# Architecture de ShadowHerds — la carte du code

Ce document répond à une seule question : **« où est quoi, et qui appelle qui ? »**
Il complète [CONTRIBUTING.md](CONTRIBUTING.md), qui donne les *règles* ; ici on
donne la *carte*. À lire d'abord pour reprendre le code sans avoir à fouiller.

---

## 1. Le modèle mental en 30 secondes

- **Vanilla JavaScript, aucun build.** Pas de bundler, pas de `npm`, aucune
  étape de compilation. On ouvre `index.html`, ça marche. Déploiement GitHub
  Pages (site statique) : on édite un fichier, `git push`, terminé.
- **Chaque fichier est un module ES natif.** Il `export`e son objet et
  `import`e ses dépendances par URL relative explicite, en tête de fichier :
  ```js
  import { Utils } from "../core/utils.js";
  export const Dice = { … };
  ```
  **Pour savoir de quoi dépend un fichier, lisez ses `import` — c'est écrit.**
- **Un fichier = un domaine = un objet**, dont le nom correspond au nom du
  fichier : `storage.js` exporte `Storage`, `weaponroll.js` exporte
  `WeaponRoll`. Le nom du fichier vous dit le nom de l'objet, et inversement.
- **Les dépendances ne descendent que vers le bas.** Une couche basse (socle) ne
  connaît jamais une couche haute (interface). C'est le verrou qui garde le
  projet démontable.
- **Deux globals assumés** : `App` (point d'entrée + namespace, lu partout) et
  `Debug` (confort de console). Le reste des `window.X = X` sont des **ponts de
  migration temporaires** (cf. §10).
- **100 % local.** Aucun serveur, aucun appel réseau (sauf portraits IA opt-in).
  Toute la persistance est dans le `localStorage`, derrière `Storage`.

---

## 2. Les couches

Les dossiers `js/` reflètent des couches de dépendance. Une flèche `→` se lit
« peut dépendre de » ; elle ne pointe **jamais** vers le haut. Depuis le passage
aux modules ES, l'ordre des `<script>` dans `index.html` **n'est plus
load-bearing** (le graphe de modules résout tout seul) — il reste rangé par
couche pour la lisibilité, rien de plus.

```
6. Orchestration     js/app.js          App : bootstrap, routing, sélecteur d'édition
        ↑
5. Contrôleurs       js/controllers/    lisent le formulaire, appellent un moteur,
                                        stockent, déclenchent le rendu
        ↑
4. Rendu / widgets   js/widgets/        reçoivent des données → produisent du HTML
                                        et des interactions ; ne persistent rien
                                        (7 tiroirs de rangement : card, dice,
                                        journal, kit, collection, play, tour —
                                        sans hiérarchie entre eux, cf. §3)
        ↑
3b. Catalogues liés  js/catalogs/       drones, esprits, créatures, drogues
        ↑
3. Éditions          js/editions/       sr5, sr6, anarchy1, anarchy2 (+ compagnons)
        ↑
2. Données / règles  js/rules/          catalogues et moteurs neutres (dés, magie…)
        ↑
1. Socle             js/core/           utils, storage, debug — feuilles sans dépendance
```

**Règle de placement d'un nouveau fichier :** il va dans le dossier de sa couche,
et son `<script>` s'insère au bon rang dans `index.html`. Rien d'autre à faire
avant de committer : il n'y a plus de cache-bust à propager (voir §6).

---

## 3. Carte fichier → objet → responsabilité

### Couche 1 — Socle (`js/core/`)

| Fichier | Objet | Responsabilité |
|---|---|---|
| `utils.js` | `Utils` | Boîte à outils pure : aléa, normalisation de recherche, helpers DOM. Reçoit le résolveur d'édition par injection (`Utils.init`), ne nomme jamais `App`. |
| `storage.js` | `Storage` | **Unique** dépositaire du `localStorage`. Format de clé `sr_pnj_v2_<édition>_<clé>`, migrations de schéma, observateurs d'écriture. Rien d'autre ne touche `localStorage`. |
| `scenariostore.js` | `ScenarioStore` | Les **trames** (scènes, indices, PNJ attendus, opposition, comptes à rebours) : seule vérité, un magasin par édition, qui émet à chaque écriture. |
| `encounterstore.js` | `EncounterStore` | Persistance de la scène en cours et des scènes rangées par dossier. |
| `relationsstore.js` | `RelationsStore` | La seule vérité des liens entre entités (contact, avis, savoir). |
| `factionstore.js` | `FactionStore` | Factions et leurs membres, transverses aux campagnes. |
| `debug.js` | `Debug` (`window.Debug`) | Journalisation par canaux, filtrable au runtime. Feuille sans dépendance : tout le monde peut l'appeler. |

### Couche 2 — Données / règles (`js/rules/`)

Moteurs et catalogues **neutres vis-à-vis de l'édition** : ils reçoivent le régime
de l'édition en paramètre (`use(edition)` ou via `App.editionModule`), ils ne
branchent jamais `if (App.edition === …)`.

| Fichier | Objet | Responsabilité |
|---|---|---|
| `actor.js` | `Actor` | Accesseurs de valeurs d'acteur (attributs, compétences). Couture (`seam`) de la refonte du modèle d'acteur : forme cible `Trait {base, mods, total}`. |
| `dice.js` | `Dice` | Moteur de jets pur et testable (sans DOM) : jet standard, initiative, jet Anarchy à dés de risque. |
| `metavariants.js` | `Metavariants` | Métavariantes SR5 (souches, métaconsciences). Déclare aussi un petit helper interne `RULE` (texte de trait partagé), non exporté. |
| `infected.js` | `Infected` | Infectés (goules, vampires…) sélectionnables comme métavariante. |
| `matrix.js` | `Matrix` | Catalogues de CI, profils d'indice et sculptures, par édition (`Matrix.use(edition)`). Côté serveur. |
| `cyberdeck.js` | `Cyberdeck` | Miroir de `matrix.js` côté decker ; délègue tout à `cyberdeckModel` de l'édition. |
| `skillcatalog.js` | `SkillCatalog` | Listes de compétences et spécialités des livres, pour l'édition manuelle. |
| `weaponeffects.js` | `WeaponEffects` | Effets d'objet motorisés sur un **jet d'arme**, en contributions étiquetées par facette. |
| `actoreffects.js` | `ActorEffects` | Modificateurs situationnels d'objet au niveau du **personnage** (sans surface de jet). |
| `skilleffects.js` | `SkillEffects` | Bonus de pool d'objet sur un jet de **compétence** nommée. |
| `weaponroll.js` | `WeaponRoll` | Relie une arme à sa réserve d'attaque ; réconcilie arme ↔ compétence à la génération. |
| `itemresolver.js` | `ItemResolver` | Classement métier des objets (pas de HTML), consommé par `CardRenderer`. |
| `loadoutengine.js` | `LoadoutEngine` | Tirage d'équipement data-driven (rareté + affinité), neutre. |
| `bonusengine.js` | `BonusEngine` | Applique les bonus mécaniques d'équipement/traits aux PNJ générés (point d'entrée `apply(pnj, edition)`). |
| `anarchyatouts.js` | `AnarchyAtouts` | Overlay render-time des atouts d'équipement Anarchy (jamais baké dans le PNJ). |
| `flavor.js` | `Flavor` | Couche d'habillage narratif appliquée **après** génération, filtrée par contexte. Toute donnée d'ambiance vit ici. |
| `content.js` | `Content` | Base d'aléas cohérents pour les PNJ, indexée par édition. |
| `magic.js` | `Magic` | Traditions magiques & esprits mentors, par édition. |
| `coherence.js` | `Coherence` | Moteur générique de composition Rôle × Milieu × Puissance. Ne connaît aucune édition. |
| `campaign.js` | `Campaign` | Suivi de campagne d'un PJ : registre daté, soldes dérivés (jamais stockés en double). |
| `notebooks.js` | `Notebooks` | Carnets markdown keyés par dossier id (un document par dossier). |
| `toposcatalog.js` | `ToposCatalog` | Données et assemblage d'un job cohérent (client, opposition, lieu, objectif, paie). Pur. |
| `tramegen.js` | `TrameGen` | D'un job à une trame jouable : les scènes et leurs liens. Pur. |
| `worldstate.js` | `WorldState` | Ce que le monde retient des runs joués, recalculé à chaque lecture. |
| `mapgen.js` | `MapGen` | Plan de lieu tiré d'une graine, version MJ et version joueurs. |

**Du job au run** : `ToposCatalog.assemble` → `Affaire.tirer` → `TrameGen.fromTopos` → `RunGen`, seul à
écrire (dossier, job, trame, fiches). **Du run à la suite** : `RunPage` → `Passage` → `Encounter` →
`SceneFil` (faits) → `Debrief` → `CampaignPage`.

### Couche 3 — Éditions (`js/editions/`)

**Le cœur de la lutte anti-branches.** Toute valeur qui dépend de l'édition vit
ici, exposée via `App.editionModule` (voir §4). Chaque édition a un fichier
principal + des **compagnons** qui s'y greffent par `Object.assign` :

| Fichier | Objet | Rôle |
|---|---|---|
| `sr5.js` | `EditionSR5` | Édition Shadowrun 5 (attributs, PNJ, génération, `recalc`). |
| `sr5.foundry.js` | ↳ `EditionSR5.foundryExport` | Export SR5 → Foundry VTT. |
| `sr5.print.js` | ↳ `EditionSR5.printSheet` | Feuille imprimable fidèle SR5. |
| `sr6.js` | `EditionSR6` | Édition Shadowrun 6. |
| `sr6.foundry.js` | ↳ `EditionSR6.foundryExport` | Export SR6 → Foundry. |
| `sr6.print.js` | ↳ `EditionSR6.printSheet` | Feuille imprimable SR6. |
| `anarchy2.js` | `EditionAnarchy2` | Anarchy 2e édition. |
| `anarchy2.creation.js` | ↳ `EditionAnarchy2.creation` | Barème de création de PJ Anarchy 2 (lu par `CharGen`). |
| `anarchy2.foundry.js` | `FoundryAnarchy2Export` → greffé | Export Anarchy 2 → Foundry. |
| `anarchy2.print.js` | ↳ `EditionAnarchy2.printSheet` | Feuille imprimable Anarchy 2. |
| `anarchy1.js` | `EditionAnarchy1` | Anarchy 1re édition (identité visuelle distincte, pas une variante). |
| `anarchy1.print.js` | ↳ `EditionAnarchy1.printSheet` | Feuille imprimable Anarchy 1. |

> **Quatre éditions, pas trois.** SR5, SR6, Anarchy 1 et Anarchy 2 sont **quatre
> identités et quatre jeux de règles distincts**. Anarchy 1 et 2 partagent le
> sélecteur CSS `[data-edition^="anarchy"]` mais ne sont pas une variante l'une
> de l'autre.

### Couche 3b — Catalogues liés (`js/catalogs/`)

Générateurs d'entités **indépendantes de l'édition active** (elles reprennent
la forme PNJ de leur édition), déployées à côté d'un PNJ « maître ».

| Fichier | Objet | Responsabilité |
|---|---|---|
| `drugs.js` | `Drugs` | Effet / contrecoup automatiques d'une drogue détectée dans l'équipement. |
| `vehicles.js` | `Vehicles` | Véhicules & drones déployables (carte sœur du propriétaire). |
| `spirits.js` | `Spirits` | Esprits invoqués depuis un PNJ conjurateur (carte liée). |
| `creatures.js` | `Creatures` | Paranimaux / Infectés autonomes. **Chargé en différé** (voir §7). |

### Couche 4 — Rendu / widgets (`js/widgets/`)

Un widget reçoit des données et produit du HTML + des interactions par
délégation (`data-*`). **Il ne persiste rien, ne modifie pas les données, ne lit
pas l'état des contrôleurs.**

Les fichiers sont rangés en **neuf tiroirs** (les tableaux nomment les principaux ; l'en-tête de
chaque fichier dit le reste). Attention à ce qu'ils sont :
des **tiroirs de rangement, pas des sous-couches**. Il n'y a aucune hiérarchie
entre eux, et le graphe interne comporte des cycles assumés
(`cardrenderer ↔ cardfooter`, `dicelog ↔ dicepanel`, `palette ↔ pinrow`,
`selectionmode ↔ bulkbar`), plus un `kit/ui.js` qui dépend de
`card/cardrenderer.js`. `widgets/` reste la couche 4 d'un seul tenant : la seule
règle de dépendance qui vaille est celle du §2, entre couches.

Pour placer un nouveau widget : le tiroir de son sujet ; à défaut, `kit/`.

**`card/` — rendu de carte**
| Fichier | Objet | Responsabilité |
|---|---|---|
| `cardrenderer.js` | `CardRenderer` | Rend une carte PNJ et gère son rafraîchissement. Corps par édition greffés en `Object.assign` (fichiers ci-dessous). |
| `cardrenderer.sr5.js` / `.sr6.js` / `.anarchy.js` / `.anarchy1.js` | ↳ `CardRenderer` | Corps de carte spécifiques par édition. |
| `cardrenderer.linked.js` | ↳ `CardRenderer` | Rendu des entités liées (véhicules, esprits). |
| `cardfooter.js` | `CardFooter` | Mise en page **unique** du pied de toute carte (le domaine décrit ses actions, le socle les positionne). |
| `cardmenu.js` | `CardMenu` | Popover de débordement `⋯` d'un pied de carte. |
| `breakdown.js` | `Breakdown` | Popover d'explication décomposée d'une réserve (Défense, Encaissement…). |
| `cyberdeckrenderer.js` | `CyberdeckRenderer` | Bloc deck sur la carte PNJ (miroir de ServerRenderer). |

**`dice/` — dés & jets**
| Fichier | Objet | Responsabilité |
|---|---|---|
| `diceroller.js` | `DiceRoller` | UI de lancer (overlay d'animation, panneau de risque Anarchy, câblage `[data-roll]`). |
| `dicepanel.js` | `DicePanel` | Lanceur de dés mobile (FAB + bottom sheet). |
| `dicelog.js` | `DiceLog` | Journal des jets de la session. |
| `opposedroll.js` | `OpposedRoll` | Jet opposé + seuil (outil MJ libre). |
| `magicaction.js` | `MagicAction` | Lance un sort / une invocation de bout en bout. |

**`journal/` — dossiers, contexte, notes**
| Fichier | Objet | Responsabilité |
|---|---|---|
| `dossiers.js` | `Dossiers` | Registre transverse de regroupement narratif (arbre plat à `parentId`). |
| `dossierbar.js` | `DossierBar` | Barre de dossiers partagée : détient LA sélection courante (filtre du hub + des générateurs). |
| `equipe.js` | `Equipe` | Qui joue une campagne : ses PJ convoqués, plus ceux du run. SEULE définition de l'équipe (scène, débrief, page de campagne, liens de contact) ; aucune donnée propre. Hors campagne, `Characters.activeTeamMembers` garde le dossier désigné. |
| `contextselector.js` | `ContextSelector` | Sélecteur de contexte unique et réutilisable (Campagne › Run › Scène). |
| `pinrow.js` | `PinRow` | Rangée d'épingles d'accès rapide (100 % en mémoire, pas de Storage). |
| `palette.js` | `Palette` | Palette de commandes (Ctrl/Cmd+K), source unique `PnjLookup.search`. |
| `mentions.js` | `Mentions` | Autocomplétion `@`/`#` + rendu des puces (ancrage par ID). |
| `markdown.js` | `Markdown` | Mise en forme légère des notes (opère sur du texte déjà échappé). |
| `notepad.js` | `Notepad` | Bloc-notes de séance (scratchpad persistant, volontairement léger). |

**`kit/` — primitives d'interface**
| Fichier | Objet | Responsabilité |
|---|---|---|
| `contentmodal.js` | `ContentModal` | **Le modèle de délégation d'événements** : un écouteur global sur `data-*`, aucun nom d'objet figé dans le HTML. |
| `dialog.js` | `Dialog` | Remplace `prompt()`/`confirm()` natifs par des modales thémées. |
| `grouppicker.js` | `GroupPicker` | Popover d'appartenance multi-groupes, partagé par toutes les collections. |
| `listsheet.js` | `ListSheet` | Liste verticale en feuille (mobile) : une ligne à l'écran, tout au toucher. Posée dans son hôte, elle réutilise sa délégation ; elle peut accueillir des éléments vivants (la file de combat) et les rend en se fermant. |
| `multiselect.js` | `MultiSelect` | Filtre « ajouter / enlever » (choix multiples en puces). Remplace un `<select>` natif. |
| `singleselect.js` | `SingleSelect` | Menu déroulant stylé à choix unique. |
| `profcategories.js` | `ProfCategories` | Regroupement des professions par archétype (filtre double niveau). |
| `sidebartoggle.js` | `SidebarToggle` | Repli/ouverture des sidebars de dossiers. |
| `ui.js` | `UI` | Interactions live restantes (moniteurs, drogues, liens). *Ex-fourre-tout en cours de dégraissage ; dépend de `card/`, d'où « pas de sous-couches ».* |

**`collection/` — collections & modes de masse**
| Fichier | Objet | Responsabilité |
|---|---|---|
| `collection.js` | `Collection` | **Socle des collections persistées avec groupes.** `Collection.create(config)` sert Shadows, ContactsBook, Servers, Characters (voir §4). |
| `selectionmode.js` | `SelectionMode` | Mode sélection multiple (révèle cases + gouttière via classe `selecting` sur `<body>`). |
| `reordermode.js` | `ReorderMode` | Mode réorganiser (poignées de glisser-déposer, classe `reordering`). |
| `bulkbar.js` | `BulkBar` | Barre d'actions en masse (panneau flottant non bloquant). |
| `rosterview.js` | `RosterView` | Bascule Ombres cartes ↔ annuaire dense. |

**`play/` — écrans de jeu**
| Fichier | Objet | Responsabilité |
|---|---|---|
| `jobspage.js` | `JobsPage` | Choisir le prochain run : trois jobs, les jobs gardés, ou une page blanche. |
| `runpage.js` | `RunPage` | Le run sur une page. Chaque texte porte dans `data-champ` où il s'écrit ; rien n'est gardé ici. |
| `scenemarge.js` | `SceneMarge` | « Notes et infos » de la scène : ce que le MJ relit sans quitter la scène. |
| `trameblocs.js` | `TrameBlocs` | Indices, comptes à rebours, opposition et sorties d'une scène : un seul rendu pour Jouer et la scène. |
| `encounterrenderer.js` | `EncounterRenderer` | Rendu **pur** du tracker de combat. |
| `serverrenderer.js` | `ServerRenderer` | HTML du panneau Matrice (serveurs). |
| `runrenderer.js` | `RunRenderer` | Rendu d'une amorce de run. |
| `summonpanel.js` | `SummonPanel` | Invocation d'esprits (domaine autonome extrait de `UI`). |
| `spectatorview.js` | `SpectatorView` | Écran joueur (rendu lecture seule de l'initiative, 2e onglet), ou la pièce que le MJ montre. |
| `contactcreate.js` | `ContactCreate` | Modale de création rapide d'un contact depuis une fiche PJ. |

**`graph/` — schéma des scènes et liens entre PNJ** : `GraphEngine` (moteur pur), `GraphProjections`
(magasins → nœuds et arêtes), puis les vues `ScenarioGraph`, `FlowView`, `GraphView` ; `ScenarioTemplates`
(modèles de scènes) et `ScenarioValidators`.

**`gear/`** : `gearlist.js` (`GearList`), la liste d'équipement de la création et de la fiche.

**`tour/` — visite guidée & accueil**
| Fichier | Objet | Responsabilité |
|---|---|---|
| `tour.js` | `Tour` | Moteur générique de visite guidée (zéro contenu, zéro édition). |
| `toursteps.js` | `TourSteps` | Manifeste déclaratif de la visite (données pures). |
| `onboarding.js` | `Onboarding` | Bulle de première présentation de la barre du haut (vue une fois). |

### Couche 5 — Contrôleurs (`js/controllers/`)

Un contrôleur **lit le formulaire, appelle un moteur, stocke, déclenche le
rendu**. Il ne génère rien lui-même et ne dessine pas de HTML directement.

| Fichier | Objet | Responsabilité |
|---|---|---|
| `generator.js` | `Gen` | Formulaire + génération PNJ individuel / bande (filtres multi-sélection). |
| `offline.js` | `Offline` | Ouverture sans réseau, côté page : enregistre `sw.js`, état dans Réglages, annonce d'une nouvelle version (jamais pendant une scène, jamais de rechargement automatique). |
| `install.js` | `Install` | Installation sur l'écran d'accueil (`assets/manifest.json`, icônes `assets/app/`) : bouton si le navigateur sait demander, geste sur iPhone et iPad, rien une fois installée. Sur iOS, l'app installée a un stockage **séparé** de Safari. |
| `rungen.js` | `RunGen` | Des **jobs** aux runs : propose, pose le run entier, le change, le complète, le modifie. Détient `gen_runs`. |
| `debrief.js` | `Debrief` | Clôture d'un run : lit ce que les scènes ont retenu (`Bilan`), le MJ corrige, puis tout part dans les magasins existants. S'annule d'un bloc. |
| `evolution.js` | `Evolution` | Faire évoluer un PJ au barème de son édition. |
| `pursuit.js` · `chase.js` (rules) | `Pursuit` · `Chase` | Course-poursuite : état vivant dans la scène, moteur neutre qui reçoit le régime de l'édition. |
| `encounterbinding.js` · `encounterdrag.js` | `EncounterBinding` · `EncounterDrag` | Câblage DOM de la scène, sorti d'`encounter.js`. |
| `shadows.js` | `Shadows` | Bibliothèque de PNJ (onglet « PNJ » de Personnages) (socle `Collection`). |
| `servers.js` | `Servers` | Serveurs & CI (Matrice) : bibliothèque + génération (socle `Collection`). |
| `characters.js` | `Characters` | Bibliothèque de PJ (socle `Collection`, sidebar = arbre de dossiers). |
| `chargen.js` | `CharGen` | Assistant de création de PJ (agnostique, lit `editionModule.creation`). |
| `contactgen.js` | `ContactGen` | Domaine contact — brique **données** (catalogues + fabrication). |
| `contacts.js` | `Contacts` | Domaine contact — brique **panneau** (formulaire + affichage). |
| `contactsbook.js` | `ContactsBook` | Domaine contact — brique **bibliothèque** persistante (socle `Collection`). |
| `hub.js` | `Hub` | « Personnages » : vue transverse par dossier des trois collections. Consultation seule. |
| `play.js` | `Play` | Panneau « Jouer » : projette la colonne Campagne › Run › Scène. Ne crée aucune donnée. |
| `encounter.js` | `Encounter` | Tracker de combat (initiative, tours, rounds). Ne stocke que des `pnjId`, résolus via `PnjLookup`. |
| `passage.js` · `suite.js` (rules) | `Passage` · `Suite` | De l'étape prévue à la scène jouée : seul endroit qui range, crée, peuple et annule. `Suite` calcule les étapes possibles, sans écrire. Boutons `data-action="suite-…"`, délégués au document. |
| `arbre.js` | `Arbre` | Supprimer (annulable) et copier un dossier avec tout ce qui le désigne. Aucune donnée à lui : chaque magasin retire et remet sa part (`purger`/`remettre`, `delier`/`relier`). **Un magasin neuf qui retient un id de dossier s'ajoute ici.** |
| `onglets.js` | `Onglets` | Un autre onglet a écrit : relit ce qu'il a touché, sans jamais écrire. **Une clé gardée en mémoire par un module a sa ligne dans `LECTEURS`.** |
| `parler.js` · `avis.js`, `leviers.js` (rules) | `Parler` · `Avis`, `Leviers` | À qui on parle. `Parler` sait dans quelle campagne on est, dessine le bloc et porte ses gestes (`data-action="parler-…"`). `Avis` lit et écrit l'arête `avis` de `RelationsStore` ; `Leviers` tire les phrases. Un contact et le PNJ qu'il a déployé partagent un avis. |
| `savoir.js` (rules) · `dire.js` | `Savoir` · `Dire` | Qui sait quoi. Une arête `sait` de `RelationsStore` va d'une personne, d'une faction ou de la campagne (l'équipe, en bloc) vers un **fait** de trame ; état `sait` ou `croit`, jamais « ignore ». `Dire` porte « C'est dit » (`data-action="dire-…"`), « L'équipe a compris » et la relecture du débrief. Le fait garde un seul texte, `infoNode.fact` ; `dit` est ce qu'on raconte. Une copie de campagne garde ce qui se savait avant de jouer. Jamais lu par l'écran joueurs, le briefing, l'impression ni Foundry. |
| `intrigues.js`, `affaire.js` (rules) | `INTRIGUES`, `Affaire` | Le double fond d'un topos. `Intrigues` = les textes, sans lieu ni faction en dur ; `Affaire` choisit, nomme les gens, accorde, et range tout dans la trame. `RunGen` compose avec `ToposCatalog` et enregistre. Une fois la trame posée, elle seule montre et modifie la vérité (`RunGen.trameDe`, jamais stocké) ; la retirer la rend au topos. |
| `suites.js`, `repetition.js` (rules) · `repetitionbloc.js` | `SUITES`, `Repetition` · `RepetitionBloc` | « Et s'ils… » : six décisions, avant qu'elles arrivent. `Suites` = trois réponses écrites par intrigue, relues du tirage (`Affaire.suites`) ; `Repetition` = trois réponses calculées, pures ; `RepetitionBloc` réunit la trame et les gens, dessine le même bloc sur la page du run et dans la scène, et porte ses gestes (`data-action="rep-…"`). Qui meurt est une hypothèse : en mémoire, jamais enregistrée. Seul s'enregistre ce que le MJ réécrit (`trame.reponses`) ou l'indice qu'il déplace. Jamais lu par l'écran joueurs ni le briefing. |
| `scenefil.js` | `SceneFil` | Observe la scène après chaque rendu : l'écart avant/après est un geste (↶, pile `Gestes` en mémoire), certains écarts sont des faits (`state.faits`). Un geste nouveau est couvert sans rien écrire ici. |
| `intrusion.js` | `Intrusion` | État vivant d'une intrusion matricielle (scène-scopée dans `Encounter.state.matrix`). |
| `deckrun.js` | `DeckRun` | Ciblage vivant du decker (miroir d'Intrusion, état sur `pnj.cyberdeck.run`). |
| `pnjlookup.js` | `PnjLookup` | **Résolution publique unique** d'une entité à travers tous les pools. Sans dépendance remontante. |
| `editmodal.js` | `EditModal` | Édition avancée d'un PNJ sauvegardé (modale). |
| `portrait.js` | `Portrait` | Génération de portraits IA à la demande (Pollinations, opt-in, agnostique). |
| `settings.js` | `Settings` | Paramètres par édition, via `Storage`. |
| `backup.js` | `Backup` | Export / import global (toutes éditions) dans un JSON. |
| `fusion.js` (rules) · `fusionchoix.js` (widgets/kit) | `Fusion` · `FusionChoix` | Réunir deux versions : `ecarts` nomme ce qui diffère, le meneur tranche, `unir` rend les clés à écrire. Pur, sans écriture. Porte d'entrée : `Backup.fusionner`. |
| `sync.js` | `Sync` | Sauvegarde synchronisée sur stockage utilisateur (Gist / WebDAV). Réutilise `Backup`. |
| `gestes.js` (core) · `bilan.js` (rules) | `Gestes` · `Bilan` | Pile d'annulation qui ne connaît rien au jeu ; lecture des faits d'un run pour le débrief, et sorts possibles d'un adversaire. |
| `chroniclestore.js` (core) · `campaignview.js` (rules) · `campaignpage.js` (widgets/play) | `ChronicleStore` · `CampaignView` · `CampaignPage` | Page de campagne : événements et « réglé » (seule donnée détenue, relue à chaque accès) ; réunion des faits, sans écriture ; affichage et gestes. |
| `projetstore.js` (core) · `projets.js` (rules) · `entreseances.js` | `ProjetStore` · `Projets` · `EntreSeances` | Les factions bougent. Un projet et un avis par faction et par campagne, clé = ancre canon ou id ; projets à tirer et raisons de bouger, sans écriture ; la feuille « Entre deux séances », brouillon jusqu'à la validation, annulée d'un bloc. Un run répondu est noté `seance:<run>` par `ChronicleStore.regler`. Jamais lu par l'écran joueurs, le briefing, l'impression ni Foundry. |
| `placestore.js` (core) · `placeview.js` (rules) | `PlaceStore` · `PlaceView` | Lieux gardés dans Liens (nom, note, relus à chaque accès) ; quels runs et scènes s'y passent, par nom exact, sans écriture. Lieux et événements passent par `PnjLookup.search`/`locate`, **jamais** `find` : ils ne sont ni combattants, ni membres d'une faction. |
| `briefing.js` (rules) · `briefingpanel.js` (widgets/play) | `Briefing` · `BriefingPanel` | Briefing joueurs : tri de ce qui est ouvert et page autonome ; panneau du MJ (réglages, aperçu, impression, fichier). |
| `piece.js` (rules) · `piecepanel.js` · `pagejoueurs.js` (widgets/play) · `pieces.js` (controllers) | `Piece` · `PiecePanel` · `PageJoueurs` · `Pieces` | Pièces à donner, « Document » à l'écran : photo, message, avis de recherche, même règle que le briefing (`vue()` ne recopie que l'ouvert). Réglages dans un champ additif `piece` sur l'indice, le lieu ou la fiche. `PageJoueurs` = aperçu, feuille embarquée, impression et fichier, partagés avec le briefing. |
| `ecranjoueurs.js` · `image.js` (core) | `EcranJoueurs` · `Images` | La pièce montrée en ce moment sur `#<edition>/spectateur` : clé `ecran_joueurs`, propre à l'appareil, hors `Backup.KEYS`, périmée après 12 h. Copie réduite d'une image par canevas : l'adresse d'origine d'un portrait (qui contient sa description) n'entre jamais dans une pièce. |
| `printsheet.js` | `PrintSheet` | Contrôleur **neutre** d'impression (le savoir « à quoi ressemble une fiche » vit dans l'édition). |
| `foundryexport.js` | `FoundryExport` | Contrôleur **neutre** d'export Foundry (délègue à `editionModule.foundryExport`). |
| `foundryimport.js` | `FoundryImport` | Contrôleur **neutre** d'import Foundry (miroir de l'export). |

### Couche 6 — Orchestration (`js/app.js`)

| Fichier | Objet | Responsabilité |
|---|---|---|
| `app.js` | `App` | Bootstrap, routing, sélecteur d'édition, chargement conditionnel des assets d'édition (§7), et **`App.context`** = vérité unique « où suis-je ? » (Campagne › Run › Scène, persistée). |

---

## 4. Les patrons transverses (à connaître avant de toucher au code)

Cinq mécanismes reviennent partout. Les comprendre évite 90 % des surprises.

### a. `App.editionModule` — le contrat d'édition
Aucun consommateur ne branche `if (App.edition === "sr5")`. Il lit une propriété
ou appelle une méthode sur `App.editionModule` (le module de l'édition active).
Contrat commun : `id`, `label`, `badgeLabel`, `formOptions`, `generate(opts)`,
`recalc(pnj)`, plus des propriétés lues au besoin (`conditionMonitor`,
`combatModel`, `matrixModel`, `actionBudget`, `creation`, `foundryExport`,
`printSheet`…). **Toute propriété qu'un consommateur lit doit exister dans les
quatre modules** (valeur neutre si l'édition n'est pas concernée).

Attention au revers de cette règle : **« valeur neutre » ne doit jamais vouloir dire
« valeur qui efface une règle »**. Quand la forme commune ne peut exister qu'en
écrasant ce qui distingue les éditions, c'est le contrat qu'il faut élargir, pas
la règle qu'il faut aplatir. Contrevenant connu : `conditionMonitor.gauge()`
renvoie `{filled, total}` (« accesseur neutre — jamais de forme de moniteur ici »),
mais `anarchy2.gauge()` doit additionner des paliers hétérogènes (2 légères +
1 grave + 1 incapacitante → total 4) pour s'y conformer. La barre du tracker
(`js/widgets/play/encounterrenderer.js:297`) classe donc par nombre de blessures
là où le livre classe par gravité : une blessure grave y paraît moins alarmante
que deux légères. Le correctif n'est pas dans `gauge()`, il est dans le contrat —
un descripteur que chaque édition remplit (échelle, ou paliers nommés). Cf.
CONTRIBUTING.md, « Un accesseur neutre qui efface une règle est un bug de contrat ».

### b. `Collection.create(config)` — les collections persistées
`Shadows` (PNJ), `ContactsBook` (contacts), `Servers` (serveurs) et `Characters`
(PJ) sont **une instance de `Collection`** chacun. Le socle gère persistance,
groupes, filtre, rendu sidebar + grille, délégation. Le contrôleur ne porte que
ce qui est propre au domaine, passé en config (clés Storage, ids DOM, libellés,
rendu de carte).
> Une seule implémentation : on l'étend, on n'en crée pas de copie.

### c. `Object.assign` — les fichiers compagnons
Un domaine trop gros pour un fichier se découpe **par couche fonctionnelle**, et
les morceaux se greffent sur l'objet principal par `Object.assign`, en se
chargeant *après* lui : `CardRenderer` + ses corps par édition, `EditionSR5` +
`.foundry`/`.print`. C'est pour ça que l'ordre de chargement est séquentiel
(§7) : le compagnon exige que la base existe déjà.

### d. `ContentModal` / délégation d'événements — zéro `onclick`
Les interactions ne sont **jamais** câblées par `onclick=` dans le HTML. Un
écouteur global lit des attributs `data-action` / `data-*`. Aucun nom d'objet
n'est figé dans le HTML, donc renommer un objet ne casse pas les gabarits.

### e. `App.context` — orientation Campagne › Run › Scène
Une **seule vérité** du contexte courant (`{ dossier, scene }`), persistée et lue
par toutes les surfaces (fil d'Ariane, sélecteur, perche « Reprendre »). Les
trois échelles se *dérivent* de la chaîne de parents `Dossiers`, jamais stockées
séparément.

---

## 5. Deux flux typiques, de bout en bout

**Générer un PNJ**
```
Gen (controller)  lit le formulaire (MultiSelect, ProfCategories)
   → App.editionModule.generate(opts)      [couche 3, produit l'objet PNJ]
       ↳ Coherence, LoadoutEngine, Content, Flavor, BonusEngine  [couche 2]
   → Gen.pool (mémoire)
   → CardRenderer.render(pnj)               [couche 4, HTML + data-*]
   → « Sauvegarder » → Shadows → Collection → Storage   [persistance]
```

**Lancer une réserve depuis une carte**
```
clic sur [data-roll] dans la carte
   → DiceRoller (délégation globale)        [couche 4]
   → Dice.computeRoll(...)                  [couche 2, calcul pur]
   → overlay d'animation + DiceLog.record()
```

---

## 6. Persistance & versionnage — les trois nombres à ne pas confondre

| Nom | Détenu par | Ce qu'il versionne | Quand il bouge |
|---|---|---|---|
| **Époque de stockage** (`v2` du préfixe) | `storage.js` | Le *namespace* des clés | Quasi jamais (reset total incompatible). |
| **`schemaVersion`** | `storage.js` | La *forme* des valeurs JSON | À chaque évolution de contenu persisté ; migrations en chaîne ordonnée. |
| **`App.VERSION`** (semver) | `app.js` | La *release* visible utilisateur | MINOR = capacité neuve (+ CHANGELOG + visite) ; PATCH = correctif ; MAJOR = rupture. |

Il n'y a **pas de quatrième nombre** : le cache-bust `?v=NN` et son outillage
(`tools/bump_version.py`) ont été retirés en juillet 2026. Le cache est géré par
les en-têtes HTTP de GitHub Pages (`max-age=600` + `ETag`) : un fichier modifié
se propage seul en ≤ 10 min, aucun geste avant de committer. En dev local,
`python -m http.server` n'envoie aucun en-tête de cache → **Ctrl+Shift+R** après
édition.

Détail complet dans [CONTRIBUTING.md](CONTRIBUTING.md) §§ « Versionner les
schémas » et « Cache (plus de `?v=`) ».

### Le paquet exporté (`Backup`) — contrat gelé

Le `.json` téléchargé par « Exporter » (lu par « Importer ») est un **contrat
implicite avec l'extérieur** : plusieurs meneurs le versionnent eux-mêmes
(git, NAS) ou en scriptent le tri — casser sa forme en silence casse leur
outillage (constat de terrain). Forme
figée par `Backup.build()` (`js/controllers/backup.js`) :

```json
{
  "format": "shadowherds-backup",
  "version": 1,
  "schemaVersion": 13,
  "exportedAt": "2026-07-19T12:00:00.000Z",
  "app": "ShadowHerds",
  "data": {
    "sr5": { "shadows_all": [ /* … */ ], "dossiers": [ /* … */ ] },
    "sr6": { "…": "…" }
  }
}
```

**Enveloppe** (à ne pas confondre avec les trois nombres du tableau
ci-dessus, qui versionnent le `localStorage` — ceux-ci versionnent le
*paquet exporté*) :
- `format` — littéral fixe `"shadowherds-backup"`. `validate()` refuse un
  fichier qui le porte avec une autre valeur ; un fichier qui ne le porte
  **pas du tout** est accepté (paquet antérieur à l'ajout du champ).
- `version` — version de l'**enveloppe** (les 6 clés de premier niveau
  elles-mêmes), `Backup.VERSION`. N'a jamais bougé depuis sa création et
  n'est **actuellement lu nulle part à l'import** (`validate()` ne le
  vérifie pas) — décoratif tant que la forme de l'enveloppe elle-même ne
  change pas. Ajouter une édition ou une clé dans `data` ne la fait **pas**
  bouger, seul un renommage/retrait de `format`/`schemaVersion`/
  `exportedAt`/`app`/`data` le justifierait.
- `schemaVersion` — copie de `Storage.SCHEMA_VERSION` au moment de l'export.
  Gouverne la migration de `data` à l'import (`Backup._migrate`) :
  `Storage.migrerPaquet` lui applique la même chaîne qu'au profil local, sur une
  copie en mémoire (1.258.1). Un paquet plus récent que l'app qui importe est
  **refusé**, jamais ingéré à l'aveugle (`validate()`).
- `data` — objet clé par **édition** (`sr5`/`sr6`/`anarchy2`/`anarchy1`),
  éditions vides omises. Chaque bucket ne contient que les clés de
  `Backup.KEYS` (16 aujourd'hui) : `shadows_all`/`characters_all`/
  `contacts_all`/`servers_all`/`entity_relations`/`entity_factions`/
  `dossiers`/`encounter_by_dossier`/`notebooks`/`gen_runs`/`scenarios`/
  `campaign_events`/`campaign_projects`/`places`/`scenario_templates`/`encounter_current`. Champs additifs de la 1.245.0, sans
  migration : `faits[]` (dans la scène), `etapes[]` (idem, 1.246.0 : étapes de trame jouées là), `pnj.destin` (sort posé au débrief), `pnj.leviers` (1.247.0 : `craint`, `cache`, `cede`), arête `avis` dans `entity_relations` (idem),
  `faction.campagne` (racine pour laquelle elle est née), `topos.projet` / `factionId` / `factionNom`
  (1.248.0 : run né du projet d'une faction), `topos.contrat` / `topos.affaire` (1.254.0 : forme en
  tête de `js/rules/affaire.js`), `trame.reponses` (1.255.0 : `{ refuse, double, pris }`, texte du MJ).

**Ce qui n'est jamais dans le paquet, vérifié par inventaire des clés
`Storage` par édition** :
- Réglages d'appareil (globaux, `sr_pnj_v2_global_*`) — `dicePrefs`, config
  synchro, `tour_seen*`, `schemaVersion` lui-même : par conception, l'export
  ne porte que des données de campagne, jamais des préférences locales.
- Scratch/éphémère par édition, exclusion volontaire : `gen_pool` (pool du
  générateur, PNJ pas encore rangés), `chargen_draft` (brouillon de création
  PJ en cours), `characters_team` (référence "mon équipe" au Hub),
  `threat_reserve` (réserve de Menace, Anarchy 1), `context` (position de
  navigation Campagne/Run/Scène — redevient trivial à retrouver au premier
  clic, contrairement aux clés ci-dessus).

**`encounter_current` — cas particulier, ajoutée pour couvrir la reprise
d'une scène en cours sur un autre appareil** (ordinateur → téléphone,
demande utilisateur explicite) : c'est un **singleton** par édition (un
seul combat vivant à la fois), pas une collection — la fusion "ajoute ce
qui manque" des autres clés n'a pas de sens ici, un combat ne se
*fusionne* pas avec un autre. Règle retenue dans `Fusion.unir` : la scène
importée **remplace** la locale **seulement si la locale est vierge**
(aucun combattant engagé, y compris jamais initialisée) — protège le
combat en cours sur l'appareil qui importe ; **écraser un combat déjà
engagé exige le mode "Remplacer tout"**, en connaissance de cause (c'est le
seul mode qui l'a toujours fait, sans distinction).

**Règle de gel, pour toute évolution future** : ajouter une clé à
`Backup.KEYS` est **additif** — rétro-compatible, un vieil importeur ignore
simplement une clé qu'il ne connaît pas (`replace` comme `Fusion.unir`
itèrent sur `this.KEYS`, jamais sur les clés du paquet reçu). Changer la
**forme** d'une clé déjà publiée doit passer par un incrément de
`Storage.SCHEMA_VERSION` (chaîne de migrations, ci-dessus), qui sert aussi à
l'import : un `up()` ne touche que le stockage qu'on lui passe.
Ne jamais muter silencieusement le contenu d'une clé déjà exportée.

**Réunir deux versions** (`Fusion.unir`) : une liste s'unit par `id`, et ce qui diffère est d'abord
nommé (`Fusion.ecarts`) pour que le meneur choisisse ; `entity_relations` rapproche aussi deux liens de même
nature entre les mêmes personnes ; `encounter_by_dossier` garde la version d'ici si le dossier est déjà
présent ; deux carnets différents se suivent dans le même texte ; `encounter_current`, voir ci-dessus.
Un job, une trame ou un lieu délié par une suppression ici retrouve son dossier si la fusion le ramène.

---

## 7. Chargement : initial vs différé

Tout n'est pas chargé au démarrage. L'écran de choix d'édition n'a besoin ni des
modules d'édition ni du gros catalogue de créatures (~280 Ko + 238 Ko) :

- **Chargé par `index.html`** au boot : tout le socle, les règles, les widgets,
  les contrôleurs.
- **Chargé à la sélection d'édition** (`App._loadEditionAssets`, qui injecte des
  `<script type="module">`) : le thème CSS de l'édition, son module principal +
  compagnons (`_EDITION_JS`/`_EDITION_CSS`), et `creatures.js` (`_COMMON_JS`).

> ⚠️ **`creatures.js` n'est pas dans `index.html`** : le chercher là échoue. Il
> est listé dans `App._COMMON_JS`.
>
> ⚠️ **Ne JAMAIS `import`er statiquement `Creatures` ni un `EditionX`** depuis un
> fichier chargé au boot : l'import statique ramènerait ces ~518 Ko dans le
> chargement initial et annulerait tout le bénéfice du différé. Ces deux-là se
> lisent en global (`window.Creatures` / `window.EditionX`, posés par le module
> à son arrivée), toujours depuis une méthode appelée *après* la sélection
> d'édition — jamais à l'évaluation d'un module. C'est la seule entorse assumée
> à la règle « importe ce que tu utilises », et elle est intentionnelle.

### Hors ligne (`sw.js`)

`sw.js` garde une copie complète de l'app. **En ligne, tout vient du réseau** ;
la copie ne sert que sans lui, ou si la page ne répond pas en 4 s. Elle est
écrite d'un bloc (tout ou rien) et remplacée quand un fichier change.

- **Après tout ajout, retrait ou modification de fichier :**
  `python3 outils/hors_ligne.py`. `--verifier` échoue si `sw.js` est en retard.
  La publication relance l'outil : un oubli ne peut pas atteindre les joueurs.
- **Désactiver pour soi :** Réglages › Hors ligne. Retire le service worker et
  la copie, jamais les données.
- **Désactiver pour tout le monde :** ne pas supprimer `sw.js` (les navigateurs
  garderaient l'ancien). Remplacer son contenu par :

  ```js
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (e) => e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("shadowherds-app-")) await caches.delete(k);
    await self.registration.unregister();
  })()));
  ```

  puis retirer l'appel `Offline.init` de `js/app.js` et l'étape `hors_ligne.py`
  du déploiement.

---

## 8. Pièges de navigation (les exceptions à connaître)

- **`creatures.js` absent d'`index.html`** (chargé en différé, §7).
- **`ui.js` (`UI`) est un ancien fourre-tout** en cours de dégraissage
  (l'invocation d'esprits en a déjà été extraite vers `SummonPanel`). N'y rien
  rajouter ; extraire vers un domaine nommé.
- **Fichiers logiques les plus lourds** (hors data pure) :
  `cardrenderer.js`, `encounter.js`, `editmodal.js` — candidats à un découpage
  par couche si on les rouvre en profondeur.
- **Fichiers volumineux = data, pas logique** : `anarchy2.js`, `content.js`,
  `creatures.js`, `sr5.js`, `sr6.js` sont surtout des tables de jeu ; leur
  taille est normale.

---

## 9. Où vivent les autres artefacts

| Quoi | Où |
|---|---|
| Règles d'architecture (doctrine) | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Changelog public (capacités livrées) | [CHANGELOG.md](CHANGELOG.md) |
| Présentation utilisateur | [README.md](README.md) |
| Système de design (tokens, carte, panneau, modale, états) | [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — **la référence avant d'écrire du CSS** |
| Structure (grilles, composants, transitions) | `css/base/*.css` — **un fichier = le nom du module JS qu'il habille** (voir ci-dessous) |
| Habillage par édition (couleurs, typo) | `css/theme-*.css` (tokens `:root` surchargés par `[data-edition]`) |
| Outils de build | **aucun** — pas de bundler, pas de script de version, rien à lancer avant un commit |
| Doctrine perso Claude↔utilisateur | `CLAUDE.md`, `CODIR.md` (gitignorés) |

### La règle de nommage du CSS

**Un fichier de `css/base/` porte le nom du module JS qu'il habille.**
`diceroller.js` → `diceroller.css`. À défaut de propriétaire unique, le nom du
composant (`contact-form.css`, partagé par trois modules) ou de la zone
(`foundation.css`, `responsive.css`, `print.css`).

**Un nom composite est interdit** : `a-et-b.css` est l'aveu d'un fourre-tout.
Le dossier en a compté quatre (`backup-contactgen`, `journal-matrix`,
`topbar-dice-quick`, `settings-misc`) ; pour styler le tracker d'intrusion, rien
ne disait d'ouvrir `journal-matrix.css`. La taille, elle, n'est pas un défaut :
`combat-tracker.css` fait 1778 lignes et son nom dit vrai.

Deux pièges, appris en rangeant :

- **L'ordre des `<link>` est load-bearing.** À spécificité égale, le dernier
  déclaré gagne — et une cascade cassée ne produit *aucune* erreur console,
  contrairement à un import JS. En déplaçant des règles entre fichiers, vérifier
  qu'aucun sélecteur concurrent ne vit entre l'ancien et le nouveau rang. Deux
  ordres sont aujourd'hui délibérés et commentés dans `index.html` :
  `dicelog` avant `notepad` (en-tête partagé), `palette` avant `mentions`
  (`#mentions-box` réutilise `.palette-row`).
- **En dev local, le cache ment.** `python -m http.server` n'envoie aucun
  en-tête ; un fichier *modifié* est resservi périmé alors qu'un fichier *neuf*
  arrive frais — de quoi conclure à une régression qui n'existe pas, ou à un
  succès qui n'en est pas un. Ctrl+Shift+R, ou changer de port.

---

## 10. Les ponts `window.X` — dette résiduelle assumée

Chaque module se termine encore par une ligne du type :

```js
// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.CardRenderer = CardRenderer;
```

Ces **96 ponts** datent de la migration : ils rendaient un module visible depuis
les scripts classiques pas encore convertis. **Il n'y a plus aucun script
classique** — ils ne servent donc plus qu'à deux choses :

1. les rares références en global nu que les `import` n'ont pas remplacées ;
2. le confort de console (taper `CardRenderer.` dans les devtools).

Les retirer est possible mais demande de vérifier, module par module, que chaque
référence croisée passe bien par un `import` — un travail de fourmi à faire
tranquillement, pas un préalable. **Deux ponts restent de toute façon
volontaires** : `App` (§1) et `Debug`. Ne pas en ajouter de nouveau : un
nouveau fichier `import`e ce dont il a besoin.

---

*Cette carte décrit l'état du code au moment de sa rédaction. Quand un fichier
change de domaine, se scinde ou fusionne, mettre à jour la table de la couche
concernée (§3) — c'est la seule section qui périme.*
