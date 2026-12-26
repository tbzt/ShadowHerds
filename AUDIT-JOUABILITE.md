# Audit de jouabilité — ShadowHerds 1.258.0

26 décembre 2026. « Patch » signale un défaut corrigé dans la version 1.258.1.

**Verdict.** On peut mener une campagne de bout en bout : les quinze parcours aboutissent. Aucun défaut
n'empêche de jouer. Deux touchent aux données : une vieille sauvegarde importée reste à moitié
convertie, et l'export refuse une campagne qui n'a encore ni PNJ ni run.

## 1. Problèmes bloquants

| | Défaut | Fichiers | |
|---|---|---|---|
| B1 | **Vieille sauvegarde importée sans conversion.** Selon son âge, les liens de contact, les notes des contacts et le rattachement du run au dossier disparaissent de l'écran. Rien ne les convertit ensuite. | `backup.js`, `storage.js` | Patch |
| B2 | **Export refusé** (« Rien à exporter ») pour une campagne qui n'a que ses PJ et ses lieux. | `backup.js` | Patch |

## 2. Problèmes importants

| | Défaut | Fichiers | |
|---|---|---|---|
| I1 | **Paie fausse au débriefing.** « 12 000 ¥ par runner, dont 3 000 d'avance » préremplit 120 003 000 ¥. | `debrief.js` | Patch |
| I2 | **Arnaques qui coûtent plus qu'elles ne rapportent** : 2 282 tirages sur 3 499 pour une équipe de quatre. La somme se calcule désormais sur la paie. | `intrigues.js`, `affaire.js` | Patch |
| I3 | **Run supprimé ici, ramené par une fusion** : il revient sans son job ni ses scènes. | `fusion.js` | Patch |
| I4 | **Modèles de scènes du MJ** absents de l'export et de la synchro. | `backup.js`, `fusion.js` | Patch |
| I5 | **Vider un texte de la page du run** est définitif, sauf pour un indice. | `runpage.js`, `rungen.js` | Patch |
| I6 | **PNJ renommé** : l'ancien nom restait dans le contrat, l'intrigue, les indices et les scènes. | `rungen.js`, `editmodal.js` | Fait (1.258.2) |
| I7 | **Adversaires qui ne négocient pas** : intrigues de trêve ou d'accord proposées à tort. | `affaire.js` | Fait (1.258.2) |
| I8 | **Paies élevées** : médiane de 59 500 ¥ par runner, jusqu'à 200 000 ¥. C'est votre choix de campagne, je n'y touche pas. | `toposcatalog.js` | À décider |

## 3. Améliorations de confort

Dans le patch :

- « Et ensuite ? » montre le choix d'une décision, au lieu de « Personne de prévu ».
- La paie et le client s'affichent dans « Notes et infos » pendant le rendez-vous.
- « Étape » et « horloge » disparaissent des textes qui les employaient encore.
- La bulle d'accueil ne décrit plus d'anciens boutons (scène, sauvegarde).
- « 1 faction a des projets en cours » s'affichait alors qu'elle n'en avait aucun.
- Plus de garde ou de client de 16 ans parmi les PNJ de l'intrigue.
- « Chez la frontière Salish-Shidhe » devient « chez les gardes-frontières ».

Fait en 1.258.2 : « Et ensuite ? » au pied du combat (il existait déjà dans « Notes et infos », contrairement à ce que
j'avais écrit), repérage sans garde dans les nouveaux runs, astuce fermée au changement d'écran, ⟳ annulable.

Restent :

- Une fois clos, le run s'ouvre encore sur « Préparation » et un grand « Jouer » (`play.js`).
- « Sur place » liste l'opposition sans dire le rôle de chacun (`runpage.js`).
- Un PNJ supprimé laisse son identifiant dans l'indice, qui perd « Interroger X » (`scenariostore.js`).
- Les noms de PJ saisis avant le choix du job se perdent si on quitte la page (`play.js`).

## 4. Tests manquants

Ajoutés par le patch (4) : lecture de la paie, somme des arnaques, conversion d'un vieux paquet, fusion
après suppression. Un test existant échouait par hasard sur « possè**de le** » ; il est corrigé.

Manquent encore :

- export, effacement, import : même contenu ;
- suppression puis annulation d'un run et d'une campagne ;
- copie d'une campagne, puis « Changer de job » dans la copie ;
- un parcours complet au navigateur, du choix du job au débriefing ;
- Safari, iPad et Firefox, jamais vérifiés ;
- **`tests/` est ignoré par git** : les tests n'existent que sur cette machine et rien ne les lance
  avant la publication.

## 5. Corrections nécessaires, dans l'ordre

1. **Fait en 1.258.1** : B1, B2, I1 à I5, une partie de I6.
2. **Fait en 1.258.2** : I7.
3. **Fait en 1.258.2** : I6.
4. **Fait en 1.258.2** pour la scène ; restent les quatre gênes listées au point 3.
5. Suivre `tests/` dans git.

## 6. Ce qui marche très bien, à ne pas dégrader

- Un geste entre le choix du job et un run complet.
- La page du run : courte, modifiable en place, « Jouer » toujours visible.
- Le texte en cours de frappe survit à un changement d'écran.
- L'écran social : veut, cache, croit, cède si.
- La scène qui s'ouvre avec les bonnes personnes, et ↶.
- « Document » fermé par défaut : les joueurs ne reçoivent que ce qui est ouvert.
- Le débriefing rempli d'après le jeu, annulable d'un bloc.
- Suppression annulable, copie indépendante, export et import fidèles, fusion répétable sans doublon.
- Les intrigues elles-mêmes.

---

## A. Les quinze parcours

| Parcours | Résultat | Ce qui gêne |
|---|---|---|
| Première utilisation | Réussi | Bulle d'accueil périmée |
| Campagne et équipe | Réussi | Noms des PJ perdus si on quitte |
| Choix d'un job | Réussi | Paies élevées |
| Lecture du run | Réussi | Opposition sans rôles |
| Modifier contrat et intrigue | Réussi | Pas d'annulation, anciens noms |
| PNJ, indices, scènes | Réussi | ⟳ écrase le texte de l'intrigue |
| Première scène | Réussi | Paie absente des notes |
| Scène sociale | Réussi | Rien de notable |
| Investigation | Réussi | S'ouvre sur un garde à qui parler |
| Passage au combat | Réussi | Rien depuis la 1.258.2 |
| Documents aux joueurs | Réussi | Rien de notable |
| Événements et connaissances | Réussi | Rien de notable |
| Débriefing | Réussi, paie à vérifier | I1 |
| Évolution de la campagne | Réussi | Phrase fausse sur les projets |
| Run suivant | Réussi | Astuce restée à l'écran |

## B. Les vingt intrigues

Méthode : lecture des vingt textes, 64 000 tirages contrôlés par script, un run joué jusqu'au débriefing.
Je n'ai pas joué les vingt à une table.

| Critère | Résultat |
|---|---|
| Une intrigue pour chaque job | Oui, sur tous les tirages |
| Les vingt sortent | Oui, de 0,6 % (deux clients) à 16 % (client menacé) |
| Pas de répétition dans une campagne | Oui, tant qu'il reste une intrigue compatible |
| Quatre indices, dans deux scènes au moins | Oui |
| Vérité trouvable sans l'un des indices | Oui, une réserve |
| Contrat, vérité, mobiles et suites d'accord | Oui, sauf I2 et I7 |

| Intrigue | Avis |
|---|---|
| La cible ne veut pas partir ; Le client veut faire taire un témoin ; L'équipe sert de diversion | Jouables. On parle à la cible avant d'être entré là où elle est gardée : au MJ de dire comment. |
| La victime a écrit les menaces | Jouable, la plus fragile : les deux preuves décisives sont dans la même scène. |
| Le client dit vrai, mais des innocents en pâtiront | Jouable. « Le client » même pour une cliente (patch). |
| La cible est ruinée ; La cible se fait déjà escroquer | Jouables, sommes à revoir (patch). |
| Deux clients pour un contrat ; Le client est le coupable ; Il y a quelqu'un dans le caisson ; L'objet est un faux ; Une autre équipe attend dehors ; Le client a commandé l'attaque ; Le gardien est dans le coup ; L'adversaire attend l'équipe ; Le client n'ose pas dire qu'il est menacé ; Le client travaille pour l'autre camp ; Quelqu'un a vendu la mèche ; La cible est innocente ; L'équipe arrive trop tard | Jouables sans réserve propre. |

## C. La page du run

Au téléphone (375 px) : 362 mots, environ trois écrans, aucun défilement horizontal, « Jouer » toujours
visible. **Je recommande de garder son organisation** : contrat, intrigue, indices, PNJ, opposition,
conséquences. Deux ajustements suffisent : le rôle à côté de chaque adversaire, et le débriefing en
premier quand le run est clos. Le privé et le public sont bien séparés : tout est au MJ, sauf ce qu'on
ouvre dans « Document ».

## D. Continuité des données

| Essai | Résultat |
|---|---|
| Supprimer un run, annuler | Tout revient |
| Supprimer un PNJ | Scènes, liens et factions nettoyés ; reste l'indice |
| Copier une campagne, changer le job de la copie | L'original ne bouge pas |
| Exporter, effacer, importer | Identique |
| Fusionner deux fois la même version | Aucun doublon |
| Fusionner après une suppression | I3 |
| Importer une vieille sauvegarde | B1 |
| Contrat modifié avant la première scène | La scène suit |
| Deux appareils réels par Gist ou WebDAV | **Non testé** : code lu, seule la fusion a été essayée |

## E. Documentation

Mis à jour : `README.md` (parcours actuel, raccourcis, Menace en Anarchy 1), `ARCHITECTURE.md` (modules
de jeu, format d'export, fusion, dettes éteintes), `DESIGN-SYSTEM.md` (numéros en double, menu, mots),
`CONTRIBUTING.md` (quatre chemins ; fichier ignoré par git). `CHANGELOG.md` est à jour.

`CONTRIBUTING.md` et `DESIGN-SYSTEM.md` citent trois documents `PLANS/…` que je n'ai pas trouvés sur le
Bureau. J'ai laissé ces renvois.
