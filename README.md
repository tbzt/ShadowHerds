# Shadow Herds

**Assistant de meneur de jeu pour Shadowrun — prépare le run, tient la scène, garde la mémoire de la campagne.**

Application web à page unique, **100 % locale** : aucun serveur, aucune dépendance externe, aucune donnée transmise. Tout tourne dans le navigateur et se range dans son `localStorage`. Pensée pour la table de jeu — ordinateur, tablette ou téléphone.

Après une première visite, l'app **s'ouvre aussi sans réseau**, dans les quatre éditions (réglable dans Réglages › Hors ligne).

→ [tbzt.github.io/ShadowHerds](https://tbzt.github.io/ShadowHerds)

Éditions prises en charge : **Shadowrun 5**, **Shadowrun 6**, **Anarchy 1re édition** et **Anarchy 2e édition** — quatre identités visuelles et quatre jeux de règles distincts, pas des variantes l'une de l'autre. L'édition se change à tout moment via le badge en haut à gauche ; chaque édition a ses propres règles, son thème visuel et son export.

---

## Fonctionnalités

### Préparer
- **Un job au choix.** On nomme la campagne et les PJ, l'app propose trois jobs. Le run est créé en entier : contrat, intrigue, indices, PNJ, opposition et scènes. « Page blanche » pour l'écrire soi-même.
- **Le run tient sur une page**, et chaque texte s'y modifie en place.
- **L'intrigue** : ce que dit le client, ce qui est vrai, ce que veut et cache chaque PNJ, quatre indices, et « Et s'ils… » quand l'équipe refuse, double le client ou se fait prendre.
- **PNJ** à l'unité ou en bande (attributs, compétences, armes, augmentations, équipement, façon d'être), **contacts**, **serveurs et CI**, véhicules, drones et esprits.
- **Personnages joueurs** par un assistant de création, dans les quatre éditions.

### Jouer
- **Scène sociale** : à qui on parle, ce qu'il veut, ce qu'il cache, ce qui le fait céder, et son avis sur l'équipe.
- **Combat** : initiative, passes (SR5), console de réaction, moniteurs, actions, course-poursuite.
- **Matrice** : CI, Score de Surveillance, marks (SR5), accès (SR6), DIEU (Anarchy).
- **« Et ensuite ? »** ouvre la scène suivante du run avec ses PNJ ; **↶** défait le dernier geste.
- **Lanceur de dés** et journal des jets ; sur une fiche, chaque réserve `⚄` se lance d'un clic.
- **Pour les joueurs** : briefing et documents, fermés par défaut, à montrer sur un second écran, à imprimer ou à enregistrer.
- **Réserve de Menace** (Anarchy 1re édition).

### Suivre la campagne
- **Débriefing** rempli d'après ce qui s'est joué : paie, karma, sort des PNJ, avis, conséquences.
- **Page de campagne** : ce que l'équipe sait, les événements, l'équipe, les runs.
- **Entre deux séances**, les factions font avancer leurs projets, et un run peut en naître.
- **Personnages** réunit PNJ, PJ, contacts et créations ; un run ou une campagne se copie et se supprime, avec annulation.

### Garder et partager
- **Sauvegarde** dans un fichier, fusion de deux versions élément par élément ; **synchro** facultative (Gist secret ou WebDAV/NAS), jamais activée par défaut.
- **Export Foundry VTT**, par fiche ou par dossier ; **impression** selon l'édition.
- **Raccourcis** : `Ctrl`/`⌘`+`K` pour rechercher, `R` pour les dés, `C` pour la scène, `J` pour le journal, `?` pour la liste complète.

---

## Lancer en local

Site statique : servez le dossier avec n'importe quel serveur HTTP.

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

---

## Mentions légales

Outil **non-officiel** de fans, sans but lucratif, à usage personnel pour les tables de jeu. *Shadowrun* est une marque de The Topps Company, Inc. ; droits d'édition Catalyst Game Labs ; version française Black Book Éditions. Aucune donnée n'est transmise — tout est stocké localement dans le navigateur.
