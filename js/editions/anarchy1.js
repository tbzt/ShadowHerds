"use strict";

/* ============================================================
   ÉDITION ANARCHY 1RE — Shadowrun Anarchy (1re édition)
   Sources : sran_01_anarchy_web_v1a.pdf (livre de base) +
   sran_03_anarchistes_web_v0.pdf (Anarchistes).

   Anarchy 1re ≈ un SR5 simplifié : 6 attributs (dont Chance), deux
   moniteurs P/E numériques, score de Défense, compétences en pool
   indice+attribut, Matrice à jets de dés, Essence, tiers Dangerosité.
   PAS de Réduction de Risque ni de seuils 2L/1G/1I (ça, c'est la V2) —
   d'où usesRiskPanel:false, qui fait retomber le module sur les chemins
   « SR » des gates de Phase 1 (deux moniteurs, hasAttrs Matrice, etc.).

   Module complet (Lots 1-8 du plan d'implémentation) : statBlocks/generate
   (21 archétypes), Matrice V1 (GLACE à dés, 9 types), esprits (6 types ×
   3 puissances), créatures (15), esprits mentors. Restent en catalogue
   pur (saisie ultérieure, hors scope générateur) : détail des sorts/Atouts
   au-delà des statBlocks, prétirés, contenu Anarchistes étendu (créatures
   détaillées, métavariantes) — cf. plan §6.

   Doit être chargé APRÈS js/editions/sr5.js dans index.html.
   ============================================================ */
import { Actor } from "../rules/actor.js";
import { BonusEngine } from "../rules/bonusengine.js";
import { Coherence } from "../rules/coherence.js";
import { Content } from "../rules/content.js";
import { Cyberdeck } from "../rules/cyberdeck.js";
import { Esoteric } from "../rules/esoteric.js";
import { Flavor } from "../rules/flavor.js";
import { ItemResolver } from "../rules/itemresolver.js";
import { Magic } from "../rules/magic.js";
import { Metavariants } from "../rules/metavariants.js";
import { Spirits } from "../catalogs/spirits.js";
import { Sprites } from "../catalogs/sprites.js";
import { Statuses } from "../rules/statuses.js";
import { Utils } from "../core/utils.js";
import { WeaponRoll } from "../rules/weaponroll.js";

export const EditionAnarchy1 = {
  id: "anarchy1",
  label: "Anarchy 1re",
  // Accent DA lu par le générateur de plan de lieu (MapGen) — liseré + objectif.
  mapAccent: "#3d9be0",
  // Fontes embarquées dans le briefing joueurs (css/briefing.css, `data-ed`).
  briefingFontes: ["inter-400", "share-tech-mono-400"],
  badgeLabel: "ANARCHY 1RE",
  isWip: false,
  useMetavariants: true,

  /* ---- Contrat commun édition ---- */
  attributes: ["FOR", "AGI", "VOL", "LOG", "CHA", "CHC"],
  /** Légende des symboles affichée dans l'Aide (?), lue par

  App._renderHelpLegend. V1 ≈ un SR5
      simplifié (cf. cardrenderer.anarchy1.js) mais SANS PRE ni PA sur les
      armes : weaponModel.accuracyLimit=false, et _resolveWeaponV1 ne pose
      que VD + portées (« Nom [VD XP, C OK · I −2] », imprimé au livre). */
  helpLegend: [
    {
      keys: "⚄ N",
      html: "Réserve de dés <strong>cliquable</strong> — un clic lance le test à N dés.",
    },
    {
      keys: "Init",
      html: "Initiative : score de base + dés d'initiative (ex. 8+2D6).",
    },
    {
      keys: "VD",
      html: "Valeur de Dégâts — <strong>P</strong> physique, <strong>E</strong> étourdissant (imprimée au livre, pas recalculée).",
    },
    {
      keys: "Portées",
      html: "<strong>C</strong> Courte · <strong>I</strong> Intermédiaire · <strong>L</strong> Longue — « OK » sans malus, sinon le malus de dés est indiqué (ex. « I −2 »).",
    },
  ],
  /** V1 n'a pas de panneau de Réduction de Risque (propre à Anarchy 2.0) :
      elle retombe sur les chemins « SR » des gates de Phase 1. */
  usesRiskPanel: false,
  /** Les points d'Anarchy (réserve MJ) réutilisent le panneau
      de réserve de menace existant — sémantique proche. */
  usesThreatReserve: true,
  /** Seconde chance via la Chance (CHC), comme en SR5 (p.58 V1). */
  rerollAction: {
    label: "Seconde chance",
    mode: "misses",
    blockedBy: "critGlitch",
    costAttr: "CHC",
  },
  /** Modèle de complication (sran_01 p.157) : Anarchy 1re n'a AUCUNE règle de
      complication de pool (« 1s > moitié » est purement SR5/SR6). Les
      complications viennent d'un DÉ D'IMPRÉVU opt-in (le plus souvent via un
      Point d'Anarchy) : 1 → complication, 5-6 → exploit ; un « dé de
      complication » (Atouts/Défauts) ne fait que des complications. `kind:
      "unpredictability"` dit à Dice.normalizeVerdict de neutraliser le verdict
      SR fantôme qu'hériterait computeRoll — un pool A1 ne produit jamais de
      complication. Le
      dé d'imprévu lui-même est motorisé au Lot B. */
  complicationModel: { kind: "unpredictability", glitchLabel: "Complication" },
  /** Option PRÉ-jet = DÉ D'IMPRÉVU (sran_01 p.157) : dépenser 1 Point
      d'Anarchy AVANT le jet pour ajouter un dé d'imprévu (1 → complication,
      5-6 → exploit). `reserve:"threat"` = le budget vient de la réserve de
      menace globale (les Points d'Anarchy y sont portés, cf. usesThreatReserve),
      pas d'un attribut de PNJ comme la Chance SR5. Miroir du contrat neutre
      preRollEdge, lu par DiceRoller.preRollEdgeOptions ; l'option `wild`
      route vers Dice.computeRoll({wild}) au lieu des dés d'Edge. Le « dé de
      complication » (Atouts/Défauts) reste hors périmètre (variante engine
      "complication" non exposée ici). */
  /** Aucun avantage ACHETABLE : cette édition ne vend pas de bonus de seuil
      avant le jet (contrat miroir d'Anarchy 2.0). Neutre documenté. */
  advantageCost: null,
  preRollEdge: {
    resourceLabel: "Points d'Anarchy",
    // Forme courte pour les affordances étroites (pastille de carte) — le nom
    // complet déborderait à côté d'une pastille de réserve.
    resourceShort: "Anarchy",
    /** Anarchy 1re est la seule édition à porter DEUX budgets pré-jet, décrits
        sur la même page (p.152) : la réserve du meneur et la Chance de fiche.
        Rien au livre n'interdit de les dépenser sur un même test — décision
        d'arbitrage 2026-08-31 : le panneau autorise le cumul. */
    multiSpend: true,
    options: [
      {
        id: "wild",
        wild: "imprevu",
        label: "Dé d'imprévu",
        cost: 1,
        from: "threat",
        hint: "1 Point d'Anarchy · +1 dé — 1 = complication, 5-6 = exploit",
      },
      /** Chance PRÉ-jet (p.152) : « en dépensant un point de Chance avant de
          lancer les dés, chaque dé est un succès sur un résultat de 4, 5 ou
          6 ». Ce n'est pas un ajout de dés mais un SEUIL — d'où `hitOn: 4`,
          la forme déjà retenue par Dice.computeAnarchyRoll pour l'avantage.
          À distinguer de `rerollAction` (« Seconde chance »), qui est la
          dépense APRÈS le jet et vit déjà sur le même attribut. */
      {
        id: "chancePreRoll",
        label: "Chance avant le jet",
        cost: 1,
        from: "attr:CHC",
        resourceLabel: "Chance",
        hitOn: 4,
        hint: "1 Chance · chaque dé réussit sur 4, 5 ou 6",
      },
    ],
  },
  /* ---- Action magique : Anarchy n'a pas de Drain chiffré →
     tout neutre. MagicAction ne déclenche rien (spellSkill/conjureSkill null). ---- */
  spellUsesForce: false,
  spellSkill: null,
  conjureSkill: null,
  spellDrainValue() {
    return 0;
  },
  conjureDrainValue() {
    return 0;
  },
  spiritResistPool() {
    return 0;
  },
  /** Neutre : Anarchy 1re n'a pas de MAG/conversion Physique-Étourdissant
      documentée pour le Drain (`drainResist` reste toujours null en V1). */
  drainDamageType() {
    return "stun";
  },
  /** Neutre : pas de Drain chiffré à appliquer en V1 (cf. drainDamageType). */
  applyDrainDamage() {},
  ratingBadge: {
    field: "tier",
    label: "Dangerosité",
    options: ["Figurant", "Sbire", "Antagoniste", "Pro", "Terreur"],
  },
  /** Initiative V1 : base = max(AGI, LOG), 2D6 (pas de passes
      d'initiative — combat narratif). */
  initiativeFor(pnj) {
    const attrs = pnj.attrs || {};
    return { base: Math.max(attrs.AGI || 0, attrs.LOG || 0), dice: 2 };
  },
  /** Combat narratif : pas d'action d'interruption chiffrée ni de Défense
      totale motorisée (contrat neutre → null, lu à l'aveugle par le tracker). */
  fullDefenseFor() {
    return null;
  },
  /** ÉTATS (lot E2) — ⚠ arbitrage utilisateur du 2026-07-27 : le garde-fou
      « investissement sur Anarchy 1 : maintenance seule » est LEVÉ pour ce
      chantier, A1 tourne comme les autres éditions.

      Anarchy 1 n'a pas de chapitre d'états, mais il a une ÉCHELLE de sortie de
      combat que l'app ne modélisait qu'au premier cran : `isDestroyed` dit
      « Sonné » et s'arrête là, alors que le livre continue jusqu'à la mort.

      Ce catalogue ne porte donc PAS « Sonné » — le moniteur le dit déjà, et le
      redoubler serait le doublon que le garde-fou (c) interdit. N'entrent que
      les crans SUIVANTS, que rien ne peut déduire des cases, et les conditions
      environnementales durables.

      `unit: "narration"` — les durées d'Anarchy 1 se comptent en Narrations
      (« pendant 2 Narrations », « deux Narrations de plus »), pas en rounds.
      ⚠ Mourant est un COMPTE À REBOURS : l'app rappelle le test, elle ne le
      résout pas et ne tue personne toute seule (R4 + « informer, jamais
      décider »). La difficulté qui monte d'un cran par Tour reste au MJ. */
  statusModel: {
    unit: "narration",
    catalog: [
      { key: "assomme", name: "Assommé", levels: 0, quick: true, page: "p.157",
        lines: [
          "Aucune action possible",
          "Plus de Narration ET plus de dépense de points d'Anarchy",
          "Survient quand un personnage déjà Sonné subit de nouveaux dommages",
        ] },
      // Le SEUL état du projet dont la difficulté MONTE avec le temps : « très
      // facile (4 dés) au premier Tour, +1 niveau de difficulté à chaque Tour ».
      // `ages: true` fait compter les Tours écoulés depuis la pose ; `escalates`
      // dit que le seuil suit ce compteur. L'app annonce le cran courant — elle
      // ne lance pas le test et ne tue personne (R4).
      // ⚠ `escalates: 2` et non 1 — CORRIGÉ après relecture du livre. L'échelle
      // de difficulté d'Anarchy 1 (p.153) est une réserve d'opposition qui
      // monte de DEUX dés par cran : Triviale 4 · Facile 6 · Moyenne 8 ·
      // Difficile 10 · Très difficile 12. « Augmente d'un niveau de difficulté
      // à chaque Tour » donne donc 4 → 6 → 8 → 10 → 12. Un pas de 1 produisait
      // 4 → 5 → 6 → 7, des seuils qui n'existent nulle part dans le jeu.
      { key: "mourant", name: "Mourant", levels: 0, quick: true, page: "p.157",
        ages: true,
        roundTest: { when: "endOfRound", pool: ["FOR", "VOL"], threshold: 4, escalates: 2 },
        lines: [
          "Test Force + Volonté à la FIN DE CHAQUE TOUR (sans malus de blessure)",
          "Difficulté triviale (4 dés) au premier Tour, +1 cran (soit +2 dés) par Tour",
          "Échec = mort · des soins font cesser l'état · la Chance est utilisable",
          "S'ajoute à Assommé quand les dommages physiques débordent",
        ] },
      // Les deux options de récupération p.157 : elles ÉCHANGENT la sortie de
      // combat contre un malus durable, et ce malus n'était noté nulle part.
      // AUTO-APPLIQUÉS — les deux seuls états d'Anarchy 1 qui passent la porte
      // d'E3, et ils la passent sans discussion : le livre écrit « un
      // modificateur supplémentaire de −1 dé pour TOUS ses tests » (p.157),
      // sans réserve ni condition. C'est mot pour mot le critère qui motorise
      // Confus et Fatigué en SR6 — et la valeur existe déjà dans l'app
      // (`Utils.dicePenalty`, où le malus de blessure d'A1 entre déjà).
      { key: "desoriente", name: "Désorienté", levels: 0, quick: true, page: "p.157",
        until: "narration", globalDice: { flat: 1 },
        lines: [
          "−1 dé à tous les tests pendant 2 Narrations",
          "Option « Donnez-moi juste une minute » : restaure une case au lieu d'être Assommé",
        ] },
      { key: "douleurs", name: "Douleurs persistantes", levels: 0, page: "p.157",
        globalDice: { flat: 1 },
        lines: [
          "−1 dé à tous les tests jusqu'à la fin de la mission",
          "Option « Ça va pas guérir tout de suite » : stabilise un Mourant",
        ] },
      // Conditions environnementales optionnelles (p.168) — les seuls dommages
      // du jeu qui CONTINUENT après le contact.
      { key: "acide", name: "Acide", levels: 0, quick: true, page: "p.168",
        lines: [
          "2 cases de dommages à l'Armure, ou 1 case physique une fois l'Armure pleine",
          "Dure tant que le contact dure, PUIS deux Narrations de plus",
          "Règle optionnelle — à valider avec la table",
        ] },
      { key: "feu", name: "En feu", levels: 0, quick: true, page: "p.168",
        lines: [
          "2 cases de dommages à l'Armure, ou 1 case physique une fois l'Armure pleine",
          "Dure tant que le contact dure, PUIS deux Narrations de plus",
          "Règle optionnelle — à valider avec la table",
        ] },
      // AJOUTÉ après relecture — la troisième condition de la même section
      // p.168, jumelle des deux ci-dessus et absente du catalogue : « Entrer en
      // contact avec un froid extrême ou un courant électrique cause 1 case de
      // dommages physique et 1 case de dommages étourdissants par Narration
      // (ignorant l'armure dans les deux cas). Les dommages cessent de
      // s'accumuler immédiatement une fois le contact terminé. » Elle s'arrête
      // AVEC le contact, là où l'acide et le feu courent deux Narrations de
      // plus — d'où l'absence d'`until` ici : c'est le MJ qui coupe.
      { key: "froid", name: "Froid ou électricité", levels: 0, quick: true, page: "p.168",
        lines: [
          "1 case physique ET 1 case étourdissante par Narration, armure ignorée",
          "S'arrête dès que le contact cesse (pas de rémanence)",
          "Une décharge puissante peut sonner le personnage — arbitrage MJ",
          "Règle optionnelle — à valider avec la table",
        ] },
    ],
  },
  /** Spec d'un combattant CI lancé dans l'initiative. Comme Anarchy 2,
      combat narratif → jeton sans init chiffrée. */
  icCombatant(ic) {
    return { name: ic.label, narrative: true };
  },
  /** LIMITE D'ATTAQUES (lot G4) — c'est le NOM que le livre donne à sa
      section, p.155, et c'est la formulation la plus nette des quatre
      éditions : « Un personnage ne peut effectuer qu'UNE ACTION OFFENSIVE
      durant sa Narration. »

      ⚠ « Offensive » est plus large que « attaque avec une arme » — le livre le
      définit lui-même : « toutes les actions qui blessent, endommagent ou
      pénalisent volontairement et directement une autre cible (PNJ, créatures,
      drones, esprits, etc.) ». Lancer un sort d'effet (p.158) et engager un
      cybercombat (p.161) y renvoient explicitement. D'où `broad`, que le rappel
      affiche : l'app ne SAIT pas reconnaître ces gestes-là, elle peut au moins
      dire au MJ où la règle s'applique.

      `counted: false` — et c'est la raison de fond : Anarchy n'a pas de
      catalogue d'actions (`actionModel` absent), donc rien à quoi accrocher un
      compteur, et ses armes passent par le panneau de RISQUE, qui ne débite
      pas. Compter serait mentir sur la moitié des gestes concernés. Le cockpit
      affiche donc la RÈGLE et son exception, jamais un décompte qu'il ne peut
      pas tenir — même discipline que les états `halts`, annoncés et jamais
      appliqués.

      `buys` — « les différents types d'augmentation de réflexes, qu'il s'agisse
      de cyberware, bioware, sort, pouvoir d'adepte ou autres, sont l'exception
      notable à cette règle, car ils permettent au personnage de bénéficier
      d'une action offensive supplémentaire ». */
  attackLimit: {
    n: 1,
    scope: "narration",
    scopeLabel: "sa Narration",
    page: "p.155",
    counted: false,
    why: "un personnage ne peut effectuer qu'une action offensive durant sa Narration",
    broad:
      "est offensive toute action qui blesse, endommage ou pénalise volontairement une autre cible — y compris lancer un sort d'effet ou engager un cybercombat",
    buys:
      "une augmentation de réflexes (cyberware, bioware, sort ou pouvoir d'adepte) en accorde une seconde",
  },
  /** CONTRESORT (lot G4) — ⚠ RÈGLE OPTIONNELLE en Anarchy 1re : elle vit dans
      l'encart « Chasseurs de mana — Règles optionnelles de magie », pas dans le
      corps des règles. On la propose quand même, source citée : c'est le même
      arbitrage qu'au lot E1, où les cinq états des suppléments sont entrés avec
      leur provenance plutôt que d'être masqués. Le MJ voit d'où ça vient et
      tranche.

      Deux usages, comme partout — et le second est le plus dépaysant des quatre
      éditions : il ne se paie pas en action mais en POINT D'ANARCHY, et il ne
      protège pas le magicien mais un tiers.

      `null` si le PNJ n'a pas Sorcellerie : sans la compétence, pas de test. */
  counterspellFor(pnj) {
    if (!pnj || pnj._adhoc) return null;
    const sorc = (pnj.skills || []).find((s) => s && /sorcellerie/i.test(s.name || ""));
    if (!sorc) return null;
    // Réserve Anarchy = compétence + attribut, comme partout dans cette édition
    // (cf. la zone Capacités des cartes). Le livre nomme la Volonté.
    const pool = (Number(sorc.val) || 0) + (Actor.attr(pnj, "VOL") || 0);
    return {
      label: "Contresort",
      skill: "Sorcellerie",
      page: "p.158 (règle optionnelle)",
      optional: true,
      actionKey: null,
      cost: "une action offensive — ou un point d'Anarchy pour s'interposer",
      uses: [
        {
          key: "effet",
          label: "Contrer un sort d'effet",
          pool,
          roll: "Sorcellerie + Volonté",
          vs: "Sorcellerie + Volonté du magicien qui maintient le sort",
          note: "Compte comme l'action offensive de la Narration. En cas de réussite, le sort est dissipé",
        },
        {
          key: "interposer",
          label: "S'interposer (sort de combat)",
          pool,
          roll: "Sorcellerie + Volonté",
          vs: "les succès servent à la cible pour résister",
          note: "Coûte UN POINT D'ANARCHY, pas l'action. La cible originelle peut utiliser ses propres succès ou ceux du magicien — et c'est toujours elle qui subit les effets du sort",
        },
      ],
    };
  },
  /** Budget d'actions par narration (vérifié p.155) — 1 action + déplacement
      gratuit. Atouts (Réflexes câblés) et points d'Anarchy ajoutent des actions :
      au MJ d'incrémenter. */
  actionBudget() {
    return [{ key: "action", label: "Action", total: 1 }];
  },
  /** narrative:true — combat sans initiative chiffrée ni ordre figé (le livre
      A1 gère l'ordre par la narration). Le tracker bascule en mode dépouillé
      (pool de jetons qu'on éteint), cf. EncounterRenderer._rowNarrative. */
  /** threatReserve : miroir de la Réserve de menace (badge topbar visible
      aussi en A1, cf. CSS `[data-edition^="anarchy"]`) dans l'en-tête du
      cockpit — même source (DiceRoller._threat), pas d'état doublé. */
  combatModel: {
    rerollEachRound: false,
    passDecrement: 0,
    narrative: true,
    threatReserve: true,
    hasSoak: false,
    hasFullDefense: false,
  },

  /* ========================================================
     DÉPLACEMENT À PIED (lot P7) — Anarchy 1re

     Même vide assumé qu'en Anarchy 2.0 : le livre compte en PORTÉES et en
     Narrations, pas en mètres. Sa seule règle de déplacement chiffrée
     concerne les véhicules (« de portée longue jusqu'à intermédiaire ou
     courte en une seule Narration »), et elle vit déjà dans `chaseModel`.
     ======================================================== */
  movementModel: {
    narrative: true,
    note: "Anarchy compte en portées, pas en mètres : franchir un cran coûte une Narration.",
  },

  /* ========================================================
     COURSE-POURSUITE (moteur ⇉) — Anarchy 1re, p. 166-167.

     Le livre n'a **aucun système dédié** : il a des portées de combat, une
     règle de déplacement (« un véhicule peut se rapprocher de portée longue
     jusqu'à intermédiaire ou courte d'un personnage à pied en une seule
     Narration »), et des manœuvres risquées dont le MJ fixe la difficulté.
     Le contrat porte donc surtout des VIDES — et la piste les montre au
     lieu de recopier le régime SR6.
     ======================================================== */
  chaseModel: {
    glyph: "⇉",
    defaultTerrain: "vehicule",
    terrains: {
      pied: { label: "À pied", unruled: true, testLabel: "Athlétisme + FOR (narration)" },
      vehicule: { label: "En véhicule", testLabel: "Véhicules terrestres / divers + AGI" },
    },
    /** Les trois portées d'Anarchy 1re, telles que le livre les nomme.

        `cross` : le nombre de DÉPLACEMENTS pour franchir l'écart avec la
        bande suivante vers l'extérieur — « passer de portée courte à
        intermédiaire, ou inversement, nécessite un Déplacement ; passer de
        portée intermédiaire à longue, et inversement, nécessite TROIS
        Déplacements » (p. 156). Un Déplacement par Narration, donc un écart
        de 3 dure trois tours.

        Le chiffre était dans le livre et nulle part dans le code : la piste
        franchissait tout d'un tap. Même donnée, même mécanisme et même clé
        qu'Anarchy 2.0 (`Chase.crossCost` porte l'écart sur la bande la plus
        proche de l'ancre), au prix près — 1 / 3 ici, 1 / 2 / 3 là-bas. */
    lanes: [
      { key: "courte", label: "Courte", cross: 1, hint: { all: "portée d'épée à quelques mètres · 1 Déplacement depuis Intermédiaire" } },
      { key: "intermediaire", label: "Intermédiaire", cross: 3, hint: { all: "au-delà, jusqu'à la portée d'une arme de poing · 3 Déplacements depuis Longue" } },
      { key: "longue", label: "Longue", hint: { all: "hors de portée d'une arme de poing" } },
    ],
    /** Aucun environnement au livre : c'est le MJ qui fixe la difficulté
        d'une manœuvre. La barre le dira — un environnement inventé
        changerait la difficulté d'une table sans que le livre le demande. */
    envs: [],
    /** La **Mobilité** est une règle OPTIONNELLE du livre (encart « Être la
        machine ») : elle regroupe vitesse, maniabilité et accélération en un
        modificateur de pilotage. Décision du chantier : on l'affiche, avec
        sa mention — une table qui ne l'emploie pas lit un chiffre de plus,
        une table qui l'emploie n'a plus à le chercher. */
    attr(envKey, terrain) {
      // La Mobilité est une caractéristique d'ENGIN : à pied elle n'a pas
      // d'objet, et l'afficher sur un coureur était faux (`Chase.attrSpec`
      // passait déjà `terrain`, ce modèle ne le lisait pas). À pied, le livre
      // apparie Athlétisme + Agilité, ce que dit déjà
      // `terrains.pied.testLabel`. `unruled` reste : Anarchy ne chiffre pas
      // la poursuite à pied, on cesse seulement de réclamer au MJ un chiffre
      // déjà présent sur la fiche.
      // ⚠ FORCE, pas Agilité — rectifié le 2026-09-05, vérifié au livre :
      // p. 63, la rubrique « FORCE » est suivie de « Athlétisme : course,
      // escalade, natation, saut ». Le catalogue du projet le disait déjà
      // (`skillcatalog.js`, anarchy1 : « Athlétisme » → FOR) ; ce module le
      // contredisait tout seul.
      if (terrain === "pied")
        return { short: "FOR", label: "Force", meaning: "attribut du test" };
      return { short: "MOB", label: "Mobilité", meaning: "modificateur de pilotage", optional: true };
    },
    attrValue(pnj, { terrain, ride } = {}) {
      if (terrain === "pied") {
        // FOR : Athlétisme est rangé sous Force (p. 63). Cf. `attr` ci-dessus.
        const v = typeof Actor !== "undefined" ? Actor.attr(pnj, "FOR") : null;
        return Number.isFinite(v) && v > 0 ? v : undefined;
      }
      const liste = (typeof Vehicles !== "undefined" && pnj && Vehicles.linkedTo(pnj.id)) || [];
      // La monture DÉCLARÉE sur la piste (lot P6) d'abord — elle seule sait
      // qu'on a sauté dans un engin qui n'appartient à personne ; le véhicule
      // déployé depuis l'équipement en repli.
      const veh = ride || liste.find((v) => v.deployed) || liste[0];
      const v = veh && veh.stats && veh.stats.mobilite;
      return Number.isFinite(v) ? v : undefined;
    },
    threshold() {
      return null; // difficulté fixée par le MJ (table des difficultés)
    },
    testPool(pnj, { terrain } = {}) {
      const skills = (pnj && pnj.skills) || [];
      const rank = (re) => {
        const s = skills.find((k) => k && re.test(k.name || ""));
        return s ? Number(s.rank != null ? s.rank : s.val) || 0 : null;
      };
      const attr = (k) => (typeof Actor !== "undefined" ? Actor.attr(pnj, k) : 0) || 0;
      // ⚠ Ancré : ce livre a « Armes de véhicules » (Agilité, compétence de
      // COMBAT) à côté de « Véhicules terrestres » et « Véhicules divers »
      // (conduite). Le filtre non ancré prenait la première et faisait
      // conduire avec la réserve du mitrailleur.
      const r = rank(terrain === "pied" ? /^athl/i : /^véhicules?\b/i);
      if (r == null) return null;
      // Athlétisme relève de la Force dans ce livre (p. 63) ; les compétences
      // de véhicule, elles, restent appariées à l'Agilité.
      return terrain === "pied"
        ? { pool: r + attr("FOR"), label: "Athlétisme + FOR" }
        : { pool: r + attr("AGI"), label: "Véhicules + AGI" };
    },
    round: {
      test: null,
      onSuccess: null,
      onSkip: null,
      /** `onSuccess: null` — RECTIFIÉ le 2026-09-04, vérifié au livre.
          Cette clé portait `1`, en face d'un `test: null` : il n'y a aucun
          test de ronde en Anarchy 1re, donc aucune réussite à convertir. Le
          livre est même explicite dans l'autre sens (p. 166) : « la conduite
          ou le pilotage normal, comme changer de vitesse ou de PORTÉE, ne
          nécessite pas de lancer les dés, une simple narration suffit ».

          Le déplacement s'y compte en DÉPLACEMENTS (p. 156) — un par
          Narration, un cran entre courte et intermédiaire, TROIS entre
          intermédiaire et longue —, ce que porte désormais `lanes[].cross`.
          D'où `via: "cross"`, le même mécanisme qu'Anarchy 2.0 : deux livres
          qui comptent en Narrations, une seule implémentation.

          La `note` reste : c'est l'exception du livre, et elle ne vaut
          qu'envers un PIÉTON — « entre véhicules, les règles de déplacement
          normales s'appliquent ». Elle n'est pas motorisée : la piste ne
          demande pas encore qui est à pied en face. */
      move: {
        onSuccess: null, freeDirection: true, targetMoves: true, via: "cross",
        note: "Un véhicule gagne longue → intermédiaire ou courte sur un personnage À PIED en une seule Narration (p. 166) ; entre véhicules, le compte normal s'applique",
      },
    },
    edge: { compare: false, chasePool: false, roles: null },
    variants: [],
    /** Un seul mode : ce livre ne décrit ni course ni filature comme
        variantes de la course-poursuite. La rangée de modes disparaît
        d'elle-même — on n'importe pas les variantes de SR6. */
    /** `combatRound` : la ronde de poursuite EST la ronde de la scène. Ce
        livre n'a pas d'initiative chiffrée (`combatModel.narrative`) — il a
        quand même des RONDES, et « Round suivant » y rallume tout le monde.
        Pas d'ordre du tour ne veut pas dire pas de ronde : la piste suit donc
        la même, comme partout ailleurs.
        (Cette clé était d'abord notée « sans effet ici », au motif que
        `setMotor` retirait le moteur Combat dès qu'une poursuite s'ouvrait.
        Le lot B a supprimé ce retrait — un combat qui devient une poursuite
        pour une partie de l'équipe reste un combat pour l'autre — et la clé a
        pris son plein effet.) */
    modes: { poursuite: { label: "Poursuite", counter: "Round", next: "Round suivant", combatRound: true } },
    outcomes: {
      poursuite: {
        caught: { label: "Rattrapé", cond: { all: "à portée courte — le combat rapproché devient possible" } },
        lost: { label: "Semé", cond: { all: "narratif : le MJ tranche (accident : 6 cases physiques)" } },
      },
    },
  },
  /** Disposition de combat (Vague D) : Anarchy 1 n'a PAS de règle de combativité
      imprimée (seulement « Dangerosité », niveaux de dés) → morale toujours null
      (pas de drapeau « devrait fuir »). Seul « hors de combat » (moniteur
      physique plein) est signalé. */
  combatDisposition(pnj) {
    return { down: this.conditionMonitor.isDestroyed(pnj), morale: null };
  },
  /** 3 puissances par esprit V1 (mineur/normal/majeur), valeur numérique
      0/1/2 — même domaine que `generate()` (`opts.tier ?? 1`, clampé 0-2,
      anarchy1.js:382). Table réelle des esprits : Lot 6.
      ⚠ Corrigé 2026-07-17 : rendait des chaînes nues (`["mineur", …]`) au
      lieu de `{value, label}` comme les 3 autres éditions — le
      destructuring silencieux dans summonpanel.js produisait des boutons
      vides (`data-power="undefined"`). */
  summonPower: {
    field: "tier",
    label: "Puissance",
    steps: () =>
      ["Mineur", "Normal", "Majeur"].map((label, i) => ({ value: i, label })),
  },
  skillModel: { shape: "simple", valRange: [0, 6], hasGroups: false },
  /** Même contrat que sr5.js. L'attitude du PNJ compte (p.149), sans valeur au
      livre : le meneur choisit dans une fourchette. 0 est la valeur neutre. */
  avisMod() {
    return 0;
  },
  /** Ce que ce personnage LANCE dans une scène sociale — même contrat que les
      trois autres éditions (`{ pools, skills, limit }`, cf. sr5.js).
      Anarchy 1re : deux tests d'attributs de la liste p.149 — Estimer les
      intentions (Charisme + Charisme) et Résister à l'intimidation (Charisme
      + Volonté) ; les compétences de Charisme p.62, moins Animaux (domptage,
      monte : pas un échange entre personnes). Ni Sang-froid nommé ni limite. */
  socialBlock(pnj) {
    const cha = Actor.attr(pnj, "CHA") || 0;
    const vol = Actor.attr(pnj, "VOL") || 0;
    return {
      pools: [
        {
          key: null,
          label: "Estimer les intentions",
          value: cha + cha,
          title: "Estimer les intentions : Charisme + Charisme",
        },
        {
          key: null,
          label: "Résister à l'intimidation",
          value: cha + vol,
          title: "Résister à l'intimidation : Charisme + Volonté",
        },
      ],
      skills: ["Comédie", "Étiquette", "Intimidation", "Négociation"],
      limit: null,
    };
  },
  /** Le nombre porté par une puce de compétence Anarchy EST la réserve
      lancée (convention de l'app : les PNJ sont notés en réserves 0-6 et le
      panneau de risque les prend telles quelles) — aucun attribut ne s'y
      ajoute, donc rien à substituer. Déclaré pour que la carte n'ait pas à
      deviner l'édition. */
  skillAttr() {
    return null;
  },
  hasEdges: true,
  /** Les drogues de combat V1 sont un Atout, pas un équipement catalogué
      comme en V2 — pas de correspondance universelle nécessaire ici. */
  drugModel: { matchAll: false },

  /** Bloc « mécanique de table » du PJ léger. Pas
      d'initiative chiffrée en A1 (narrative:true, ci-dessus) ni de règle de
      combativité imprimée (cf. combatDisposition ci-dessus) → aucun champ
      numérique à demander au joueur, seulement les moniteurs (mêmes champs
      physMon/stunMon que les PNJ complets A1, cf. conditionMonitor). */
  /** Anarchy (1re éd.) n'a pas de réputation chiffrée : valeur neutre `[]`
      (contrat commun — une propriété asymétrique forcerait un branchement
      d'édition chez le consommateur). Le suivi de campagne reste possible via
      les nuyens, le Karma et les compteurs libres (cf. Campaign). */
  reputationTracks: [],

  pcTableBlock: {
    fields: [],
    monitorKind: "double",
  },
  /* ---- Moniteurs & combat ----
     Deux moniteurs numériques P/E, comme en SR5, mais taille
     dérivée de FOR/VOL (pas CON/VOL) : phys = 8 + ⌈FOR/2⌉,
     étourd. = 8 + ⌈VOL/2⌉. Malus : −1 dé par ligne de 3 cases remplies
     (cumul phys+étourd.), non réglable (contrairement au woundMod SR5/SR6). */
  /** Neutre : Anarchy n'a pas la règle SR5/SR6 du −2 dés par effet maintenu
      (les effets persistants s'y gèrent en fiction, pas en malus chiffré). */
  sustainMalus() {
    return 0;
  },
  /** Malus de dés dû aux ÉTATS posés — jumeau de `sustainMalus`, et il ne vaut
      PAS 0 en Anarchy 1, contrairement à ce que le commentaire d'origine de
      `Utils.statusMalus` supposait (« aucun en Anarchy, qui passe par
      l'avantage/désavantage »). C'est vrai d'Anarchy 2, dont toute la
      modulation est l'avantage/désavantage ; Anarchy 1, lui, module en DÉS,
      exactement comme SR5/SR6 — son propre malus de blessure est un « −1 dé
      cumulatif » (p.156). Désorienté et Douleurs persistantes disent « −1 dé
      pour tous ses tests » : sans ce contrat, les deux étaient affichés et
      jamais retranchés. */
  statusMalus(pnj) {
    return Statuses.globalDiceMalus(pnj);
  },
  /** Présence en scène (CODIR D10, 2026-09-04) : `{ astral, vr }`. Anarchy
      ne détaille pas l'interface neurale : c'est l'équipement (cyberdeck,
      console de rigger) ou le rôle (decker, rigger, technomancien) qui dit
      « joue en RV ». Astral = Éveillé (Magie, sorts ou pouvoirs). */
  presenceModes(pnj) {
    const gear = [...(pnj.equip || []), ...(pnj.augs || [])].map((i) => ItemResolver.itemStr(i)).join(" ");
    const role = `${pnj.archetype || ""} ${pnj.role || ""}`;
    const awakened =
      (Actor.attr(pnj, "MAG") || 0) > 0 || !!(pnj.spells && pnj.spells.length) || !!(pnj.powers && pnj.powers.length);
    const vr =
      !!pnj.cyberdeck ||
      (Actor.attr(pnj, "RES") || 0) > 0 ||
      /cyberdeck|datajack|électrodes|electrodes|module sim|console de rigger|\bRCC\b/i.test(gear) ||
      /decker|rigger|technomanc|hacker/i.test(role);
    return { astral: awakened, vr };
  },
  conditionMonitor: {
    model: "double physique+étourdissement, cases = 8 + FOR|VOL /2",
    fields: { primary: "physMon" },
    /** p.156, « Lignes de dommages » : « chaque fois qu'une ligne est remplie,
        sur le moniteur physique OU étourdissant, le personnage subit
        immédiatement un modificateur cumulatif de -1 dé […] Les modificateurs
        des moniteurs physique et étourdissant se cumulent. » → par piste puis
        somme (cf. Utils.woundMalusTracks), jamais sur le total.
        Pas de Compensateur de dommages en Anarchy 1 → aucun stock à répartir.
        NON MODÉLISÉ : la même règle ajoute AUSSI un dé de complication par
        ligne pleine (« remplacer un dé par un dé de complication »). */
    woundMalus(pnj) {
      return Utils.woundMalusTracks(pnj.physFilled, pnj.stunFilled, 3, 0);
    },
    spiritMonitor: null,
    /** Drones V1 = Blindage/Résistance/Mobilité/Autopilote,
        pas de seuils comme en V2. */
    vehicleFields: "total",
    isDestroyed(entity) {
      // Sprite = entité matricielle : moniteur `matFilled`/`matrixMonitor`
      // (universel, cf. Utils.matrixDestroyed), jamais le moniteur chair.
      if (entity.type === "sprite") return Utils.matrixDestroyed(entity);
      if (entity.type === "vehicle")
        return (
          (entity.monTotal || 0) > 0 &&
          (entity.monFilled || 0) >= entity.monTotal
        );
      return (
        (entity.physMon || 0) > 0 && (entity.physFilled || 0) >= entity.physMon
      );
    },
    /** Mise hors de combat immédiate (Vague C) : remplit le moniteur physique
        (ou total pour un véhicule, matriciel pour un sprite). Réversible par
        _resetMonitors (✚). */
    knockOut(entity) {
      if (entity.type === "sprite") Utils.matrixKnockOut(entity);
      else if (entity.type === "vehicle") entity.monFilled = entity.monTotal || 0;
      else entity.physFilled = entity.physMon || 0;
    },
    /** Descripteur de moniteur pour les jauges (barre fine + cases spectateur).
        Forme ÉCHELLE (`Utils.ladderGauge`) : physique + étourdissement cumulés
        (comme SR5). `null` si pas de moniteur. */
    gauge(entity) {
      if (entity.type === "sprite") return Utils.matrixGauge(entity);
      if (entity.type === "vehicle")
        return Utils.ladderGauge(entity.monFilled || 0, entity.monTotal || 0);
      return Utils.ladderGauge(
        (entity.physFilled || 0) + (entity.stunFilled || 0),
        (entity.physMon || 0) + (entity.stunMon || 0),
      );
    },
    /** Résultat NET de dégâts appliqué au moniteur (comme SR5, deux
        pistes Physique/Étourdissant, défaut Physique). */
    applyDamage(entity, n, opts) {
      const amount = Math.max(0, n || 0);
      const type = opts && opts.type === "stun" ? "stun" : "phys";
      const field = type === "stun" ? "stunFilled" : "physFilled";
      const max = type === "stun" ? entity.stunMon : entity.physMon;
      const before = entity[field] || 0;
      entity[field] = Utils.clamp(before + amount, 0, max ?? 99);
      return { field, applied: entity[field] - before };
    },
    damageUI() {
      return {
        kind: "numeric",
        chips: [1, 2, 3, 5],
        hasType: true,
        defaultType: "phys",
      };
    },
  },

  /* ---- Armes ---- Pas de RR, spécialisation = +2 dés (comme SR5). Pool
     d'attaque = compétence + attribut lié. Catalogue V1 réel : Lot 3. */
  weaponModel: {
    smartlinkBonus: null,
    accuracyLimit: false,
    specMechanic: "diceBonus",
    source: "equip",
  },

  /* Ordre d'affichage des armes sur la carte (léger → lourd), lu par
     `weaponCategoryRank`. Ce sont les clés d'`equipPools` : aucune
     nouvelle taxonomie, juste l'ordre où le catalogue les déclare déjà
     (`armesCorpsACorps` commence même déjà par « Mains nues »). */
  _WEAPON_CATEGORY_ORDER: ["armesCorpsACorps", "armesProjectiles", "armesFeu", "armesLourdes"],

  /** Rang de tri d'une arme pour l'affichage carte (Mains nues → mêlée →
      armes à feu → lourd). Plus petit = affiché plus tôt. Match direct
      dans `equipPools` ; repli par famille de combat pour un nom hors
      catalogue (import, arme custom). */
  weaponCategoryRank(name) {
    if (WeaponRoll.isUnarmed(name)) return -1;
    for (let i = 0; i < this._WEAPON_CATEGORY_ORDER.length; i++) {
      const key = this._WEAPON_CATEGORY_ORDER[i];
      const idx = (this.equipPools[key] || []).indexOf(name);
      if (idx !== -1) return i * 1000 + idx;
    }
    const tail = this._WEAPON_CATEGORY_ORDER.length * 1000;
    const family = WeaponRoll.combatFamily(name, "anarchy1");
    return family === "melee" ? tail : tail + 100000;
  },

  /* ---- Catalogue d'équipement (armes/armures/gear, p.71-77) ----
     Même socle que SR5/SR6 : `equipPools` + `_equipLabels`, ItemResolver
     aplatit et résout (id "clé::index"). Armes = chaînes poussées dans
     `pnj.equip` (weaponModel.source: "equip", comme SR5). Les Atouts
     (cyberware/bioware/pouvoirs/sorts, fondus dans un système narratif
     unique en Anarchy) restent hors de ce catalogue — cf. `powerCatalog`
     `null` et `spellCatalog` séparé plus bas. */
  equipPools: {
    armesCorpsACorps: [
      "Mains nues [(FOR/2)E, courte]",
      "Armes courtes [(FOR/2+1)P, courte]",
      "Marques [(FOR/2+2)P, courte]",
      "Marques étourdissantes [7E, courte]",
      "Armes longues [(FOR/2+3)P, courte]",
    ],
    armesProjectiles: [
      "Armes de jet [(FOR/2+1)P, courte, -2 intermédiaire]",
      "Arcs [(FOR/2+1)P, -2 courte, OK intermédiaire, -2 longue]",
      "Arbalètes [5P, courte, -2 intermédiaire]",
      "Grenades [12P, courte/intermédiaire]",
      "Grenades étourdissantes [8E, courte/intermédiaire]",
    ],
    armesFeu: [
      "Tasers/Pistolets tranquillisants [6E, courte, -4 intermédiaire]",
      "Pistolets légers [5P, courte, -2 intermédiaire]",
      "Pistolets lourds [6P, courte, -2 intermédiaire]",
      "Pistolets mitrailleurs [5P, courte, -2 intermédiaire]",
      "Mitrailleuses [6P, courte/intermédiaire]",
      "Fusils d'assaut [8P, courte/intermédiaire, -2 longue]",
      "Fusils de précision [9P, -4 courte, -2 intermédiaire, OK longue]",
      "Shotguns [9P, courte, -2 intermédiaire]",
    ],
    armesLourdes: [
      "Mitrailleuses lourdes [8P, tous rangs]",
      "Canons/Lanceurs [12P, tous rangs]",
    ],
    armures: {
      legere: [
        "Armure légère [Armure 6, veste synthécuir/costume Actioner, +1 point de compétence]",
      ],
      moyenne: ["Armure moyenne [Armure 9, gilet/armure corporelle]"],
      lourde: [
        "Armure lourde [Armure 12, veste/armure corporelle, -1 point de compétence]",
      ],
    },
    // Cyberdecks (Anarchy 1re, p.68). Un seul attribut tracké = Firewall ;
    // les modèles nommés illustrent chaque palier. Le préfixe « Cyberdeck »
    // est requis pour que l'ajout configure aussi le deck mécanique
    // (Cyberdeck.setFromLine → parseLegacy, qui lit « FW N »).
    cyberdecks: [
      "Cyberdeck premier prix (FW 1) — ex. Erika MCD-1, Microdeck Summit",
      "Cyberdeck entrée de gamme (FW 2) — ex. Microtrónica Azteca 200, Hermes Chariot",
      "Cyberdeck de gamme intermédiaire (FW 3) — ex. Novatech Navigator, Renraku Tsurugi",
      "Cyberdeck haut de gamme (FW 3) — ex. Sony CIY-720",
    ],
    equipSpecial: [
      "Brouilleur de zone [bloque les communications, zone large]",
      "Commlink [device de communication]",
      "Contrat DocWagon [services médicaux d'urgence]",
      "Fausse licence [légalise un équipement]",
      "Faux SIN [identité synthétique]",
      "Générateur de bruit blanc [masque les conversations]",
      "Grenade fumigène [écran de fumée]",
      "Lunettes/Lentilles [lien visuel, vision thermographique, zoom optique]",
      "Lunettes de vision nocturne [ignore les modificateurs de vision]",
      "Mallette blindée [protège le matériel transporté]",
      "Matériel pour loge magique [pour sorciers]",
      "Médikit [soins basiques]",
      "Menottes métalliques ou plastique [entrave]",
      "Pied de biche [forçage]",
      "Sac de coursier [transport]",
      "Stim patch [soigne un personnage blessé]",
      "Trauma patch [stabilise un personnage]",
      "Kit de survie [ressources en milieu sauvage]",
      "Kit d'outillage [à préciser selon le métier]",
      "Kit d'effraction [bonus aux tests de crochetage]",
      "Combinaison caméléon [Armure 9, bonus Furtivité]",
      "Console de commande Rigger [contrôle de drones]",
    ],
    // Drogues et toxines (Anarchistes, p.76-79).
    drogues: [
      "Alcool [réduit douleur / mauvais en combat]",
      "Bliss (Extase) [tranquillisant, réduit douleur]",
      "Cram [alerter, paranoia, contrecoup]",
      "Deepweed [force perception astrale des Éveillés]",
      "Jazz [nervosité, hyperactivité, désorienation]",
      "Kamikaze [augmente capacités physiques/mentales]",
      "Long Cours [rester éveillé longtemps]",
      "Nitro [énergie, volatilité, augmente force]",
      "Novacoke [affable/alerte, humeur exécrable après]",
      "Psyché [+2 dés pour sortilèges/formes]",
      "Zen [Volonté +1, agit dernier]",
    ],
    toxines: [
      "Bêta-endgorphine [dommages 2E/tour, -1 dé]",
      "Gamma-Scopolamine [paralysie, sérum de vérité]",
      "Gaz lacrymogène [irrite yeux/peau, panique]",
      "Gaz Neuro-Stun [inconscience rapide ~30s]",
      "Gaz Neuro-Stun IX [dommages 3P/tour]",
      "Gaz vomitif [nausée persistante, -2 dés]",
      "Gaz Seven-7 [crampes/nausées, mortel haute dose]",
      "Leäl [amnésie 1-2 heures]",
      "Narcoject [sédatif sans effet secondaire]",
      "Narcsea [sédatif tranquillisant, -3 dés]",
    ],
  },
  _equipLabels: {
    armesCorpsACorps: "Corps à corps",
    armesProjectiles: "Armes de trait/jet",
    armesFeu: "Armes à feu",
    armesLourdes: "Armes lourdes",
    armures: "Armures",
    cyberdecks: "Cyberdecks",
    equipSpecial: "Équipement spécial",
    drogues: "Drogues",
    toxines: "Toxines",
  },
  equipCatalog() {
    return ItemResolver.flattenEquipPools(this.equipPools, this._equipLabels);
  },
  addCatalogItem(pnj, id) {
    ItemResolver.addEquipString(pnj, this.equipPools, id);
  },
  /** #66 : groupes métatype/métavariante pour le sélecteur d'édition PNJ
      (EditModal, `SingleSelect.create({groups})`), même source que le
      générateur (`Metavariants.pickerGroups`). */
  metaOptions() {
    return { groups: Metavariants.use("anarchy1").pickerGroups() };
  },
  /* Sorts : catalogue partagé (taxonomie commune aux 4 éditions), source
     unique dans Content. Ajout surchargé (pas de délégation directe) pour
     garder la forme enrichie {name,cat,niveau,desc,note} des sorts générés
     (cf. _enrichSpell), plutôt que l'objet brut de Content.spells.anarchy1. */
  spellCatalog() {
    return Content.spellCatalogFor(this.id);
  },
  addSpellItem(pnj, id) {
    pnj.spells = pnj.spells || [];
    pnj.spells.push(this._enrichSpell(id));
  },
  /* Formes complexes (T2 A1) : comme les sorts A1, ce sont des Atouts
     narratifs NON motorisés (pas de `technoFormSkill` → aucun jet, affichage
     seul, MagicAction ne déclenche rien). Le catalogue est partagé
     (Content.complexFormCatalogFor) ; `addComplexFormItem` générique côté
     Content suffit (pas de forme enrichie propre comme les sorts). Le champ
     `vt` porte ici le NIVEAU D'ATOUT (« 2/3/4 »…), affiché « Atout … ». */
  technoCostLabel: "Atout",
  complexFormCatalog() {
    return Content.complexFormCatalogFor(this.id);
  },
  /* Pas de pouvoirs d'adepte séparés en Anarchy (mécanique fondue dans les
     Atouts). */
  powerCatalog() {
    return null;
  },
  /* Métamagies/échos (P3/P4) : le catalogue A1 vient tout entier
     d'*Anarchistes* (cœur vide) — même patron délégué que les autres
     éditions, cf. esotericModel A1 pour le pourquoi. */
  metamagicCatalog(includeAntagonist = false) {
    return Content.metamagicCatalogFor(this.id, includeAntagonist);
  },
  addMetamagicItem(pnj, id) {
    Content.addMetamagicItem(pnj, this.id, id);
  },
  echoCatalog(includeAntagonist = false) {
    return Content.echoCatalogFor(this.id, includeAntagonist);
  },
  addEchoItem(pnj, id) {
    Content.addEchoItem(pnj, this.id, id);
  },

  /** Compilation de sprites (T3) : régime « anarchy1 » (3 paliers Mineur/
      Normal/Majeur, entité LOG-centrée, Firewall = Logique, moniteur
      9/10/11). Sprites._spawnAnarchy1 lit ce régime ; les données vivent
      dans le catalogue (Sprites.ANARCHY1_*). */
  spriteModel: {
    regime: "anarchy1",
    types: () => Sprites.ANARCHY1_TYPES,
    /** Palier de compilation (Mineur/Normal/Majeur), pas un Niveau chiffré. */
    compilePower: {
      field: "tier",
      label: "Palier",
      steps: () => ["Mineur", "Normal", "Majeur"].map((label, i) => ({ value: i, label })),
    },
    /** Décompilation (Anarchistes) — régime « dégâts » (≠ SR : pas de tâches en
        A1). Attaque façon cybercombat : Technomancie + Logique du décompilateur
        contre Logique + Logique du sprite (2 × LOG) ; victoire → (Logique du
        décompilateur) + succès excédentaires de cases de dommages sur le
        moniteur matriciel. Aucun Technodrain. La compilation A1 reste manuelle
        (pas de compileSkill), mais la décompilation est bien chiffrée au livre.
        `decompilePool` : A1 n'a pas de Résonance (resonanceAttr null) → réserve
        montée à la main (Technomancie + Logique), pas via Resonance.actionPool. */
    decompileSkill: "Technomancie",
    decompilePool(pnj) {
      const sk = (pnj.skills || []).find((s) => s && s.name === "Technomancie");
      const skillVal = sk ? Number(sk.val) || 0 : 0;
      return Math.max(0, skillVal + Actor.attr(pnj, "LOG") - Utils.dicePenalty(pnj, "anarchy1"));
    },
    decompileOppose: (sprite) => 2 * ((sprite.attrs && sprite.attrs.LOG) || sprite.firewall || 0),
    decompileEffect: "damage",
    decompileDamage: (pnj, netHits) => Actor.attr(pnj, "LOG") + Math.max(0, netHits),
    decompileFading: null,
  },

  /** Invocation d'esprits V1 (6 types × 3 puissances, statblocks
      §ESPRITS). `types`/`spawn` référencent Spirits en lazy (spirits.js
      charge après les modules d'édition, même pattern que sr5/anarchy2). */
  spiritModel: {
    canSummon: true,
    types: () => Spirits.ANARCHY1_TYPES,
    /** Esprit V1 : deux moniteurs P/E + Défense (comme un PNJ V1),
        Immunité aux armes normales −1/−3/−5 selon la puissance, un Atout
        élémentaire/naturel fixe (si le type en a un) + Atouts au choix
        (1/1/2 selon puissance, cf. statblocks §Esprits « patron »). */
    spawn(owner, typeKey, opts = {}) {
      const t = Spirits.ANARCHY1_TYPES[typeKey];
      if (!t) return null;
      const ti = Utils.clamp(opts.tier ?? 1, 0, 2); // 0 mineur / 1 normal / 2 majeur
      const tierLabel = ["Mineur", "Normal", "Majeur"][ti];
      const pick = (v) => (Array.isArray(v) ? v[ti] : v);

      const attrs = {};
      for (const [k, triple] of Object.entries(t.attrs))
        attrs[k] = pick(triple);
      attrs.ESS = 6;

      const immunite = [1, 3, 5][ti];
      const edgeChoices = [1, 1, 2][ti];
      const chosenEdges = [];
      if (t.edgeOptionsFor) {
        const shuffled = t.edgeOptionsFor(ti).sort(() => Math.random() - 0.5);
        chosenEdges.push(...shuffled.slice(0, edgeChoices));
      }
      const edges = [
        `Immunité aux armes normales (−${immunite} dégâts d'armes non magiques)`,
        "Matérialisation (peut se manifester dans le plan physique)",
        ...(t.fixedEdgeFor ? [t.fixedEdgeFor(ti)] : []),
        ...chosenEdges,
      ];

      const equip = [];
      if (t.fixedWeapon) {
        const w = t.fixedWeapon(ti, attrs);
        equip.push(`${w.name} [VD ${w.dmg}${w.dmgType}]`);
      }
      if (t.armor) equip.push(`Armure ${t.armor}`);

      const edition = owner ? owner.edition : opts.edition;
      const free = !owner;
      return {
        id: Utils.uid(),
        type: "spirit",
        edition,
        spiritType: typeKey,
        free,
        name: free ? `${t.label} libre` : t.label,
        ownerId: owner ? owner.id : null,
        ownerName: owner ? owner.name || "Invocateur" : null,
        tier: tierLabel,
        services: free ? 0 : Utils.clamp(opts.services ?? 3, 1, 12),
        servicesUsed: 0,
        meta: "Esprit",
        gender: "NB",
        archetype: `${t.label} (${tierLabel})`,
        attrs,
        defense: pick(t.defense),
        init: Math.max(attrs.AGI, attrs.LOG),
        initDice: 2,
        physMon: pick(t.physMon),
        stunMon: pick(t.stunMon),
        physFilled: 0,
        stunFilled: 0,
        skills: t.skills.map((s) => ({ ...s })),
        edges,
        chosenEdges,
        equip,
        armure: t.armor || 0,
        notes: "",
        deployed: true,
      };
    },
  },

  /** Créatures V1 (statblocks §CRÉATURES/ESPRITS INSECTES/DÉFRACTÉS) :
      hook lu par Creatures.spawn (js/catalogs/creatures.js), même patron
      que spiritModel.spawn — la table du catalogue (Creatures.ANARCHY1)
      est déjà au format V1 natif (attrs/skills/edges/weapons), ce hook
      se contente d'assembler l'objet PNJ standard. */
  creatureModel: {
    spawn(c) {
      return {
        id: Utils.uid(),
        type: "creature",
        edition: "anarchy1",
        creatureKey: c.label,
        name: c.label,
        meta: "Créature",
        gender: "",
        archetype: c.label,
        tier: c.tier || "Figurant",
        attrs: { ...c.attrs, ESS: c.essence != null ? c.essence : 6 },
        defense: c.attrs.AGI + c.attrs.LOG,
        init: Math.max(c.attrs.AGI, c.attrs.LOG),
        initDice: 2,
        physMon: c.physMon,
        stunMon: c.stunMon,
        physFilled: 0,
        stunFilled: 0,
        skills: c.skills.map((s) => ({ ...s })),
        edges: [...(c.edges || [])],
        chosenEdges: [],
        equip: [
          ...(c.weapons || []).map((w) => EditionAnarchy1._resolveWeaponV1(w)),
          ...(c.armor ? [`Armure ${c.armor}`] : []),
        ],
        armure: c.armor || 0,
        notes: "",
        lore: c.desc || "",
        habitat: c.habitat || [],
      };
    },
  },

  /** Drones V1 : Blindage/Résistance/Mobilité/Autopilote —
      pas de senseurs/autosoft distincts comme en SR5. */
  vehicleModel: {
    statFields: [
      ["autopilote", "Auto"],
      ["mobilite", "Mobi"],
      ["resistance", "Rés"],
      ["blindage", "Blind"],
    ],
    formExtraFields: [],
    pools(v) {
      const s = v.stats || {};
      return [
        {
          label: "Attaque",
          pool: s.autopilote || 0,
          title: "Autopilote",
          weaponOnly: true,
        },
        {
          label: "Défense",
          pool: (s.autopilote || 0) + (s.mobilite || 0),
          title: "Autopilote + Mobilité",
        },
        {
          label: "Encaissement",
          pool: (s.resistance || 0) + (s.blindage || 0),
          title: "Résistance + Blindage",
        },
      ];
    },
    initiative(v) {
      const p = (v.stats && v.stats.autopilote) || 0;
      return { base: p, dice: 2 };
    },
  },

  /* Régime Matrice V1 : le serveur lance un POOL DE
     DÉFENSE (4/6/8/10/12 dés selon le niveau de sécurité, +2 si sécurité
     physique) contre le Hacking du hacker ; les GLACE (9 types, effets
     cumulables) ont leur propre statblock à dés (FW 6 · LOG 5 · Défense 11
     · Hacking 8 · Pistage 8 · Moniteur M 11) et résolvent le cybercombat en
     Hacking+LOG vs LOG+Firewall, dégâts (LOG/2)E. hasAttrs:false (même
     famille « pool unique » qu'Anarchy 2.0, pas d'attributs ASDF SR5/SR6) —
     mais serverAttrs/thresholdsText restent propres à la V1 (jamais le
     texte anarchy2, cf. serverrenderer.js). Catalogues réels dans
     js/rules/matrix.js (IC.anarchy1, PROFILES.anarchy1, IC_POOLS.anarchy1). */
  matrixModel: {
    hasAttrs: false,
    indiceRange: [4, 12],
    profileKey: "anarchy1",
    // Anarchy 1re ne décrit pas le brickage d'appareil au texte — pas de
    // régime (ni moniteur, ni bascule). `null` explicite : Matrix.deviceBricking()
    // renvoie null → la section « Appareils matriciels » ne s'affiche jamais.
    deviceBricking: null,
    // R1d : jamais consultée (deviceBricking null coupe la section en amont)
    // — présente pour le contrat symétrique des 4 modules (CONTRIBUTING).
    connectedByCat: {},
    icMonitorSize() {
      return 11;
    },
    /** Statblock GLACE (sran_01 p.199-200) — réserves DÉJÀ sommées, à ne PAS
        ré-additionner : Attaque = Hacking 8 (soit 3 rangs + LOG 5), Défense = 11
        (soit LOG 5 + Firewall 6), Perception matricielle = LOG + LOG = 10.
        Valeurs FIXES (indépendantes de l'indice/sécurité du serveur). */
    icStatblock: { atk: 8, def: 11, per: 10 },
    /** Descripteur de combat d'une CI (Anarchy 1re), lu par le cockpit + les
        handlers de jet via Matrix.icCombat. Régime à DÉS mais statblock FIXE
        (ni succès fixes ∝ indice comme A2, ni ASDF comme SR). Modificateurs de
        type (p.200) : Tueuse = +2 dés en cybercombat (`ic.atkBonus`), Glace
        noire = dommages Physiques (`ic.dmg` = "3P"). Anarchy n'a AUCUN jet
        d'encaissement (soak → null) : seule la Défense opposée protège, le
        résiduel va droit au moniteur (p.156). */
    icCombat(kind, host, ic) {
      const sb = this.icStatblock;
      if (kind === "atk")
        return { roll: true, pool: sb.atk + ((ic && ic.atkBonus) || 0), limit: null, suffix: "cybercombat (Hacking)", dmg: (ic && ic.dmg) || "3E" };
      if (kind === "def") return { roll: true, pool: sb.def, limit: null, suffix: "défense (LOG + Firewall)" };
      if (kind === "per") return { roll: true, pool: sb.per, limit: null, suffix: "perception (LOG + LOG)" };
      return null;
    },
    maxActiveIC() {
      return Infinity;
    },
    profileRangeText(p) {
      return ` (${p.indice} dés)`;
    },
    monitorBoxLabel(n) {
      return `Case ${n}`;
    },
    monitorBoxSep() {
      return "";
    },
    firewallLabel: " (Firewall 6)",
    overwatchDelta() {
      return 0;
    },
    pickCount(indice, candLen) {
      return Utils.clamp(
        1 + Math.round(indice / 6) + Utils.randInt(-1, 1),
        1,
        candLen,
      );
    },
    icThresholdsText() {
      return null;
    },
    /** Badge de carte serveur : le pool de défense, pas
        d'Indice/Firewall séparés comme en Anarchy 2.0. */
    serverAttrs(srv) {
      return [{ label: "Pool de défense", value: srv.indice }];
    },
    /** Régime de test : Hacking du hacker vs pool de défense (mark par
        succès) ; cybercombat séparé, résolu par la GLACE elle-même. */
    thresholdsText(srv) {
      return `Hacking du hacker vs <b>${srv.indice}</b> dés de défense (succès = pose une mark) · Cybercombat GLACE : Hacking+LOG vs LOG+Firewall → dégâts (LOG/2)E`;
    },
    actionRoll() {
      return null;
    },
    convergenceText() {
      return null;
    },
    attrLimit() {
      return null;
    },
    /* Topologie externe (schéma d'architecture, lot A) — lue par
       Matrix.topology* / TopologyGen. Anarchy 1re : modèle le plus abstrait
       (l'indice EST le pool de défense) — chaîne minimale, entrée Matrice
       seule, pas d'arborescence ni d'imbrication dans le texte. */
    topology: {
      archetypes: [{ id: "chain", label: "Chaîne de serveurs" }],
      entryModes: [{ id: "matrix", label: "Matrice publique", glyph: "◎" }],
      targetLabel: "données",
      nodeBadge(srv) {
        return `Pool de défense ${srv.indice}`;
      },
    },
  },

  /* Régime cyberdeck Anarchy 1re (sran_01 p.62-65) —
     Firewall seul (pas d'ASDF) + relance de N échecs aux tests de Hacking
     (Erika 1 … Fairlight Excalibur 3). Pas de réallocation (Canon). */
  cyberdeckModel: {
    attrKeys: ["firewall"],
    reallocatable: false,
    hasReroll: true,
    hasBiofeedbackFilter: false,
    label: "Cyberdeck",
    /** Moniteurs des 3 decks catalogués (p.62-65) — Erika
        MCD-1 (FW1) 6 cases, Novatech Navigator (FW2) 9, Shiawase Cyber-5
        (FW3) 15. Pas de formule imprimée pour un Firewall hors de ces 3
        modèles : extrapolation linéaire documentée (6 + 3×(FW−1)) au-delà,
        à corriger si un futur decker sort de cette fourchette. */
    monitorSize(deck) {
      const table = { 1: 6, 2: 9, 3: 15 };
      const fw = (deck && deck.attrs && deck.attrs.firewall) || 1;
      return table[fw] ?? 6 + 3 * (fw - 1);
    },
    // Pas de catalogue `actions` (râtelier matriciel offensif) — décision
    // Canon. Le deck Anarchy 1re n'a qu'un Firewall (pas d'attribut Attaque
    // motorisé) et le livre ne décrit pas d'actions matricielles chiffrées côté
    // decker : Cyberdeck.catalog() renvoie donc [] et aucun bouton d'arsenal
    // n'est monté pour cette édition (absence volontaire, pas un oubli).
    /* Programmes matriciels (Anarchy 1re, p.68). Catalogués et sélectionnables
       (l'atout de deck en précise le nombre simultané), mais NON motorisés
       (`effect: null`) : A1 n'a ni actions matricielles chiffrées ni attribut
       de deck hors Firewall auquel rattacher un bonus de pool/VD. Leurs effets
       (bonus de dés en cybercombat/hors cybercombat, dégâts, moniteur, défense)
       n'ont pas de support mécanique côté decker dans cette édition. */
    programs: [
      { key: "agresseur", name: "Agresseur", page: 68, effect: null }, // +dés Hacking en cybercombat
      { key: "exploitation", name: "Exploitation", page: 68, effect: null }, // +dés Hacking hors cybercombat
      { key: "marteau", name: "Marteau", page: 68, effect: null }, // +dommages en cybercombat
      { key: "armure", name: "Armure", page: 68, effect: null }, // +cases moniteur matriciel
      { key: "cryptage", name: "Cryptage", page: 68, effect: null }, // +dés en défense cybercombat
      { key: "biofeedback", name: "Biofeedback", page: 68, effect: null }, // dommages physiques/étourdissants (narratif)
      { key: "furtivite", name: "Furtivité", page: 68, effect: null }, // −dés à qui piste le personnage
      { key: "pistage", name: "Pistage", page: 68, effect: null }, // +dés au Pistage matriciel
    ],
  },

  /* Régime technomancien Anarchy 1re — pas de formalisme SR5/SR6 (4
     attributs matriciels dérivés + Résonance chiffrée) : le cœur A1 n'a
     aucun technomancien joueur, et *Anarchistes* (supplément, T5) modélise
     la Résonance comme un Atout narratif (« Technomancie N »), pas un
     attribut. `livingPersona: null` → Resonance ne rend aucun bloc persona
     pour cette édition (même polymorphisme que technoModel: null en A2,
     en moins radical : A1 aura bien des technomanciens, juste pas ce
     formalisme). `essenceResonanceMalus` = table p.150 (vérifiée au livre,
     partagée avec la Magie), conservée ici comme donnée d'édition en
     attendant son consommateur (le duel Matrice, T6 — aucun test de
     Résonance n'est encore lancé côté A1). */
  /** Anarchy n'a pas d'attribut MAG/RES chiffré (magie et résonance
      narratives) : le marqueur d'accès est la COMPÉTENCE. Le livre identifie
      l'Éveillé par Sorcellerie/Conjuration et l'Émergé par Technomancie
      (skillcatalog : « Technomancie réservée aux Émergés »). `arcaneLock` lit
      ces listes → ferme la réserve Silk (sorts ET formes complexes ne
      s'affichent plus dans l'EditModal que sur les porteurs de la compétence,
      pas sur chaque PNJ mundane). Débloqué en ajoutant la compétence dans la
      section Compétences de la même modale — parité avec « poser MAG > 0 »
      côté SR5/SR6. */
  magicSkills: ["Sorcellerie", "Conjuration"],
  resonanceSkills: ["Technomancie"],
  arcaneLock(pnj, discipline) {
    const skills = discipline === "resonance" ? this.resonanceSkills : this.magicSkills;
    if ((skills || []).some((n) => Actor.skillRank(pnj, n) > 0)) return null;
    return discipline === "resonance"
      ? { hint: "Réservé aux technomanciens émergés (compétence Technomancie)." }
      : { hint: "Réservé aux personnages éveillés (compétence magique)." };
  },
  technoModel: {
    label: "Résonance",
    resonanceAttr: null,
    livingPersona: null,
    essenceResonanceMalus: [
      { min: 5.5, max: 6, malus: 0 },
      { min: 3.5, max: 5, malus: -1 },
      { min: 1.5, max: 3, malus: -2 },
      { min: 0.5, max: 1, malus: -3 },
    ],
  },

  /** Régime Initiation/Submersion A1, lu par Esoteric via
      App.editionModule.esotericModel[voie]. Cas inédit (cf. plan) : le
      cœur A1 n'a AUCUNE progression ésotérique (p.75-77, Atouts+Karma
      seulement) — c'est *Anarchistes* qui l'apporte entièrement, en
      totalité, sous forme d'« Atout unique dont le niveau augmente avec
      le grade » (p.28-31 Initiation, p.68-70 Submersion : MÊME phrase de
      règle pour les deux). D'où `costLabel: "Niveau d'Atout"` — pas de
      Karma dédié à ce palier en A1, contrairement à SR5/SR6. `attr: null`
      en Submersion : A1 n'a pas de RES chiffrée (Résonance = Atout
      narratif « Technomancie N », cf. technoModel ci-dessus). */
  esotericModel: {
    initiation: { attr: "MAG", acquisLabel: "Métamagie", costLabel: "Niveau d'Atout", cost: (grade) => Esoteric.atoutLevel(grade) },
    submersion: { attr: null, acquisLabel: "Écho", costLabel: "Niveau d'Atout", cost: (grade) => Esoteric.atoutLevel(grade) },
  },

  /* ----
     ATTRIBUTS PAR MÉTATYPE — table des indices max V1
     FOR/AGI/VOL/LOG/CHA/CHC
  ---- */
  attrRange: {
    Humain: {
      FOR: [1, 6],
      AGI: [1, 6],
      VOL: [1, 6],
      LOG: [1, 6],
      CHA: [1, 6],
      CHC: [1, 7],
    },
    Elfe: {
      FOR: [1, 6],
      AGI: [1, 7],
      VOL: [1, 6],
      LOG: [1, 6],
      CHA: [1, 8],
      CHC: [1, 6],
    },
    Nain: {
      FOR: [1, 8],
      AGI: [1, 6],
      VOL: [1, 7],
      LOG: [1, 6],
      CHA: [1, 6],
      CHC: [1, 6],
    },
    Ork: {
      FOR: [1, 8],
      AGI: [1, 6],
      VOL: [1, 6],
      LOG: [1, 6],
      CHA: [1, 5],
      CHC: [1, 6],
    },
    Troll: {
      FOR: [1, 10],
      AGI: [1, 5],
      VOL: [1, 6],
      LOG: [1, 5],
      CHA: [1, 4],
      CHC: [1, 6],
    },
  },

  /* Modificateurs plats métatype (recoupés avec la règle de
     substitution PNJ des statblocks §Règle : mêmes deltas). Chance −1 hors
     Humain (Humain +1) fait partie de cette même règle. Troll porte aussi
     Armure+3, appliqué à part dans generate() (hors attributs). */
  metaMod: {
    Humain: { CHC: +1 },
    Elfe: { AGI: +1, CHA: +1, CHC: -1 },
    Nain: { FOR: +1, VOL: +1, CHC: -1 },
    Ork: { FOR: +2, CHC: -1 },
    Troll: { FOR: +2, CHC: -1 },
  },

  /** Bonus de pool de défense quand le serveur gère aussi la sécurité
      physique (accès/caméras). */
  secPhysBonus: 2,

  /* ---- Options du formulaire ----
     Niveau de jeu V1 remplace le proRating SR5. */
  formOptions: {
    meta: ["Aléatoire", "Humain", "Elfe", "Nain", "Ork", "Troll"],
    gender: ["Aléatoire", "M", "F", "NB"],
    tier: ["Aléatoire", "Ganger", "Runner", "Élite"],
    get archetype() {
      return ["Aléatoire", ...Object.keys(EditionAnarchy1.statBlocks)];
    },
  },

  /* Catalogue d'Atouts (édition manuelle d'un PNJ) : pas de liste globale
     dans le livre — dédupliqué à partir des `edgeOptions` de tous les
     statBlocks (déduplication par chaîne exacte, sans fusion approximative :
     un même Atout peut apparaître en plusieurs variantes selon l'archétype
     d'origine, ex. Essence différente — accepté, cf. CHANGELOG). */
  _edgeCatalogCache: null,
  edgeCatalog() {
    if (!this._edgeCatalogCache) {
      const set = new Set();
      for (const sb of Object.values(this.statBlocks))
        for (const e of sb.edgeOptions || []) set.add(e);
      this._edgeCatalogCache = [...set]
        .sort((a, b) => a.localeCompare(b, "fr"))
        .map((e) => ({ id: e, label: e }));
    }
    return this._edgeCatalogCache;
  },
  addEdgeItem(pnj, id) {
    pnj.edges = pnj.edges || [];
    pnj.edges.push(id);
  },

  /* ============================================================
     STATBLOCKS — ~21 archétypes PNJ métahumains (base p.182-190),
     transcrits tels quels (statblocks §GANGERS…JOHNSONS). Chaque arme
     porte sa VD IMPRIMÉE (pas de formule FOR/2 recalculée à la
     génération : les statblocks V1 sont des valeurs fixes, la variance
     vient des attributs/compétences, pas des armes). `fixedMeta` court-
     circuite la substitution de métatype pour les archétypes déjà
     typés dans le livre (ex. Ganger troll).
     ============================================================ */
  statBlocks: {
    "Ganger typique": {
      label: "Ganger typique",
      tier: "Sbire",
      attrs: { FOR: 4, AGI: 3, VOL: 3, LOG: 2, CHA: 2, CHC: 2 },
      skills: [
        { name: "Armes à feu", val: 3, attr: "AGI" },
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Comédie", val: 2, attr: "CHA" },
        { name: "Corps à corps", val: 4, attr: "AGI" },
        { name: "Intimidation", val: 3, attr: "CHA" },
        { name: "Véhicules terrestres", val: 2, attr: "AGI" },
      ],
      edgeChoices: 1,
      edgeOptions: [
        "Bras cybernétique (relance 2 échecs Agilité, Essence 5)",
        "Drogues de combat (+1 pt Anarchy/Scène)",
        "Zélé (+2 dés résister intimidation/peur)",
        "Armure dermique (+6 Armure, Essence 5)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 3, dmgType: "P" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 9,
    },

    "Ganger troll": {
      label: "Ganger troll",
      tier: "Sbire",
      fixedMeta: "Troll",
      attrs: { FOR: 6, AGI: 3, VOL: 3, LOG: 2, CHA: 2, CHC: 1 },
      skills: [
        { name: "Armes à feu", val: 3, attr: "AGI" },
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Corps à corps", val: 5, attr: "AGI" },
        { name: "Intimidation", val: 5, attr: "CHA" },
      ],
      edgeChoices: 1,
      edgeOptions: [
        "Bras cybernétique (relance 2 échecs Agilité)",
        "Drogues de combat (+1 pt Anarchy/Scène)",
        "Zélé (+2 dés résister intimidation/peur)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 3, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 4, dmgType: "P" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 12,
    },

    "Go-ganger": {
      label: "Go-ganger",
      tier: "Sbire",
      attrs: { FOR: 3, AGI: 4, VOL: 3, LOG: 2, CHA: 2, CHC: 2 },
      essence: 6,
      skills: [
        { name: "Armes à feu", val: 4, attr: "AGI" },
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Corps à corps", val: 3, attr: "AGI" },
        { name: "Ingénierie", val: 2, attr: "LOG" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Véhicules terrestres", val: 3, attr: "AGI" },
      ],
      edgeChoices: 1,
      edgeOptions: [
        "Moto Yamaha Rapier (+3 dés Véhicules terrestres, Blindage 9/Résist. 2/Mobilité 3/Autopilote 6)",
        "Moto Harley-Davidson Scorpion chopper (+3 dés Véhicules terrestres, Blindage 12/Résist. 2/Mobilité 2/Autopilote 6)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 3, dmgType: "P" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 9,
    },

    "Ganger éveillé": {
      label: "Ganger éveillé",
      tier: "Sbire",
      awakened: true,
      attrs: { FOR: 3, AGI: 3, VOL: 4, LOG: 2, CHA: 2, CHC: 2 },
      essence: 6,
      skills: [
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Comédie", val: 2, attr: "CHA" },
        { name: "Conjuration", val: 1, attr: "VOL" },
        { name: "Corps à corps", val: 3, attr: "AGI" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Sorcellerie", val: 3, attr: "VOL" },
      ],
      spellChoices: 2,
      spellOptions: [
        { name: "Éclair mana", note: "6P/CA" },
        { name: "Boule de feu", note: "7P aire" },
        { name: "Confusion", note: "−2 dés" },
        { name: "Armure", note: "6 cases" },
        { name: "Invisibilité" },
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 3, dmgType: "P" },
      ],
      armor: 9,
    },

    "Ganger decker": {
      label: "Ganger decker",
      tier: "Sbire",
      attrs: { FOR: 2, AGI: 3, VOL: 3, LOG: 4, CHA: 2, CHC: 2 },
      essence: 5,
      skills: [
        { name: "Armes à feu", val: 3, attr: "AGI" },
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Corps à corps", val: 3, attr: "AGI" },
        { name: "Électronique", val: 2, attr: "LOG" },
        { name: "Intimidation", val: 1, attr: "CHA" },
        { name: "Hacking", val: 4, attr: "LOG" },
      ],
      edges: [
        "Datajack (accès Matrice RV, +1 dé actions matricielles)",
        "Cyberdeck Erika MCD-1 (Firewall 1, moniteur matriciel 6 cases, 1 Programme, relance 1 échec)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 2, dmgType: "P" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 9,
    },

    "Ganger rigger": {
      label: "Ganger rigger",
      tier: "Sbire",
      attrs: { FOR: 3, AGI: 4, VOL: 3, LOG: 2, CHA: 2, CHC: 2 },
      essence: 6,
      skills: [
        { name: "Armes à feu", val: 4, attr: "AGI" },
        { name: "Armes de véhicules", val: 3, attr: "AGI" },
        { name: "Corps à corps", val: 3, attr: "AGI" },
        { name: "Ingénierie", val: 2, attr: "LOG" },
        { name: "Intimidation", val: 1, attr: "CHA" },
        { name: "Véhicules terrestres", val: 3, attr: "AGI" },
      ],
      edges: ["Console de commande pour Rigger"],
      edgeChoices: 1,
      edgeOptions: [
        "GM-Nissan Doberman (drone moyen : Blindage 9/Résist. 1/Mobilité 2/Autopilote 6, Mitraillette)",
        "Drones-espions ×2 (Blindage 3/Résist. 0/Mobilité 3/Autopilote 6, Furtivité +4, volants)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 3, dmgType: "P" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
        {
          name: "Mitraillette (sur Doberman)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I OK",
        },
      ],
      armor: 9,
    },

    /* ---- Technomanciens (T5) — deux statblocks vérifiés dans *Anarchistes*
       p.147 (section « TECHNOMANCIENS »). Ils portent la compétence
       **Technomancie** : c'est le marqueur qui débloque la section Formes
       complexes de l'EditModal (cf. `arcaneLock`/`resonanceSkills`). Les formes
       sont rattachées en génération (même patron que les sorts : `complexForms`
       fixe + tirage dans `complexFormOptions`). Le livre laisse l'/les Atout(s)
       « au choix » (profil ouvert) — non fabriqué ici ; les Atouts de sprite
       viendront avec T3. La spécialisation « Pistage matriciel +2 » du profil
       de sécurité n'est pas mécanisée (les spés A1 ne le sont pas) — notée. ---- */
    "Techno-ganger": {
      label: "Techno-ganger",
      tier: "Sbire",
      attrs: { FOR: 3, AGI: 3, VOL: 3, LOG: 5, CHA: 2, CHC: 3 },
      essence: 6,
      skills: [
        { name: "Hacking", val: 8, attr: "LOG" }, // 3 + LOG 5
        { name: "Technomancie", val: 9, attr: "LOG" }, // 4 + LOG 5
        { name: "Corps à corps", val: 3, attr: "AGI" },
        { name: "Armes à feu", val: 3, attr: "AGI" },
      ],
      edges: ["Atout au choix (profil ouvert du MJ, Anarchistes p.147)"],
      complexForms: ["Pic de résonance"], // 5P, signature du profil
      complexFormOptions: [
        "Dispersion",
        "Bombe d'interférences",
        "Infusion",
        "Nettoyeuse",
        "Suture",
        "Tempête d'impulsions",
      ],
      complexFormChoices: 1,
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 9,
    },

    "Technomancien de sécurité": {
      label: "Technomancien de sécurité",
      tier: "Antagoniste",
      attrs: { FOR: 3, AGI: 3, VOL: 4, LOG: 6, CHA: 3, CHC: 3 },
      essence: 6,
      skills: [
        { name: "Hacking", val: 11, attr: "LOG" }, // 5 + LOG 6
        { name: "Technomancie", val: 11, attr: "LOG" }, // 5 + LOG 6
        { name: "Pistage", val: 9, attr: "LOG" }, // 3 + LOG 6, spé. matriciel +2 (non mécanisée)
        { name: "Armes à feu", val: 4, attr: "AGI" },
        { name: "Corps à corps", val: 3, attr: "AGI" },
      ],
      edges: ["Deux Atouts au choix (profil ouvert du MJ, Anarchistes p.147)"],
      complexForms: ["Pic de résonance"], // 6P, signature du profil
      complexFormOptions: [
        "Dispersion",
        "Bombe d'interférences",
        "Infusion",
        "Nettoyeuse",
        "Suture",
        "Tempête d'impulsions",
      ],
      complexFormChoices: 2,
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Pistolet lourd", dmg: 6, dmgType: "P", ranges: "C OK · I OK" },
      ],
      armor: 12,
    },

    "Employé corporatiste": {
      label: "Employé corporatiste",
      tier: "Figurant",
      attrs: { FOR: 2, AGI: 2, VOL: 2, LOG: 3, CHA: 2, CHC: 2 },
      essence: 5,
      skills: [
        { name: "Négociation", val: 2, attr: "CHA" },
        { name: "Véhicules terrestres", val: 1, attr: "AGI" },
        { name: "Électronique", val: 2, attr: "LOG" },
      ],
      edges: ["Datajack"],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        {
          name: "Yamaha Pulsar (taser)",
          dmg: 6,
          dmgType: "E",
          ranges: "C OK · I −4",
        },
      ],
      armor: 0,
    },

    "Cadre corporatiste": {
      label: "Cadre corporatiste",
      tier: "Sbire",
      attrs: { FOR: 2, AGI: 3, VOL: 3, LOG: 5, CHA: 4, CHC: 2 },
      essence: 4.5,
      skills: [
        { name: "Étiquette", val: 2, attr: "CHA" },
        { name: "Négociation", val: 3, attr: "CHA" },
        { name: "Véhicules terrestres", val: 1, attr: "AGI" },
        { name: "Électronique", val: 5, attr: "LOG" },
      ],
      edges: [
        "Datajack",
        "Amplificateur cérébral (bioware, relance 2 échecs Logique)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        {
          name: "Yamaha Pulsar (taser)",
          dmg: 6,
          dmgType: "E",
          ranges: "C OK · I −4",
        },
      ],
      armor: 0,
    },

    "Agent de sécurité / Flic des rues": {
      label: "Agent de sécurité / Flic des rues",
      tier: "Sbire",
      attrs: { FOR: 4, AGI: 4, VOL: 3, LOG: 3, CHA: 2, CHC: 2 },
      essence: 5,
      skills: [
        { name: "Armes à feu", val: 3, attr: "AGI" },
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Corps à corps", val: 3, attr: "AGI" },
        { name: "Intimidation", val: 3, attr: "CHA" },
        { name: "Pistage", val: 1, attr: "LOG" },
        { name: "Véhicules terrestres", val: 1, attr: "AGI" },
      ],
      edges: ["Yeux cybernétiques (relance 1 dé Armes à feu)"],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Électromatraque", dmg: 7, dmgType: "E" },
        {
          name: "Ares Predator V (pistolet lourd)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
      ],
      armor: 9,
    },

    "Officier de sécurité ou police": {
      label: "Officier de sécurité ou police",
      tier: "Antagoniste",
      attrs: { FOR: 4, AGI: 4, VOL: 4, LOG: 3, CHA: 3, CHC: 2 },
      essence: 3,
      skills: [
        { name: "Armes à feu", val: 4, attr: "AGI" },
        { name: "Athlétisme", val: 4, attr: "FOR" },
        { name: "Comédie", val: 1, attr: "CHA" },
        { name: "Corps à corps", val: 4, attr: "AGI" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Pistage", val: 3, attr: "LOG" },
      ],
      edges: [
        "Yeux cybernétiques (relance 2 dés Perception)",
        "Réflexes câblés (+1 attaque/Narration, +1 pt Anarchy/Scène)",
        "Interface d'arme (+1 dé Armes à feu)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Électromatraque", dmg: 7, dmgType: "E" },
        {
          name: "Ares Predator V (pistolet lourd)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
        {
          name: "Colt M23 (fusil d'assaut)",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L −2",
        },
      ],
      armor: 9,
    },

    "Mage de sécurité ou police": {
      label: "Mage de sécurité ou police",
      tier: "Antagoniste",
      awakened: true,
      attrs: { FOR: 2, AGI: 3, VOL: 5, LOG: 4, CHA: 3, CHC: 2 },
      essence: 6,
      skills: [
        { name: "Athlétisme", val: 2, attr: "FOR" },
        { name: "Combat astral", val: 4, attr: "VOL" },
        { name: "Conjuration", val: 4, attr: "VOL" },
        { name: "Corps à corps", val: 2, attr: "AGI" },
        { name: "Furtivité", val: 2, attr: "AGI" },
        { name: "Sorcellerie", val: 5, attr: "VOL" },
      ],
      spells: [{ name: "Éclair étourdissant", note: "7E/CA" }],
      spellChoices: 2,
      spellOptions: [
        { name: "Boule de feu", note: "6P aire" },
        { name: "Confusion", note: "−1 dé" },
        { name: "Armure", note: "3 cases" },
        { name: "Soins" },
      ],
      edgeChoices: 1,
      edgeOptions: [
        "Focus de maintien",
        "Focus d'invocation (+1 dé Conjuration)",
        "Focus de Sorcellerie (+1 dé)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        { name: "Électromatraque", dmg: 7, dmgType: "E" },
      ],
      armor: 9,
    },

    "Hacker de sécurité ou police": {
      label: "Hacker de sécurité ou police",
      tier: "Antagoniste",
      attrs: { FOR: 2, AGI: 3, VOL: 5, LOG: 5, CHA: 3, CHC: 2 },
      essence: 5,
      skills: [
        { name: "Armes à feu", val: 1, attr: "AGI" },
        { name: "Électronique", val: 4, attr: "LOG" },
        { name: "Hacking", val: 5, attr: "LOG" },
        { name: "Pistage", val: 3, attr: "LOG" },
      ],
      edges: [
        "Datajack",
        "Cyberdeck Novatech Navigator (Firewall 2, moniteur matriciel 9 cases, 2 Programmes, relance 2 échecs)",
      ],
      edgeChoices: 2,
      edgeOptions: [
        "Programme Armure (+6 moniteur matriciel)",
        "Programme Biofeedback",
        "Programme Agresseur",
        "Programme Cryptage",
        "Programme Exploitation",
        "Programme Marteau",
        "Programme Pistage",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        {
          name: "Colt America L36 (pistolet léger)",
          dmg: 5,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
      ],
      armor: 6,
    },

    "Rigger de sécurité ou police": {
      label: "Rigger de sécurité ou police",
      tier: "Antagoniste",
      attrs: { FOR: 3, AGI: 5, VOL: 3, LOG: 3, CHA: 3, CHC: 2 },
      essence: 5,
      skills: [
        { name: "Armes à feu", val: 2, attr: "AGI" },
        { name: "Armes de véhicules", val: 5, attr: "AGI" },
        { name: "Ingénierie", val: 3, attr: "LOG" },
        { name: "Véhicules divers", val: 5, attr: "AGI" },
        { name: "Véhicules terrestres", val: 5, attr: "AGI" },
      ],
      edges: [
        "Datajack (niv. 2)",
        "Console de commande Rigger (relance 2 échecs)",
      ],
      edgeChoices: 2,
      edgeOptions: [
        "GM-Nissan Doberman (Blindage 9/Résist. 1/Mob. 2/Autopilote 6, Fusil d'assaut)",
        "Shiawase Kanmushi ×2 minidrones",
        "Steel Lynx (Blindage 12/Résist. 1/Mob. 2/Autopilote 6, Mitrailleuse)",
        "MCT-Nissan Roto-drone (Blindage 9, volant, Mitraillette)",
        "Horizon Flying Eye ×2 minidrones (volant, Furtivité +4)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        {
          name: "Colt Government 2066 (pistolet lourd)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
        {
          name: "Fusil d'assaut (Doberman)",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L −2",
        },
        {
          name: "Mitrailleuse (Steel Lynx)",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L OK",
        },
        {
          name: "Mitraillette (Roto-drone)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I OK",
        },
      ],
      armor: 6,
    },

    "Officier de sécurité ou police — Forces d'élite": {
      label: "Officier de sécurité ou police (Forces d'élite)",
      tier: "Pro",
      attrs: { FOR: 5, AGI: 6, VOL: 4, LOG: 3, CHA: 3, CHC: 2 },
      essence: 2,
      skills: [
        { name: "Armes à feu", val: 6, attr: "AGI" },
        { name: "Athlétisme", val: 5, attr: "FOR" },
        { name: "Corps à corps", val: 5, attr: "AGI" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Pistage", val: 3, attr: "LOG" },
      ],
      edges: [
        "Yeux cybernétiques (relance 2 dés Perception)",
        "Réflexes câblés (+1 attaque/Narration, +1 pt Anarchy/Scène)",
        "Interface d'arme (+1 dé Armes à feu)",
        "Ossature renforcée aluminium (réduit dmg de 2)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 3, dmgType: "E" },
        { name: "Électromatraque", dmg: 7, dmgType: "E" },
        {
          name: "Ares Predator V (pistolet lourd)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
        {
          name: "Colt M23 (fusil d'assaut)",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L −2",
        },
        {
          name: "Stoner-Ares M202 (mitrailleuse)",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L OK",
        },
      ],
      armor: 12,
    },

    "Mage de sécurité ou police — Forces d'élite": {
      label: "Mage de sécurité ou police (Forces d'élite)",
      tier: "Pro",
      awakened: true,
      attrs: { FOR: 2, AGI: 3, VOL: 6, LOG: 5, CHA: 3, CHC: 2 },
      essence: 6,
      skills: [
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Combat astral", val: 5, attr: "VOL" },
        { name: "Conjuration", val: 5, attr: "VOL" },
        { name: "Corps à corps", val: 2, attr: "AGI" },
        { name: "Furtivité", val: 2, attr: "AGI" },
        { name: "Sorcellerie", val: 6, attr: "VOL" },
      ],
      spellChoices: 3,
      spellOptions: [
        { name: "Éclair étourdissant", note: "8E/CA" },
        { name: "Boule de feu", note: "8P aire" },
        { name: "Confusion", note: "−3 dés" },
        { name: "Armure", note: "9 cases" },
        { name: "Invisibilité" },
        { name: "Augmentation de réflexes" },
        { name: "Soins" },
      ],
      edgeChoices: 1,
      edgeOptions: [
        "Focus de maintien",
        "Focus d'invocation (+3 dés Conjuration)",
        "Focus de Sorcellerie (+3 dés)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        { name: "Électromatraque", dmg: 7, dmgType: "E" },
      ],
      armor: 12,
    },

    "Hacker de sécurité ou police — Forces d'élite": {
      label: "Hacker de sécurité ou police (Forces d'élite)",
      tier: "Pro",
      attrs: { FOR: 2, AGI: 3, VOL: 6, LOG: 6, CHA: 3, CHC: 2 },
      essence: 5,
      skills: [
        { name: "Électronique", val: 4, attr: "LOG" },
        { name: "Hacking", val: 7, attr: "LOG" },
        { name: "Pistage", val: 5, attr: "LOG" },
      ],
      edges: [
        "Datajack",
        "Cyberdeck Shiawase Cyber-5 (Firewall 3, moniteur matriciel 15 cases, 2 Programmes, relance 3 échecs)",
      ],
      edgeChoices: 2,
      edgeOptions: [
        "Programme Armure niv. +3",
        "Programme Biofeedback niv. +3",
        "Programme Agresseur niv. +3",
        "Programme Cryptage niv. +3",
        "Programme Exploitation niv. +3",
        "Programme Marteau niv. +3",
        "Programme Pistage niv. +3",
      ],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        {
          name: "Colt America L36 (pistolet léger)",
          dmg: 5,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
      ],
      armor: 6,
    },

    "Rigger de sécurité ou police — Forces d'élite": {
      label: "Rigger de sécurité ou police (Forces d'élite)",
      tier: "Pro",
      attrs: { FOR: 3, AGI: 6, VOL: 3, LOG: 4, CHA: 3, CHC: 2 },
      essence: 5,
      skills: [
        { name: "Armes à feu", val: 2, attr: "AGI" },
        { name: "Armes de véhicules", val: 6, attr: "AGI" },
        { name: "Ingénierie", val: 3, attr: "LOG" },
        { name: "Véhicules divers", val: 6, attr: "AGI" },
        { name: "Véhicules terrestres", val: 6, attr: "AGI" },
      ],
      edges: [
        "Câblage de contrôle de véhicule (niv. 2)",
        "Console de commande Rigger (relance 3 échecs)",
      ],
      edgeChoices: 1,
      edgeOptions: [
        "GM-Nissan Doberman ×3",
        "Steel Lynx blindés ×2",
        "MCT Roto-drones ×3",
        "MCT Fly-Spy ×4",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        {
          name: "Colt Government 2066 (pistolet lourd)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
        {
          name: "Fusil d'assaut (drone)",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L −2",
        },
        {
          name: "Mitrailleuse (drone)",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L OK",
        },
        {
          name: "Mitraillette (drone)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I OK",
        },
      ],
      armor: 6,
    },

    Soldat: {
      label: "Soldat",
      tier: "Antagoniste",
      attrs: { FOR: 4, AGI: 5, VOL: 5, LOG: 3, CHA: 2, CHC: 2 },
      essence: 4,
      skills: [
        { name: "Armes à feu", val: 5, attr: "AGI" },
        { name: "Athlétisme", val: 2, attr: "FOR" },
        { name: "Corps à corps", val: 3, attr: "AGI" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Armes lourdes", val: 3, attr: "AGI" },
        { name: "Pistage", val: 3, attr: "LOG" },
      ],
      edges: [
        "Ossature renforcée aluminium (réduit dmg de 2)",
        "Inhibiteur de douleur (ignore 2 dés modif blessure)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Couteau de combat", dmg: 3, dmgType: "P" },
        { name: "Pistolet lourd", dmg: 6, dmgType: "P", ranges: "C OK · I −2" },
        {
          name: "Fusil d'assaut",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L −2",
        },
        {
          name: "Aztechnology Striker (lance-roquettes)",
          dmg: 12,
          dmgType: "P",
          ranges: "C OK · I OK · L OK",
        },
      ],
      armor: 12,
    },

    "Soldat — Forces d'élite": {
      label: "Soldat (Forces d'élite)",
      tier: "Pro",
      attrs: { FOR: 5, AGI: 6, VOL: 6, LOG: 4, CHA: 2, CHC: 3 },
      essence: 3,
      skills: [
        { name: "Armes à feu", val: 6, attr: "AGI" },
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Corps à corps", val: 4, attr: "AGI" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Pistage", val: 2, attr: "LOG" },
        { name: "Survie", val: 2, attr: "VOL" },
      ],
      edges: [
        "Ossature renforcée titane (réduit dmg de 3)",
        "Inhibiteur de douleur (ignore 2 dés modif blessure)",
        "Réflexes câblés (+1 attaque/Narration, +1 pt Anarchy/Scène)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 3, dmgType: "E" },
        { name: "Couteau de combat", dmg: 4, dmgType: "P" },
        { name: "Pistolet lourd", dmg: 6, dmgType: "P", ranges: "C OK · I −2" },
        {
          name: "Fusil d'assaut",
          dmg: 8,
          dmgType: "P",
          ranges: "C OK · I OK · L −2",
        },
        {
          name: "Grenade à fragmentation",
          dmg: 12,
          dmgType: "P",
          ranges: "C OK · I OK",
        },
      ],
      armor: 15,
    },

    "M. Johnson (corporatiste)": {
      label: "M. Johnson (corporatiste)",
      tier: "Antagoniste",
      attrs: { FOR: 3, AGI: 3, VOL: 5, LOG: 4, CHA: 5, CHC: 3 },
      essence: 5.5,
      skills: [
        { name: "Acrobaties", val: 1, attr: "AGI" },
        { name: "Armes à feu", val: 3, attr: "AGI" },
        { name: "Athlétisme", val: 2, attr: "FOR" },
        { name: "Comédie", val: 4, attr: "CHA" },
        { name: "Électronique", val: 1, attr: "LOG" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Négociation", val: 4, attr: "CHA" },
        { name: "Véhicules terrestres", val: 2, attr: "AGI" },
      ],
      edges: [
        "Phéromones optimisées (bioware, relance 2 dés Charisme rencontres)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Électromatraque", dmg: 7, dmgType: "E" },
        {
          name: "Ares Predator V (pistolet lourd)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
      ],
      armor: 6,
    },

    "M. Johnson (à son compte)": {
      label: "M. Johnson (à son compte)",
      tier: "Antagoniste",
      attrs: { FOR: 4, AGI: 4, VOL: 4, LOG: 3, CHA: 4, CHC: 3 },
      essence: 4.5,
      skills: [
        { name: "Acrobaties", val: 1, attr: "AGI" },
        { name: "Armes à feu", val: 3, attr: "AGI" },
        { name: "Athlétisme", val: 2, attr: "FOR" },
        { name: "Comédie", val: 4, attr: "CHA" },
        { name: "Électronique", val: 2, attr: "LOG" },
        { name: "Intimidation", val: 1, attr: "CHA" },
        { name: "Négociation", val: 3, attr: "CHA" },
        { name: "Véhicules terrestres", val: 2, attr: "AGI" },
      ],
      edges: [
        "Phéromones optimisées (bioware, relance 2 dés Charisme rencontres)",
        "Augmentation de réaction (cyberware, +1 attaque/Narration, +1 pt Anarchy/Scène)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Matraque", dmg: 5, dmgType: "P" },
        {
          name: "Ruger Super Warhawk (pistolet lourd)",
          dmg: 6,
          dmgType: "P",
          ranges: "C OK · I −2",
        },
      ],
      armor: 6,
    },

    /* ---- Customs D5/couverture (2026-07-14) : peuplement des rôles/milieux
       sans archétype (rue, crime, police, ombres · chamane, adepte,
       technicien, infiltrateur, civil), signalés par Coherence._selfTest.
       Le livre de base (p.182-190) ne couvre que gangers/corpo/sécurité/
       militaire/Johnson — customs assumés dans le même esprit que le
       peuplement Anarchy 2 (cf. mémoire project_coherence_content_gaps). */
    "Civil de quartier": {
      label: "Civil de quartier",
      tier: "Figurant",
      attrs: { FOR: 2, AGI: 2, VOL: 2, LOG: 2, CHA: 3, CHC: 2 },
      skills: [
        { name: "Étiquette", val: 3, attr: "CHA" },
        { name: "Comédie", val: 1, attr: "CHA" },
        { name: "Véhicules terrestres", val: 1, attr: "AGI" },
      ],
      weapons: [{ name: "Mains nues", dmg: 1, dmgType: "E" }],
      armor: 0,
    },

    "Adepte de rue": {
      label: "Adepte de rue",
      tier: "Sbire",
      awakened: true,
      attrs: { FOR: 4, AGI: 4, VOL: 3, LOG: 2, CHA: 2, CHC: 2 },
      skills: [
        { name: "Corps à corps", val: 4, attr: "AGI" },
        { name: "Athlétisme", val: 3, attr: "FOR" },
        { name: "Acrobaties", val: 2, attr: "AGI" },
        { name: "Intimidation", val: 1, attr: "CHA" },
      ],
      edges: [
        "Réflexes améliorés (pouvoir d'adepte, +1 attaque/Narration, +1 pt Anarchy/Scène)",
        "Peau d'acier (pouvoir d'adepte, +3 Armure naturelle)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 3, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 4, dmgType: "P" },
      ],
      armor: 9,
    },

    Cambrioleur: {
      label: "Cambrioleur",
      tier: "Sbire",
      attrs: { FOR: 2, AGI: 4, VOL: 2, LOG: 3, CHA: 2, CHC: 3 },
      skills: [
        { name: "Furtivité", val: 4, attr: "AGI" },
        { name: "Pistage", val: 2, attr: "LOG" },
        { name: "Corps à corps", val: 2, attr: "AGI" },
        { name: "Comédie", val: 1, attr: "CHA" },
      ],
      edges: [
        "Kit d'intrusion optimisé (relance 1 échec Furtivité en intrusion)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        { name: "Poing américain/Couteau", dmg: 2, dmgType: "P" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 6,
    },

    "Officier de patrouille": {
      label: "Officier de patrouille",
      tier: "Sbire",
      essence: 5,
      attrs: { FOR: 3, AGI: 3, VOL: 3, LOG: 3, CHA: 3, CHC: 2 },
      skills: [
        { name: "Armes à feu", val: 3, attr: "AGI" },
        { name: "Athlétisme", val: 2, attr: "FOR" },
        { name: "Intimidation", val: 2, attr: "CHA" },
        { name: "Pistage", val: 1, attr: "LOG" },
      ],
      edges: ["Yeux cybernétiques (relance 1 dé Perception)"],
      weapons: [
        { name: "Mains nues", dmg: 2, dmgType: "E" },
        { name: "Matraque", dmg: 5, dmgType: "P" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 9,
    },

    "Chaman des rues": {
      label: "Chaman des rues",
      tier: "Sbire",
      awakened: true,
      attrs: { FOR: 2, AGI: 2, VOL: 4, LOG: 2, CHA: 3, CHC: 2 },
      skills: [
        { name: "Conjuration", val: 3, attr: "VOL" },
        { name: "Sorcellerie", val: 3, attr: "VOL" },
        { name: "Survie", val: 2, attr: "VOL" },
        { name: "Comédie", val: 1, attr: "CHA" },
      ],
      spellChoices: 2,
      spellOptions: [
        { name: "Éclair mana", note: "6P/CA" },
        { name: "Boule de feu", note: "7P aire" },
        { name: "Confusion", note: "−2 dés" },
        { name: "Armure", note: "6 cases" },
        { name: "Invisibilité" },
      ],
      weapons: [{ name: "Mains nues", dmg: 2, dmgType: "E" }],
      armor: 6,
    },

    "Technicien indépendant": {
      label: "Technicien indépendant",
      tier: "Sbire",
      attrs: { FOR: 2, AGI: 3, VOL: 2, LOG: 4, CHA: 2, CHC: 2 },
      skills: [
        { name: "Ingénierie", val: 3, attr: "LOG" },
        { name: "Électronique", val: 3, attr: "LOG" },
        { name: "Véhicules terrestres", val: 2, attr: "AGI" },
        { name: "Négociation", val: 1, attr: "CHA" },
      ],
      edges: [
        "Kit d'outils spécialisé (relance 1 échec Ingénierie/Électronique)",
      ],
      weapons: [
        { name: "Mains nues", dmg: 1, dmgType: "E" },
        { name: "Pistolet léger", dmg: 5, dmgType: "P", ranges: "C OK · I −2" },
      ],
      armor: 6,
    },
  },

  /* ---- Génération principale ----
     Structure proche de sr5.js (variance ±1 clampée, repondération par
     rôle via Coherence) — PAS le generate V2 (seuils/RR). Les armes
     portent leur VD imprimée (pas de RR, pas de recalcul par formule) ;
     la substitution de métatype (statblocks §Règle) applique les mêmes
     deltas que metaMod + Chance ±1 + Armure Troll +3. */
  generate(opts) {
    const edId = this.id;
    const archetypeList = Object.keys(this.statBlocks);
    let statBlockKey =
      opts.archetype === "Aléatoire" || !this.statBlocks[opts.archetype]
        ? Utils.rand(archetypeList)
        : opts.archetype;
    const statBlock = this.statBlocks[statBlockKey];

    const { role, milieu } = Coherence.resolveTuple(edId, statBlockKey);

    // Métavariantes (Anarchistes) : une métavariante
    // remplace les plages de sa souche et porte ses traits raciaux —
    // même patron que sr5.js/sr6.js (Metavariants.use/resolve).
    Metavariants.use(edId);
    const meta =
      statBlock.fixedMeta ||
      (opts.meta === "Aléatoire" ? Metavariants.randomMeta() : opts.meta);
    const mv = statBlock.fixedMeta ? null : Metavariants.resolve(meta);
    const baseMetatype = mv ? mv.baseMetatype : meta;
    const gender =
      opts.gender === "Aléatoire" ? Utils.randGender() : opts.gender;

    // Attributs : variance ±1 (comme SR5/anarchy2), repondération par rôle,
    // puis substitution de métatype (statblocks §Règle) si l'archétype
    // n'est pas déjà typé — s'applique à la souche même si une
    // métavariante est choisie (le modificateur « PNJ » reste celui de
    // la souche parente, la métavariante n'apportant que ses plages/traits).
    const attrs = {};
    for (const k of Object.keys(statBlock.attrs)) {
      attrs[k] = Math.max(1, statBlock.attrs[k] + Utils.randInt(-1, 1));
    }
    const roleAttrs = Coherence.reweightAttrs(attrs, role, 1);
    for (const k of Object.keys(roleAttrs))
      attrs[k] = Math.max(1, roleAttrs[k]);

    let armorBonus = 0;
    if (!statBlock.fixedMeta && baseMetatype !== "Humain") {
      const mod = this.metaMod[baseMetatype] || {};
      for (const k of Object.keys(mod)) attrs[k] = (attrs[k] || 0) + mod[k];
      attrs.CHC = Math.max(0, attrs.CHC);
      if (baseMetatype === "Troll") armorBonus = 3;
    } else if (baseMetatype === "Humain" && !statBlock.fixedMeta) {
      attrs.CHC = (attrs.CHC || 0) + (this.metaMod.Humain.CHC || 0);
    }
    const range =
      (mv && mv.ranges) ||
      this.attrRange[baseMetatype] ||
      this.attrRange.Humain;
    for (const k of Object.keys(attrs)) {
      if (range[k]) attrs[k] = Utils.clamp(attrs[k], range[k][0], range[k][1]);
    }

    const chosenEdges = [];
    if (statBlock.edgeChoices > 0 && statBlock.edgeOptions?.length) {
      const shuffled = [...statBlock.edgeOptions].sort(
        () => Math.random() - 0.5,
      );
      chosenEdges.push(...shuffled.slice(0, statBlock.edgeChoices));
    }

    // Sorts (Éveillés) : sorts fixes + N tirés du pool `spellOptions`, enrichis
    // par nom depuis Content.spells.anarchy1 (cat/niveau/desc). La `note` de
    // palier (ex. "8P aire") reste propre au profil. Distinct des Atouts : les
    // sorts vivent dans leur zone Combat, plus dans les edgeOptions.
    const chosenSpells = [...(statBlock.spells || [])];
    if (statBlock.spellChoices > 0 && statBlock.spellOptions?.length) {
      const shuffled = [...statBlock.spellOptions].sort(
        () => Math.random() - 0.5,
      );
      chosenSpells.push(...shuffled.slice(0, statBlock.spellChoices));
    }
    const spells = chosenSpells.map((e) => this._enrichSpell(e));

    // Formes complexes (technomanciens A1, T5) : même patron que les sorts —
    // formes fixes du profil + N tirées du pool. Display-only comme les sorts
    // A1 (non motorisées). Rattachées seulement si le profil en a (statblocks
    // technomanciens) : un PNJ mundane n'a pas la clé (additif, cf. gate
    // `arcaneLock` sur la compétence Technomancie).
    const chosenForms = [...(statBlock.complexForms || [])];
    if (statBlock.complexFormChoices > 0 && statBlock.complexFormOptions?.length) {
      const shuffled = [...statBlock.complexFormOptions].sort(
        () => Math.random() - 0.5,
      );
      chosenForms.push(...shuffled.slice(0, statBlock.complexFormChoices));
    }
    const complexForms = chosenForms.map((n) => this._enrichComplexForm(n));

    const armor = (statBlock.armor || 0) + armorBonus;
    const pnj = {
      id: Utils.uid(),
      edition: edId,
      name:
        opts.name && opts.name.trim()
          ? opts.name.trim()
          : Utils.genName(
              opts.originPool !== "Aléatoire" ? opts.originPool : null,
            ),
      meta: baseMetatype,
      metavariant: mv ? mv.name : null,
      metaFamily: mv ? mv.family : null,
      metaTraits: mv ? mv.traits : [],
      gender,
      tier: statBlock.tier,
      role,
      milieu,
      statBlockKey,
      archetype: statBlock.label,
      attrs,
      defense: attrs.AGI + attrs.LOG,
      init: Math.max(attrs.AGI, attrs.LOG),
      initDice: 2,
      physMon: 8 + Math.ceil(attrs.FOR / 2),
      stunMon: 8 + Math.ceil(attrs.VOL / 2),
      physFilled: 0,
      stunFilled: 0,
      skills: statBlock.skills.map((s) => ({ ...s })),
      edges: [...(statBlock.edges || []), ...chosenEdges],
      chosenEdges,
      spells,
      equip: [
        ...statBlock.weapons.map((w) => this._resolveWeaponV1(w)),
        `Armure ${armor}`,
      ],
      armure: armor,
      notes: "",
    };
    pnj.attrs.ESS = statBlock.essence != null ? statBlock.essence : 6;
    if (complexForms.length) pnj.complexForms = complexForms; // technomanciens seuls

    // Esprit mentor (Éveillés uniquement) : pas de
    // tradition motorisée en V1 (traditions.anarchy1 vide) — kind "shamanic"
    // fixe, cohérent avec l'absence de split Hermétique/Chamanique du livre.
    if (statBlock.awakened) {
      pnj.mentorSpirit = Magic.pickMentor(edId, null, "shamanic");
    }

    // Cohérence arme <-> compétence (renomme une compétence de combat si besoin)
    WeaponRoll.reconcile(pnj, edId);
    BonusEngine.apply(pnj, edId);
    Flavor.apply(pnj);
    Cyberdeck.hydrate(pnj, edId);

    // Progression ésotérique (P6) : chance croissante avec le palier
    // d'être déjà initié — A1 n'a pas de proRating numérique (statblocks
    // à tier textuel), d'où ce mappage grossier vers l'échelle 0-6
    // attendue par rollForGeneration. Pas de Submersion ici : aucun
    // statblock A1 du jeu ne porte de RES chiffrée (technoModel.
    // livingPersona: null pour cette édition, cf. anarchy1.js).
    if (statBlock.awakened) {
      const tierProRating = { Figurant: 0, Sbire: 1, Pro: 3, Antagoniste: 5 }[statBlock.tier] ?? 1;
      Esoteric.rollForGeneration(pnj, edId, "initiation", { proRating: tierProRating });
    }
    return pnj;
  },

  /** Construit la chaîne d'arme au format bracket lu par ItemResolver/
      CardRenderer (VD imprimé au livre, pas recalculé). */
  _resolveWeaponV1(w) {
    return `${w.name} [VD ${w.dmg}${w.dmgType}${w.ranges ? ", " + w.ranges : ""}]`;
  },

  /** Enrichit un sort de statBlock ({ name, note? }) avec sa fiche catalogue
      (cat/niveau/desc, Content.spells.anarchy1). La `note` de palier propre au
      profil (ex. "8P aire") est conservée. Sort inconnu du catalogue → renvoyé
      tel quel (nom + note), sans planter le rendu. */
  _enrichSpell(entry) {
    const name = typeof entry === "string" ? entry : entry.name;
    const note = (entry && entry.note) || null;
    const found = (Content.spells.anarchy1 || []).find((s) => s.name === name);
    return found
      ? { name, cat: found.cat, niveau: found.niveau, desc: found.desc, note }
      : { name, note };
  },

  /** Enrichit une forme complexe de statBlock (nom) avec sa fiche catalogue
      (cat/vt/desc, Content.complexForms.anarchy1). Copie (spread) pour que le
      PNJ généré possède la sienne, jamais la référence partagée du catalogue.
      Forme inconnue → renvoyée en {name} nu, sans planter le rendu. */
  _enrichComplexForm(name) {
    const found = (Content.complexForms.anarchy1 || []).find(
      (f) => f.name === name,
    );
    return found ? { ...found } : { name };
  },

  /** Décompose une réserve dérivée en contributions nommées {label,value}
      (source unique consommée par le popover ⓘ et le résultat du jet).
      damageResist/drainResist : Anarchy 1 n'a pas ces réserves motorisées
      (drainResist toujours null, cf. plus haut) → null neutre documenté. */
  reserveBreakdown(pnj, key) {
    const A = (k) => Actor.attr(pnj, k);
    switch (key) {
      case "defense":
        return [
          { label: Utils.attrFullName("AGI"), value: A("AGI") },
          { label: Utils.attrFullName("LOG"), value: A("LOG") },
        ];
      default:
        return null;
    }
  },

  /** Recalcule moniteurs/Défense/Init après édition manuelle des attributs
      (façon sr5.js recalc). */
  /* ---- POUVOIRS PERMANENTS au bilan de round ------------------------------
     Un pouvoir n'est PAS un état : `Statuses.roundReport` ne parcourt que
     `Statuses.active`. Ce contrat est le second collecteur, lu par
     `Encounter._bilanDeRound`. Pur : il décrit, il n'applique rien — le
     panneau propose, le MJ tranche, comme pour les dégâts périodiques. ---- */
  creaturePowers: {
    /** Régénération — Anarchy ne fait lancer AUCUN dé : « guérit une blessure
        légère en 3 tours, une blessure grave en 10 tours » (Nature sauvage,
        annexe). La ligne compte donc, elle ne propose pas de jet. */
    roundLines(pnj, when) {
      if (when !== "endOfRound") return [];
      if (!Actor.hasPower(pnj, /r[ée]g[ée]n[ée]ration/i)) return [];
      const blesse = (pnj.legerFilled || 0) + (pnj.graveFilled || 0) + (pnj.incapFilled || 0);
      if (!blesse) return [];
      return [{
        kind: "pouvoir",
        name: "Régénération",
        effet: "blessure légère : 3 tours · blessure grave : 10 tours",
      }];
    },
  },

  recalc(pnj) {
    Actor.refreshAttrs(pnj); // Trait : total = base + Σ mods, avant les dérivées
    const A = (k) => Actor.attr(pnj, k);
    pnj.physMon = 8 + Math.ceil(A("FOR") / 2);
    pnj.stunMon = 8 + Math.ceil(A("VOL") / 2);
    pnj.defense = A("AGI") + A("LOG");
    pnj.init = Math.max(A("AGI"), A("LOG"));
    return pnj;
  },
};

// Pont couche 3 (migration modules ES) — retiré en fin de migration.
window.EditionAnarchy1 = EditionAnarchy1;
