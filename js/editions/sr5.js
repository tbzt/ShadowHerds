"use strict";

/* ============================================================
   ÉDITION SR5 — Shadowrun 5e édition
   Données calibrées sur le Livre de Règles SR5 (BBE, fr)
   Table des attributs : p.68
   PNJ de référence : p.382-388
   Contacts : p.388-394
   ============================================================ */
import { Actor } from "../rules/actor.js";
import { BonusEngine } from "../rules/bonusengine.js";
import { Coherence } from "../rules/coherence.js";
import { Content } from "../rules/content.js";
import { Cyberdeck } from "../rules/cyberdeck.js";
import { Esoteric } from "../rules/esoteric.js";
import { Flavor } from "../rules/flavor.js";
import { Infected } from "../rules/infected.js";
import { ItemResolver } from "../rules/itemresolver.js";
import { LoadoutEngine } from "../rules/loadoutengine.js";
import { Magic } from "../rules/magic.js";
import { Metavariants } from "../rules/metavariants.js";
import { Implants } from "../rules/implants.js";
import { ImplantsSR5 } from "./sr5.implants.js";
import { Resonance } from "../rules/resonance.js";
import { SkillCatalog } from "../rules/skillcatalog.js";
import { Spirits } from "../catalogs/spirits.js";
import { Sprites } from "../catalogs/sprites.js";
import { Statuses } from "../rules/statuses.js";
import { Utils } from "../core/utils.js";
import { Vehicles } from "../catalogs/vehicles.js";
import { WeaponRoll } from "../rules/weaponroll.js";

export const EditionSR5 = {
  /** Ce PNJ a-t-il de quoi PILOTER — un engin, ou l'interface qui permet d'y
      plonger ? Lu par `actionModel.domains.pilotage` (G1).

      L'engin se reconnaît par `Vehicles.matchItem`, le point unique de la
      rangée de chips « Drones & véhicules » ; l'interface, elle, n'est qu'un
      libellé d'équipement (« Câblage de contrôle de véhicules », « Console de
      commande pour rigger ») qu'aucun catalogue ne modélise — d'où le motif.

      ⚠ Le motif est LARGE À DESSEIN. Un faux positif coûte quatre puces de
      trop dans « tous… » ; un faux négatif escamote une règle que le livre
      écrit. Même arbitrage que `Actions.hostKeys` — mieux vaut une puce de
      trop qu'une règle escamotée. */
  _hasRig(pnj) {
    if (!pnj) return false;
    // `equip` + `augs` : le câblage de contrôle est du CYBERWARE, et le
    // cyberware généré vit dans `pnj.augs` — le lire seul manquerait les items
    // ajoutés au catalogue depuis l'éditeur, qui atterrissent dans `equip`
    // (même paire que `WeaponEffects` et `ActorEffects`).
    const items = [...(pnj.equip || []), ...(pnj.augs || [])];
    if (this._hasVehicle(pnj)) return true;
    const txt = items.map((i) => ItemResolver.itemStr(i)).join(" ");
    return /c[âa]blage de contr[ôo]le|console de commande|\bCCR\b|rigger/i.test(txt);
  },
  /** Ce PNJ a-t-il un ENGIN — un drone, une voiture, une moto ? Plus étroit que
      `_hasRig` : ici l'interface de rigger ne suffit pas, il faut quelque chose
      à conduire. Lu par l'interruption « Conduite évasive », qui est l'
      équivalent véhicule de la défense totale : on ne fait pas d'écart au
      volant quand on n'a pas de volant. Et il n'est pas besoin d'être rigger
      pour conduire — d'où deux prédicats et pas un (arbitrage utilisateur). */
  _hasVehicle(pnj) {
    if (!pnj) return false;
    const items = [...(pnj.equip || []), ...(pnj.augs || [])];
    return items.some((i) => Vehicles.matchItem(i, pnj.edition));
  },
  id: "sr5",
  label: "Shadowrun 5e",
  // Accent DA lu par le générateur de plan de lieu (MapGen) — liseré + objectif.
  // Le corps du plan reste blueprint sombre ; seul cet accent teinte la scène.
  mapAccent: "#e0464f",
  // Fontes embarquées dans le briefing joueurs (css/briefing.css, `data-ed`).
  briefingFontes: ["inter-400", "oswald-400"],
  badgeLabel: "SR5",
  useMetavariants: true,

  /* ---- Contrat commun édition (résorption des branches) ---- */
  attributes: ["CON", "AGI", "REA", "FOR", "VOL", "LOG", "INT", "CHA"],
  /** Légende des symboles affichée dans l'Aide (?), lue par
      App._renderHelpLegend — jamais de branche d'édition côté app.js
      Sens vérifiés au Livre de Règles
      (chap. Combat) : CC Coup par Coup · SA Semi-Auto · TR Tir en Rafales ·
      TA Tir Automatique ; PRE plafonne les succès ; P physique / E étourdissant. */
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
      keys: "PRE",
      html: "Précision — plafonne le nombre de succès ; <em>(n)</em> = avec accessoire.",
    },
    {
      keys: "VD",
      html: "Valeur de Dégâts — <strong>P</strong> physique, <strong>E</strong> étourdissant.",
    },
    { keys: "PA", html: "Pénétration d'Armure (« — » = nulle)." },
    {
      keys: "Modes",
      html: "<strong>CC</strong> Coup par Coup · <strong>SA</strong> Semi-Auto · <strong>TR</strong> Tir en Rafales · <strong>TA</strong> Tir Automatique.",
    },
  ],
  /** Neutre : SR5 utilise le lanceur de dés classique, pas le panneau
      de prise de risque (propre à Anarchy 2.0). */
  usesRiskPanel: false,
  /** Neutre : la réserve de menace (compteur MJ global) est propre à
      Anarchy 2.0 (p.138) — en SR5 la ressource de relance est la Chance
      (CHC), portée par chaque PNJ (attrs.CHC). */
  usesThreatReserve: false,
  /** Action de relance « Seconde chance » (p.58) : relance les dés ratés
      (mode "misses"), interdite sur échec critique, coûte 1 point de Chance
      du PNJ. Lue par DiceRoller via App.editionModule, jamais de branche
      d'édition côté widget. */
  rerollAction: {
    label: "Seconde chance",
    mode: "misses",
    blockedBy: "critGlitch",
    costAttr: "CHC",
  },
  /** Modèle de complication du pool (Livre de Règles, § Complications et
      échecs critiques) : « Si plus de la moitié des dés lancés sont des 1 »
      → complication ; complication + 0 succès → échec critique. `kind:"pool"`
      = règle déjà appliquée par Dice.computeRoll ; `glitchLabel` fixe le terme
      VF officiel (« Complication », jamais « Bévue »). Lu par DiceRoller /
      DiceLog, jamais de branche d'édition côté widget. */
  complicationModel: { kind: "pool", glitchLabel: "Complication" },
  /** Edge PRÉ-jet « Repousser les limites » (p.58) : dépenser 1 point de
      Chance AVANT le jet pour ajouter son indice de Chance en dés à Règle des
      six ET ignorer toute Limite. Contrat neutre miroir de rerollAction, lu
      par le lanceur (DiceRoller.preRollEdgeOptions), jamais de branche
      d'édition. `dice:"rating"` = valeur de l'attribut de coût (`costAttr`),
      résolue par le lanceur ; `explode` = Règle des six ; `ignoreLimit` ne
      mord que là où une Limite existe (rollWeapon). `null` si l'édition n'a
      pas d'Edge pré-jet par PNJ. */
  /** Aucun avantage ACHETABLE : cette édition ne vend pas de bonus de seuil
      avant le jet (contrat miroir d'Anarchy 2.0). Neutre documenté. */
  advantageCost: null,
  preRollEdge: {
    resourceLabel: "Chance", // nom VF de la ressource (jamais « Edge ») — lu par le journal des jets
    /** ⚠ p.58 : « Un seul point de Chance, pas plus, peut être dépensé pour un
        test » — SR5 ne cumule PAS les options pré-jet (cf. `multiSpend`). */
    multiSpend: false,
    options: [
      {
        id: "pushLimit",
        label: "Repousser les limites",
        cost: 1,
        // La source du budget vit sur l'option (contrat AUD-7) : une édition
        // peut en avoir plusieurs. SR5 n'en a qu'une, la Chance de fiche.
        from: "attr:CHC",
        dice: "rating",
        explode: true,
        ignoreLimit: true,
        hint: "1 Chance · +indice, Règle des six, ignore la Limite",
      },
    ],
  },
  /* ---- Action magique : sorts + invocation, tout lu par
     MagicAction via le contrat, jamais de branche d'édition côté widget. ---- */
  /** SR5 : la Puissance du sort est choisie par le lanceur (p.283). */
  spellUsesForce: true,
  /** Compétence de Sorcellerie utilisée pour lancer un sort (pool + Magie). */
  spellSkill: "Lancement de sorts",
  /** Compétence de Conjuration utilisée pour invoquer (pool + Magie). */
  conjureSkill: "Invocation",
  /** VD d'un sort (p.283) : Puissance + code du sort (« P-3 »…), min 2. */
  spellDrainValue(entry, force) {
    return Magic.drainValue(force, Magic.parseDrainMod(entry.drain));
  },
  /** VD d'invocation (p.303) : 2 × succès de l'esprit, min 2. */
  conjureDrainValue(spiritHits) {
    return Magic.drainValue(spiritHits * 2, 0);
  },
  /** Réserve de résistance de l'esprit à l'invocation (p.303) : Puissance. */
  spiritResistPool(force) {
    return force;
  },
  /** Bannissement (p.303) — inverse de l'invocation, socle « Renvoi » partagé
      avec la décompilation (spriteModel.decompile*). Test opposé Bannissement +
      Magie [limite Astrale] contre Puissance de l'esprit (+ Magie de
      l'invocateur si l'esprit est lié) ; chaque succès net retire un service ;
      Drain = 2 × succès de l'esprit (min 2), physique si Puissance > Magie
      (même comparateur que l'invocation → drainDamageType kind:"conjuration").
      A2 : `banishSkill` absent → renvoi narratif (le résolveur retourne null). */
  banishSkill: "Bannissement",
  banishOppose(spirit, ownerMag) {
    return (spirit.force || 0) + (spirit.bound ? ownerMag || 0 : 0);
  },
  banishDrainValue(spiritHits) {
    return Magic.drainValue(spiritHits * 2, 0);
  },
  /** Type de dégâts du Drain (p.283 sort / p.303 invocation) : SR5 compare une
      valeur connue AVANT la résistance — succès du sort, ou Puissance de
      l'esprit pour une invocation. Physique si elle dépasse la Magie. */
  drainDamageType(ctx, pnj) {
    const mag = Actor.attr(pnj, "MAG");
    const cmp = ctx.kind === "conjuration" ? ctx.force || 0 : ctx.castHits || 0;
    return cmp > mag ? "physical" : "stun";
  },
  /** Applique des dégâts de Drain au moniteur du PNJ (deux moniteurs
      séparés en SR5), plafonnés à leur taille respective. Renvoie
      `{ field, delta }` — le champ touché et la quantité RÉELLEMENT ajoutée
      (après plafonnement), pour permettre d'annuler l'encaissement lors d'une
      Seconde chance sur le Drain. */
  applyDrainDamage(pnj, amount, type) {
    const field = type === "physical" ? "physFilled" : "stunFilled";
    if (!amount) return { field, delta: 0 };
    const max = type === "physical" ? pnj.physMon : pnj.stunMon;
    const before = pnj[field] || 0;
    pnj[field] = Utils.clamp(before + amount, 0, max ?? 99);
    return { field, delta: pnj[field] - before };
  },
  /* ---- Tissage de forme complexe (T2) : même flux que sorts/invocation
     (MagicAction, kind:"complexForm"), mirroir exact des 3 clés ci-dessus
     mais scopé Résonance au lieu de Magie — un technomancien n'a pas MAG. ---- */
  /** Compétence utilisée pour tisser une forme complexe (p.252). */
  technoFormSkill: "Logiciels",
  /** SR5 : la forme complexe a un Niveau, choisi au tissage (1 à RES×3, p.252)
      — jumeau de `spellUsesForce`. Le panneau de MagicAction s'ouvre pour le
      choisir. (SR6 : formes sans Niveau → `false`, tissage direct.) */
  technoFormUsesLevel: true,
  /** Libellé du coût affiché sous la forme (le livre nomme l'objet) : SR5 = VT
      (Valeur de Tissage), SR6 = Technodrain. Lu par les renderers, neutre. */
  technoCostLabel: "VT",
  /** VT d'une forme (p.252) : Niveau + code de l'entrée (« N+2 »…), min 2 —
      `Magic.parseDrainMod` ignore la lettre, seul le modificateur signé
      compte : fonctionne tel quel sur "N±x" comme sur "P±x". `ctx.level` est
      le Niveau choisi (SR6 lit `ctx.castHits` pour son régime « succès »). */
  technoDrainValue(entry, ctx) {
    return Magic.drainValue(ctx.level, Magic.parseDrainMod(entry.vt));
  },
  /** Type de dégâts du Technodrain (p.252) : physique si les succès au
      tissage dépassent la Résonance, sinon étourdissant. */
  technoDrainType(ctx, pnj) {
    const res = Actor.attr(pnj, "RES");
    return (ctx.castHits || 0) > res ? "physical" : "stun";
  },
  ratingBadge: {
    field: "proRating",
    label: "Professionnalisme",
    options: null,
  },
  /** Réglage propre à SR5 remonté ici (prohibition n°1 : plus de
      `if (ed==='sr5')` dans settings.js). Reçoit le contrôleur Settings (S)
      pour lire l'état et réutiliser ses helpers de rendu. */
  settingsHTML(S) {
    const woundMod = S.get("woundMod", 3);
    return `<div class="settings-section">
      <h3>Malus de blessure</h3>
      <p>Les PNJ subissent normalement −1D par tranche de cases sur leur moniteur. Choisissez la fréquence.</p>
      <div class="stack stack--tight radio-group">
        ${S._radio("woundMod", "3", "−1D pour 3 cases (standard)", woundMod == 3)}
        ${S._radio("woundMod", "2", "−1D pour 2 cases", woundMod == 2)}
        ${S._radio("woundMod", "1", "−1D par case", woundMod == 1)}
        ${S._radio("woundMod", "0", "Pas de malus de blessure", woundMod == 0)}
      </div>
    </div>`;
  },
  /** Initiative chiffrée (base + dés) pour le tracker de combat : lue sur
      pnj.init/pnj.initDice, posés par generate() (Réaction + Intuition). */
  initiativeFor(pnj) {
    return { base: pnj.init, dice: pnj.initDice };
  },
  /** LA 4ᵉ CATÉGORIE D'ACTION (lot E4) — SR5 p.169-170.

      L'app ne connaissait que trois natures d'action (gratuite / simple /
      complexe, cf. `actionBudget`). Le livre en compte QUATRE : « il arrive
      qu'un personnage soit autorisé à agir en dehors de sa phase d'action. Ces
      rares cas sont appelés actions d'interruption ». Elles sont structurellement
      incompatibles avec le jeton de budget — elles ne consomment RIEN et se
      paient en SCORE D'INITIATIVE :

        « il peut agir en dehors de sa phase d'action, mais uniquement si son
        score d'initiative est SUPÉRIEUR au coût de l'action. Les actions
        d'interruption […] ne coûtent pas leur phase d'action au personnage. La
        réduction du score d'initiative se produit au moment où l'action a lieu.
        Un personnage ne peut pas utiliser une action d'interruption avant sa
        première phase d'action que s'il n'est pas surpris. » (p.169)

      D'où les trois clauses du contrat, toutes portées ici et lues à l'aveugle
      par le tracker : `initCost` (le prix), `initGate` (strictement supérieur —
      à 10 pile, la Défense totale est refusée) et `blockedByStatus` (le verrou
      « surpris », qui relie cette table au catalogue d'états du lot E1).

      ⚠ Le catalogue n'est PAS fermé : un pouvoir d'adepte (Parade de
      projectiles, p.309) est aussi une interruption. La signature prend `pnj`
      pour que ces sources s'y ajoutent sans changer le moteur.

      ✔ L'ENTRÉE MANQUANTE EST TROUVÉE (lot F1b). Ce commentaire portait depuis
      E4 un trou assumé : « Passer en défense totale matricielle » (p.242),
      listée « Interruption » à l'index des actions mais dont le coût
      d'initiative n'avait pas pu être vérifié — et on n'invente pas un coût
      (corollaire non négociable : aucun chiffre non calculé). Le dépouillement
      de la Matrice l'a rendu, verbatim p.242 :

        « Cette action permet de se défendre contre les actions d'Attaque et
        peut être effectuée à n'importe quel moment. La Volonté du personnage
        est ajoutée à sa réserve de dés pour tous les tests de défense contre
        une action matricielle (la Volonté est ajoutée une deuxième fois si
        l'attribut fait déjà partie de la réserve en question). Cette action
        RÉDUIT LE SCORE D'INITIATIVE DU PERSONNAGE DE 10 mais les effets durent
        pour le reste du tour de combat. »

      Le catalogue en compte donc NEUF, et non plus huit.

      ⚠ `when` N'EST PAS SYSTÉMATIQUE, PAR CHOIX (lot G, constat Suite G).
      Seules 2 des 9 entrées le posent — `conduiteEvasive` (il faut un
      véhicule) et `defenseSort` (il faut la compétence Contresort) — parce
      que ce sont les deux SEULES qui exigent une capacité précise. Les sept
      autres sont des manœuvres universelles (Bloquer, Esquiver, Parer,
      Intercepter, Manger la poussière, Défense totale, Défense totale
      matricielle) : n'importe quel combattant non Surpris peut les tenter,
      donc rien à gater. Une future entrée qui exigerait une capacité doit
      poser son propre `when`, sur ce même patron — ne pas l'omettre au
      prétexte que la majorité du catalogue s'en passe. */
  interruptActions(pnj) {
    return [
      { key: "fullDefense", label: "Passer en défense totale", initCost: 10, page: "p.170",
        ownControl: true, note: "+Volonté à la défense jusqu'à la fin du round" },
      { key: "bloquer", label: "Bloquer", initCost: 5, page: "p.170",
        note: "Bloque une attaque de mêlée — Combat à mains nues" },
      { key: "esquiver", label: "Esquiver", initCost: 5, page: "p.170",
        note: "Esquive une attaque de mêlée — Gymnastique" },
      { key: "parer", label: "Parer", initCost: 5, page: "p.170",
        note: "Pare une attaque de mêlée — compétence d'arme de mêlée" },
      { key: "intercepter", label: "Intercepter", initCost: 5, page: "p.170",
        note: "Intercepte un ennemi qui passe ou se retire d'une mêlée" },
      { key: "poussiere", label: "Manger la poussière", initCost: 5, page: "p.170",
        note: "Se jeter au sol sous un tir de couverture — étendu à la phase suivante" },
      // `when` (G4) — il faut quelque chose à conduire. `_hasVehicle` et non
      // `_hasRig` : le livre ne demande pas d'être RIGGER pour faire un écart
      // au volant, seulement d'être au volant (arbitrage utilisateur). Une
      // interface de contrôle sans engin ne suffit donc pas ici, alors qu'elle
      // suffit pour le domaine « pilotage » — deux questions, deux prédicats.
      { key: "conduiteEvasive", label: "Conduite évasive", initCost: 10, page: "p.205",
        when: (pnj) => EditionSR5._hasVehicle(pnj),
        note: "Équivalent véhicule de la défense totale : +Intuition en défense" },
      // `when` (lot G4) — LA COMPÉTENCE, pas la bonne volonté. Cette
      // interruption est celle du magicien ; elle s'affichait à tout le monde,
      // molosses compris, dans une feuille de neuf puces où chacune coûte à
      // lire. Le livre nomme sa réserve — « réserve = Contresort » — donc la
      // condition est écrite, elle n'était simplement portée par rien.
      //
      // ⚠ La compétence, pas l'attribut : `Magic.actionPool` rend
      // `compétence + MAG`, donc un nombre non nul chez un éveillé qui n'a
      // jamais appris le Contresort. C'est le même arbitrage que
      // `counterSpellFor` en SR6, où la compétence adéquate est Sorcellerie —
      // deux éditions, deux noms, un seul principe.
      { key: "defenseSort", label: "Défense contre sorts", initCost: 5, page: "p.297",
        when: (pnj) => (pnj.skills || []).some((s) => s && s.name === "Contresort"),
        note: "Seulement si le magicien n'a plus d'action gratuite — réserve = Contresort" },
      { key: "defenseMatricielle", label: "Défense totale matricielle", initCost: 10, page: "p.242",
        note: "+Volonté à toute défense contre une action matricielle (deux fois si la Volonté y est déjà) · 4 marks (propriétaire) · aucun test" },
    ];
  },
  /** Verrou p.169 : aucune interruption avant sa première phase d'action tant
      que le personnage est SURPRIS. La clé renvoyée est celle du catalogue
      d'états (lot E1) — le tracker interroge `Statuses`, aucune branche ici. */
  interruptBlockedBy: "surpris",
  /** DÉFENSES MULTIPLES (p.189) — « Si un personnage s'est déjà défendu au
      moins une fois DEPUIS SA DERNIÈRE PHASE D'ACTION, appliquez un
      modificateur cumulatif de −1 dé pour chaque test de défense additionnel. »
      ⚠ La frontière est la PHASE D'ACTION du personnage, pas le round : un
      combattant à plusieurs passes d'initiative remet son compteur à zéro à
      chacune. C'est exactement là que `_resetActions` travaille déjà. */
  multiDefense: { perDefense: 1, page: "p.189" },
  /** AJUSTER (p.166) — le seul bonus d'action que le livre CHIFFRE, donc le
      seul motorisable sans rien deviner. Contrat neutre lu par `Actions` et
      appliqué par `WeaponRoll` ; aucune branche d'édition côté renderer.

      « Chaque action ajuster octroie un modificateur de +1 dé à la réserve de
      dés et +1 à la Précision lors du test d'attaque. » — d'où `dice` ET
      `accuracy`, la Précision étant la LIMITE de succès en SR5.

      « Le bonus maximum qu'un personnage peut obtenir à l'aide d'actions
      ajuster successives (à sa réserve de dés et à sa limite) est égal à la
      moitié de sa Volonté, arrondie au supérieur. »

      `breaksOnOtherAction` — « les bénéfices sont perdus si le personnage
      effectue n'importe quelle autre action (ACTIONS GRATUITES INCLUSES) avant
      d'attaquer ». C'est la règle la plus sévère des deux éditions : toute
      autre action remet le cumul à zéro. L'app ne voit que les actions qu'on
      lui déclare — elle applique donc la règle sur ce qu'elle sait, et c'est
      déjà ce que le MJ vient de taper.

      ⚠ NON MOTORISÉ, et c'est dit sur la puce : « si le personnage utilise une
      lunette de visée ou un zoom, une action ajuster doit être utilisée pour
      calibrer l'équipement […] la première action ajuster ne fournit pas de
      bonus autre que celui de l'équipement ». L'app ne sait pas si l'arme
      porte une lunette NI si le MJ a déjà calibré : deviner retirerait un cran
      au premier Ajuster de la moitié des cas. Le rappel suffit. */
  aimModel: {
    key: "ajuster",
    dice: 1,
    accuracy: 1,
    max: (pnj) => Math.ceil((Actor.attr(pnj, "VOL") || 0) / 2),
    maxLabel: "moitié de la Volonté, arrondie au supérieur",
    breaksOnOtherAction: true,
    page: "p.166",
  },
  /** Défense totale (SR5 p.170) : action d'interruption qui ajoute la Volonté
      aux tests de défense jusqu'à la fin du round de combat, au coût de −10 au
      score d'initiative. Le tracker motorise le coût et lit le bonus ici —
      jamais une branche d'édition côté renderer.

      `actionCost: null` — p.170 : les actions d'interruption « ne coûtent pas
      leur phase d'action », elles se paient en SCORE D'INITIATIVE. Le budget
      de jetons n'est donc pas débité (miroir : SR6 la facture en majeure).

      `initGate: true` — même page : « il peut agir en dehors de sa phase
      d'action, mais uniquement si son score d'initiative est SUPÉRIEUR au coût
      de l'action ». Strictement supérieur : à 10 pile, la Défense totale est
      refusée. Le tracker refuse au lieu de ramener le score à 0. */
  fullDefenseFor(pnj) {
    return {
      label: "Défense totale",
      bonus: Actor.attr(pnj, "VOL"),
      initCost: 10,
      initGate: true,
      actionCost: null,
      note: "−10 Init · fin du round",
    };
  },
  /** LIMITE D'ATTAQUE (lot G4) — livre p.178-179, répété à chaque action
      d'attaque : « Le personnage ne peut effectuer AUCUNE AUTRE ACTION
      D'ATTAQUE durant la même PHASE D'ACTION. »

      ⚠ L'unité est la PHASE D'ACTION, pas le tour de combat — nuance qui compte
      exactement pour les personnages qui en ont plusieurs, c'est-à-dire les
      combattants augmentés qu'on croise le plus. Un samouraï à trois passes
      attaque trois fois dans le tour, une fois par phase, et c'est réglementaire.
      C'est aussi la frontière que le livre retient pour les défenses multiples
      (p.189) et que `_resetActions` motorise déjà.

      `buys` absent : en SR5, RIEN n'achète une seconde attaque dans la même
      phase. Le livre l'interdit sans contrepartie — la seconde attaque vient
      d'une seconde passe d'initiative, pas d'une dépense. */
  attackLimit: {
    n: 1,
    counted: true, // catalogue d'actions + `useAction` : l'app sait compter
    scope: "phase",
    scopeLabel: "cette phase d'action",
    page: "p.178",
    why: "aucune autre action d'attaque durant la même phase d'action",
  },
  /** CONTRESORT (lot G4) — livre p.297, verbatim : « Contresort offre au
      magicien DEUX BÉNÉFICES, la défense contre sorts et la Dissipation. »

      ⚠ Ne pas réduire Contresort à « défense contre sorts » : c'est un de ses
      deux usages, et les deux ne roulent pas le même test.

      ── 1. DÉFENSE CONTRE SORTS — une RÉSERVE, pas un jet ────────────────────
      « Chaque tour de combat, la réserve de dés de défense contre sorts est
      égale à la compétence Contresort. […] Il doit décider du nombre de dés de
      cette réserve qu'il compte allouer à cette défense […] La réserve de dés
      est rafraîchie au début de chaque tour de combat. »

      C'est donc un COMPTEUR qui se dépense par portions au fil du tour, pas un
      bouton qui lance des dés — le même objet que l'Atout ou le chargeur, et il
      se modélise comme eux. Les dés alloués s'ajoutent au test de défense des
      protégés, jusqu'à Magie personnes, le magicien inclus s'il le veut.

      « Déclarer cette protection est une ACTION GRATUITE ou, si le magicien
      n'en a plus, une action d'interruption qui réduit son score d'initiative
      de 5. » La porte d'interruption existe déjà (`defenseSort` ci-dessus) :
      elle est le cas de repli que le livre nomme, pas le geste principal.

      ── 2. DISSIPATION — un test opposé, et du Drain ─────────────────────────
      « Le test de dissipation oppose Contresort + Magie [Astral] du magicien à
      Puissance du sort ciblé + Magie de son lanceur. » Contre un sort MAINTENU
      ou ACTIVÉ, pas contre une attaque en cours. Et « quelle que soit l'issue,
      le magicien qui dissipe subit le Drain du sort comme s'il l'avait lancé
      lui-même » — ce que l'app annonce et n'applique pas : elle ne connaît ni
      la Puissance du sort visé ni son lanceur.

      La compétence, ici, s'appelle vraiment Contresort — contrairement à SR6 où
      Sorcellerie couvre les deux. C'est tout l'intérêt de faire porter le nom
      par l'édition. */
  counterspellFor(pnj) {
    if (!pnj || pnj._adhoc) return null;
    const skill = "Contresort";
    const sk = (pnj.skills || []).find((s) => s && s.name === skill);
    if (!sk) return null;
    if (this.arcaneLock(pnj, "magic") !== null) return null;
    const indice = Number(sk.val) || 0;
    const mag = Actor.attr(pnj, "MAG") || 0;
    return {
      label: "Contresort",
      skill,
      page: "p.297",
      // Aucun jeton d'action : la déclaration est GRATUITE. Le repli en
      // interruption vit dans `interruptActions` et se paie en initiative.
      actionKey: null,
      cost: "action gratuite — ou interruption (−5 init) s'il n'en reste plus",
      uses: [
        {
          key: "defense",
          label: "Défense contre sorts",
          // `reserve` et non `pool` : ces dés ne se LANCENT pas, ils s'ajoutent
          // au test de défense d'un autre. Le compteur se dépense par portions.
          reserve: indice,
          roll: null,
          vs: null,
          note: `Réserve = indice de ${skill} (${indice}), rafraîchie à chaque tour de combat. Les dés alloués s'ajoutent au test de défense des protégés — jusqu'à ${mag || "Magie"} personne${mag > 1 ? "s" : ""}, le magicien inclus s'il le souhaite`,
        },
        {
          key: "dissipation",
          label: "Dissipation",
          pool: Magic.actionPool(pnj, skill, "sr5"),
          roll: `${skill} + Magie [Astral]`,
          vs: "Puissance du sort + Magie de son lanceur",
          note: "Contre un sort MAINTENU ou ACTIVÉ. Chaque succès excédentaire retire un succès excédentaire au lanceur ; à zéro, le sort s'achève. ⚠ Le magicien qui dissipe subit le Drain du sort, succès ou non",
        },
      ],
    };
  },
  /** Spec d'un combattant CI lancé dans l'initiative (fiche CI minimale +
      jeton Matrice). Init du livre SR5 : indice du serveur ×2 + 4D6 (p.249).
      La règle vit ici (prohibition n°1) ; Encounter lit le spec neutre. */
  icCombatant(ic, srv) {
    return { name: ic.label, initBase: srv.indice * 2, initDice: 4 };
  },
  /** Budget d'actions par phase d'action (= passe d'init, déjà motorisée)
      — vérifié Livre de Règles p.164 : 2 actions simples OU 1 complexe, + 1
      gratuite.

      ⚠ LE « OU » (lot F1). Ces trois rangées ne sont PAS indépendantes : le
      livre accorde « 2 actions simples OU 1 complexe », soit deux actions
      payables et non trois. Tant qu'aucune action n'avait de nom, l'app ne
      pouvait pas débiter juste et laissait l'arbitrage au MJ ; ce commentaire
      disait « le "ou" est laissé au jugement du MJ ».

      Ce n'est plus nécessaire. Le coût vit maintenant dans `actionModel`, et
      toute action COMPLEXE y déclare `[{complex:1},{simple:2}]` : la choisir
      noircit les trois jetons d'un coup. L'app n'arbitre rien — elle applique
      un coût que le livre écrit. Le budget, lui, reste la simple photographie
      des rangées, lue à l'aveugle par le tracker.

      Les jetons restent tappables un par un : le MJ garde la main sur les cas
      limites (bras cybernétique, atout qui déroge) sans que l'app ait à les
      connaître. */
  actionBudget() {
    return [
      { key: "simple", label: "Simples", total: 2 },
      { key: "complex", label: "Complexe", total: 1 },
      { key: "free", label: "Gratuite", total: 1 },
    ];
  },
  /** CATALOGUE D'ACTIONS (lot F1) — tables p.164-168, lu par `Actions` via ce
      contrat neutre, comme `statusModel` l'est par `Statuses`.

      TROIS natures ici, pas quatre : les actions d'INTERRUPTION gardent leur
      propre contrat (`interruptActions`) parce qu'elles ne consomment AUCUN
      jeton — « elles ne coûtent pas leur phase d'action » (p.170), elles se
      paient en score d'initiative. Les mélanger à ce catalogue reviendrait à
      leur inventer un coût qu'elles n'ont pas.

      `cost` en LISTE — c'est ici que le « ou » du livre se règle : toute
      complexe déclare `[{complex:1},{simple:2}]`, cf. le commentaire
      d'`actionBudget` juste au-dessus.

      `shot` — l'action est un TIR. Drapeau propre à SR5 : le recul progressif
      (p.178) s'accumule tant que le personnage tire et se remet à zéro dès
      qu'il « dépense une action simple ou complexe pour AUTRE CHOSE que faire
      feu ». Sans actions nommées, cette remise à zéro n'était pas motorisable.
      SR6 n'a pas ce drapeau : le Score Offensif y a remplacé le recul.

      `reload` — le rôle de l'action dans le cycle de rechargement (lot F2) :
      "eject" retire, "insert" met en place, "full" recharge d'un geste. Le
      livre facture le chargeur amovible (c) en DEUX actions simples (p.169,
      « retire OU insère »), soit la phase d'action entière — sauf smartgun, où
      l'éjection devient gratuite. */
  actionModel: {
    /* ---- DOMAINES (lot F5b, complétés au lot G1) : où ce PNJ peut-il
       seulement AGIR ? -----------------------------------------------------
       46 des 76 actions SR5 sont magiques, matricielles ou de pilotage. Sur
       l'écrasante majorité des PNJ — un ganger, un vigile, un molosse — elles
       ne serviront JAMAIS : proposer « Lancer un sort » à qui n'a pas une once
       de Magie, c'est du bruit qui coûte à chaque ouverture de feuille.

       Le prédicat vit ici et pas dans le magasin neutre (prohibition n°1) :
       lui ne sait pas ce qu'est un cyberdeck. Le combat n'a pas d'entrée —
       personne n'a besoin d'une condition pour frapper.

       ⚠ G1 — CE BLOC ÉTAIT À MOITIÉ MORT EN SR5, et le commentaire qu'il
       portait (recopié de sr6.js, « 44 des 76 actions SR6… ») expliquait le
       catalogue d'une AUTRE édition. Le prédicat `magie` était déclaré, testé
       à chaque ouverture de feuille — et ne pouvait rien fermer, faute d'une
       seule entrée portant `domain: "magie"` : SR5 ne sort pas la magie dans
       une table à part, et F1b en avait conclu qu'il n'y avait « rien à
       ajouter côté magie ». Conclusion juste sur le CATALOGUE (aucune action
       manquait), fausse sur le RANGEMENT : les cinq gestes éveillés restaient
       en Combat, donc proposés à tout le monde, molosses compris. Et comme
       `closedDomains` ne compte que les rubriques non vides, rien ne le
       signalait — la magie ne se masquait pas, et ne disait pas qu'elle ne se
       masquait pas. Les cinq entrées portent désormais leur domaine. */
    domains: {
      magie: {
        why: "ce PNJ n'a ni Magie, ni sort, ni pouvoir",
        when: (pnj) =>
          (Actor.attr(pnj, "MAG") || 0) > 0 ||
          !!(pnj.spells && pnj.spells.length) ||
          !!(pnj.powers && pnj.powers.length) ||
          !!pnj.tradition,
      },
      matrice: {
        why: "ce PNJ n'a ni cyberjack, ni cyberdeck, ni Résonance",
        // ⚠ `ItemResolver.itemStr` et non `String` (lot G1) : un item
        // d'équipement peut être un OBJET (`{ str, cat, rating }`) depuis que
        // les catégories existent, et `String(objet)` rend « [object Object] ».
        // Le motif ne pouvait donc pas voir un cyberdeck ajouté depuis
        // l'éditeur — seulement ceux saisis en chaîne nue. Même helper que
        // partout ailleurs dans le projet.
        when: (pnj) =>
          (Actor.attr(pnj, "RES") || 0) > 0 ||
          !!pnj.cyberdeck ||
          !!pnj.persona ||
          !!(pnj.complexForms && pnj.complexForms.length) ||
          /cyberjack|cyberdeck/i.test((pnj.equip || []).map((i) => ItemResolver.itemStr(i)).join(" ")),
      },
      /* RÉSONANCE (G1) — le technomancien SEUL. « Matrice » reste ouverte aux
         deux publics, et c'est juste : le livre p.252 fait jouer au
         technomancien les mêmes actions matricielles, par la Résonance. Mais
         sept d'entre elles ne sont pas les mêmes — sprites et formes complexes
         n'existent que pour lui. Un decker y était renvoyé vers une chip
         ✦ Sprite absente de sa fiche. */
      resonance: {
        why: "ce PNJ n'a ni Résonance, ni forme complexe, ni persona",
        when: (pnj) =>
          (Actor.attr(pnj, "RES") || 0) > 0 ||
          !!pnj.persona ||
          !!(pnj.complexForms && pnj.complexForms.length),
      },
      // PILOTAGE (G1) — « Plonger dans un véhicule (rigger) » exige, dans la
      // phrase même du livre, « un câblage de contrôle de véhicules ET un
      // véhicule adapté ». Le prédicat est donc une DISJONCTION de ce que la
      // fiche peut porter : l'interface, ou l'engin. Sans l'un ni l'autre, le
      // geste n'existe pas pour ce PNJ.
      //
      // `Vehicles.matchItem` est le point unique déjà utilisé par la rangée de
      // chips « Drones & véhicules » de la zone Combat : si l'app sait déployer
      // une fiche pour cet item, elle sait qu'il y a quelque chose à piloter.
      // Redemander à un second parseur ce que celui-là sait déjà les ferait
      // diverger (la leçon d'E0).
      pilotage: {
        why: "ce PNJ n'a ni drone, ni véhicule, ni interface de rigger",
        when: (pnj) => EditionSR5._hasRig(pnj),
      },
    },
    catalog: [
      /* ---------------- ACTIONS GRATUITES (9) ---------------- */
      { key: "attaquesMultiples", name: "Attaques multiples", cost: [{ key: "free", n: 1 }], quick: true, combine: "attaque", lines: [
        "Attaquer plusieurs cibles en une seule action en divisant sa réserve de dés",
        "À combiner avec faire feu, lancer une arme, attaque de mêlée ou lancement de sort",
      ] },
      { key: "changerModeAppareilConnecte", name: "Changer le mode d'un appareil connecté", cost: [{ key: "free", n: 1 }], lines: [
        "Activer, désactiver ou changer le mode d'un équipement relié par interface neurale directe",
        "Inclut le cyberware, le mode de tir d'un smartgun, la dispersion d'un shotgun, le mode caché d'un commlink",
      ] },
      { key: "cibler", name: "Cibler", cost: [{ key: "free", n: 1 }], quick: true, combine: "attaque", lines: [
        "Viser une partie vulnérable de la cible (tir ciblé)",
        "À combiner avec faire feu, lancer une arme ou attaque de mêlée",
      ] },
      // Le livre : « Courir est une action gratuite, cela impose les
      // modificateurs de course » — c'est-à-dire l'état « En course », que le
      // catalogue E1 portait déjà. Rien ne l'ÉTEINT : le personnage cesse de
      // courir quand le MJ le décide, d'où le ✕ de la pastille et pas une
      // horloge inventée.
      { key: "courir", name: "Courir", cost: [{ key: "free", n: 1 }], quick: true,
        sets: [{ status: "course", level: 1 }], lines: [
        "Impose les modificateurs de course",
      ] },
      { key: "direPhrase", name: "Dire / envoyer une phrase", cost: [{ key: "free", n: 1 }], lines: [
        "Une courte phrase verbale, ou un court message par interface neurale directe",
        "Chaque phrase supplémentaire coûte une action gratuite de plus",
      ] },
      { key: "ejecterChargeurSmartgun", name: "Éjecter le chargeur (smartgun)", cost: [{ key: "free", n: 1 }], reload: "eject", via: "rechargement", lines: [
        "Connecté à un système smartgun prêt : éjection par commande mentale",
        "Il faudra encore une action simple pour insérer un chargeur plein",
      ] },
      { key: "faireGeste", name: "Faire un geste", cost: [{ key: "free", n: 1 }], lines: [
        "Communiquer par quelques gestes rapides",
        "Qui n'est pas familier de la communication gestuelle teste l'Intuition (2) pour comprendre",
      ] },
      { key: "lacherObjet", name: "Lâcher un objet", cost: [{ key: "free", n: 1 }], lines: [
        "Lâcher un objet tenu — les deux d'un coup s'il en tient un dans chaque main",
      ] },
      // `sets` (F4) + `forbids` sur Surpris (F3b, trou trouvé en faisant F4) :
      // le livre nomme l'action et la condition, sans rien à arbitrer.
      { key: "seJeterAuSol", name: "Se jeter au sol", cost: [{ key: "free", n: 1 }], quick: true,
        sets: [{ status: "etendu", level: 1 }], lines: [
        "S'agenouiller ou se jeter au sol",
        "Impossible si le personnage est Surpris",
      ] },

      /* ---------------- ACTIONS SIMPLES (16) ---------------- */
      { key: "ajuster", name: "Ajuster", cost: [{ key: "simple", n: 1 }], quick: true, lines: [
        "+1 dé à la réserve et +1 à la Précision du test d'attaque",
        "Cumulable, y compris sur plusieurs phases et tours — mais perdu si une autre action (même gratuite) intervient avant d'attaquer",
        "Bonus maximum égal à la moitié de la Volonté, arrondie au supérieur",
        "Requise pour calibrer une lunette de visée ou un zoom (la première n'apporte alors que le bonus de l'équipement)",
      ] },
      { key: "changerPerception", name: "Changer de perception", cost: [{ key: "simple", n: 1 }], domain: "magie", lines: [
        "Basculer sa perception entre le monde physique et l'astral",
      ] },
      { key: "changerModeAppareil", name: "Changer le mode d'un appareil", cost: [{ key: "simple", n: 1 }], lines: [
        "Activer, désactiver ou changer le mode d'un équipement, par interrupteur réel ou virtuel",
      ] },
      { key: "degainerRapidement", name: "Dégainer rapidement", cost: [{ key: "simple", n: 1 }], lines: [
        "Dégainer un pistolet, une arme comparable ou une petite arme de jet et tirer immédiatement",
        "Test de Compétence d'arme + Réaction [physique] (3) — seuil 2 avec un holster rapide",
        "Échec : l'arme est dégainée mais le tir n'a pas lieu. Complication : l'arme est coincée ou tombe",
        "Ne permet pas un mode de tir qui exige une action complexe",
      ] },
      { key: "ejecterChargeur", name: "Éjecter un chargeur", cost: [{ key: "simple", n: 1 }], reload: "eject", via: "rechargement", lines: [
        "Retirer un chargeur d'une arme prête",
        "Une seconde action simple est nécessaire pour insérer un chargeur plein",
      ] },
      { key: "encocherFleche", name: "Encocher une flèche", cost: [{ key: "simple", n: 1 }], reload: "insert", via: "rechargement", lines: [
        "Encocher une flèche dans un arc prêt — une seconde action simple est nécessaire pour tirer",
      ] },
      { key: "faireFeuSimple", name: "Faire feu (CC, SA, TR, TA)", viaWeapon: true, family: "ranged", cost: [{ key: "simple", n: 1 }], quick: true, shot: true, lines: [
        "Coup par coup, semi-automatique, tir en rafale (3 balles) ou tir automatique (6 balles)",
        "Aucune autre action d'attaque durant la même phase d'action",
      ] },
      { key: "insererChargeur", name: "Insérer un chargeur", cost: [{ key: "simple", n: 1 }], reload: "insert", via: "rechargement", lines: [
        "Insérer un chargeur dans une arme à feu prête, uniquement après avoir éjecté l'ancien",
      ] },
      { key: "lancerArme", name: "Lancer une arme", viaWeapon: true, weaponMatch: /grenade|shuriken|étoile|javelot|boomerang|de jet\b/i, cost: [{ key: "simple", n: 1 }], lines: [
        "Lancer une arme prête",
        "Aucune autre action d'attaque durant la même phase d'action",
      ] },
      { key: "observerEnDetail", name: "Observer en détail", cost: [{ key: "simple", n: 1 }], lines: [
        "Autorise un test de Perception",
      ] },
      { key: "prendrePoserObjet", name: "Prendre / poser un objet", cost: [{ key: "simple", n: 1 }], lines: [
        "Prendre un objet à portée ou en poser un, en y faisant attention",
        "Lâcher un objet est gratuit, mais un objet lâché risque plus d'être endommagé",
      ] },
      { key: "preparerArme", name: "Préparer une arme", cost: [{ key: "simple", n: 1 }], lines: [
        "Sortir l'arme de son holster ou de son fourreau, la saisir, la préparer",
        "Une arme doit être prête avant de pouvoir être utilisée",
        "Une arme mal rangée peut exiger une action complexe, au jugement du MJ",
        "Petites armes de jet : autant que la moitié de l'Agilité, arrondie au supérieur",
      ] },
      // ⚠ PLANCHER : SR5 a deux crans (partiel +2, bon couvert +4) et l'app ne
      // voit pas l'abri. Elle pose le premier, le MJ monte d'un tap.
      { key: "seMettreACouvert", name: "Se mettre à couvert", cost: [{ key: "simple", n: 1 }], quick: true,
        sets: [{ status: "couvert", level: 1, note: "couvert partiel posé — passez à II pour un bon couvert" }], lines: [
        "Gagne le bonus de couvert sur les tests de défense tant que le personnage reste derrière",
        "Impossible si le personnage est Surpris",
      ] },
      { key: "seRelever", name: "Se relever", cost: [{ key: "simple", n: 1 }], quick: true,
        sets: [{ status: "etendu", level: 0 }], lines: [
        "Un personnage couché ou accroupi se relève",
        "Avec un malus de blessure : test de Constitution + Volonté (2), modificateurs de blessure compris",
      ] },
      { key: "tirerArc", name: "Tirer à l'arc", viaWeapon: true, weaponMatch: /\barcs?\b|arbalète/i, cost: [{ key: "simple", n: 1 }], shot: true, lines: [
        "Tirer une flèche déjà encochée",
      ] },
      { key: "utiliserObjetSimple", name: "Utiliser un objet simple", cost: [{ key: "simple", n: 1 }], lines: [
        "Un objet utilisable d'un simple mouvement : un doigt, un bouton, une icône",
      ] },

      /* ---------------- ACTIONS COMPLEXES (11) ----------------
         Toutes déclarent le « ou » du livre : 1 complexe = les 2 simples. */
      // ⚠ `maySet` et NON `sets` — première utilisation du cran intermédiaire
      // en SR5. « En mêlée » (−3 aux attaques à distance, p.179) traduit
      // l'ENGAGEMENT dans un corps à corps, pas le fait d'avoir frappé : le
      // livre ne l'écrit pas dans la phrase de l'action, et l'engagement se
      // rompt par un mouvement que l'app ne voit pas. Le déduire d'une attaque
      // serait « déduire un état d'une situation observée », que l'amendement
      // R4 du lot F4 interdit explicitement. L'app le PROPOSE, le MJ tranche —
      // et il annonce à voix haute l'état de l'adversaire, que l'app ne pose
      // jamais (la table se joue en physique, aucun sélecteur de cible).
      { key: "attaquerMelee", name: "Attaquer en mêlée", viaWeapon: true, family: "melee", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], quick: true,
        maySet: [{ status: "melee", level: 1, when: "si le corps à corps s'engage — l'adversaire l'est aussi, à annoncer" }], lines: [
        "Une attaque en mêlée",
      ] },
      { key: "bannirEsprit", name: "Bannir un esprit", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "magie", via: "bannissement", lines: [
        "Tenter de bannir un esprit",
      ] },
      { key: "faireFeuComplexe", name: "Faire feu (RSA, RL, TA)", viaWeapon: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], quick: true, shot: true, lines: [
        "Rafale semi-automatique (3 balles), rafale longue (6 balles) ou tir automatique (10 balles)",
      ] },
      { key: "faireFeuMonte", name: "Faire feu (arme montée / de véhicule)", viaWeapon: true, weaponMatch: /monté|tourelle|de véhicule/i, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], shot: true, lines: [
        "Faire feu avec une arme de véhicule ou montée sur un véhicule, prête",
      ] },
      { key: "invoquerEsprit", name: "Invoquer un esprit", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "magie", via: "invocation", lines: [
        "Invoquer un esprit pour l'assister",
      ] },
      { key: "lancerSort", name: "Lancer un sort", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "magie", via: "sorts", lines: [
        "Lancer un sort",
      ] },
      { key: "projectionAstrale", name: "Passer en projection astrale", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "magie", lines: [
        "Projeter son esprit dans l'espace astral",
      ] },
      /* ---- COURSE-POURSUITE (p. 204-205) — QUATRE actions qui manquaient.
         « Toutes les actions de course-poursuite sont des actions
         complexes. » Seule « Conduite évasive » était au catalogue, et par
         une autre porte : c'est une INTERRUPTION (−10 init), elle vit dans
         `interruptActions`. Les quatre ci-dessous se jouent au tour du
         pilote, et deux d'entre elles exigent la portée courte — la piste ⇉
         le rappelle, elle ne l'interdit pas (le MJ tranche). */
      { key: "cascade", name: "Cascade (course-poursuite)", cost: [{ key: "complex", n: 1 }], domain: "pilotage", lines: [
        "Manœuvre folle pour semer : seuil selon l'environnement et le terrain",
        "Réussie ⇒ tous les poursuivants refont le même test · ratée ⇒ véhicule hors de contrôle",
        "Un poursuivant qui rate s'éloigne d'une catégorie ; déjà à portée extrême, il perd la cible",
      ] },
      { key: "couperRoute", name: "Couper la route (portée courte)", cost: [{ key: "complex", n: 1 }], domain: "pilotage", lines: [
        "Test opposé de Compétence de véhicule + RÉA [Maniabilité]",
        "Succès ⇒ la cible refait un test de pilotage pour éviter l'accident, seuil = succès excédentaires",
      ] },
      { key: "percuter", name: "Percuter (portée courte)", cost: [{ key: "complex", n: 1 }], domain: "pilotage", lines: [
        "Test opposé [Vitesse ou Maniabilité selon l'environnement]",
        "Succès ⇒ collision : la cible encaisse la Structure de l'attaquant + succès nets",
        "L'attaquant encaisse la moitié de sa propre Structure",
      ] },
      { key: "rattraper", name: "Rattraper / Prendre de l'avance", cost: [{ key: "complex", n: 1 }], domain: "pilotage", lines: [
        "Change la portée d'engagement d'un nombre de niveaux égal à l'Accélération",
        "Test [Vitesse ou Maniabilité] au seuil de manœuvre · +1 niveau par succès excédentaire",
      ] },
      { key: "plongerVehicule", name: "Plonger dans un véhicule (rigger)", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "pilotage", lines: [
        "Avec un câblage de contrôle de véhicules et un véhicule adapté : plonger dedans pour le contrôler",
      ] },
      { key: "rechargerArme", name: "Recharger une arme", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], reload: "full", via: "rechargement", lines: [
        "Armes à bande, canon basculant, barillet, tambour, magasin interne, chargement par le canon, ou chargeur rapide",
        "Le chargeur amovible (c), lui, se recharge en DEUX actions simples : éjecter puis insérer",
      ] },
      // `sets` comme « Courir » : sprinter, c'est courir plus vite — « Sprinter
      // permet à un personnage d'augmenter sa VITESSE DE COURSE » (p.169), et
      // « dès que le personnage a dépassé sa vitesse de marche, on considère
      // qu'il court jusqu'à la fin du tour de combat, et est soumis aux
      // modificateurs » (p.163). La conséquence est mécanique et écrite, pas
      // déduite d'une situation observée : c'est le cas que l'amendement R4 du
      // lot F4 autorise.
      { key: "sprinter", name: "Sprinter", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }],
        sets: [{ status: "course", level: 1 }], lines: [
        "Augmenter sa vitesse de course, avec un test de course",
        "Dépasser sa vitesse de marche met « En course » jusqu'à la fin du tour",
      ] },
      { key: "utiliserCompetence", name: "Utiliser une compétence", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], lines: [
        "Utiliser une compétence",
      ] },

      /* ================ ACTIONS MATRICIELLES (lot F1b) — table p.165 ========
         SR5 ne sort PAS la magie dans une table à part : lancer un sort,
         invoquer, bannir, se projeter, changer de perception, activer un focus
         sont déjà dans les listes gratuite/simple/complexe ci-dessus. Il n'y
         avait donc rien à ajouter côté magie — seulement côté Matrice.

         ⚠ SIX natures ici, pas trois. Outre gratuite/simple/complexe, le livre
         classe deux actions en VARIABLE (« Contrôler un appareil »,
         « Rechercher des données ») et une en INTERRUPTION. Les variables
         portent `variable: true` et ne débitent RIEN : leur coût dépend de la
         situation, et inventer un jeton serait pire que n'en poser aucun.
         L'interruption, elle, vit dans `interruptActions` — elle ne consomme
         aucun jeton (cf. son commentaire).

         ⚠ CONTRADICTION DU LIVRE, signalée plutôt que masquée : « Planter un
         programme » est donné COMPLEXE dans la liste d'actions (p.165) et
         SIMPLE dans la table récapitulative par attribut (p.245). On retient la
         liste d'actions, qui est l'index de référence des types. */
      /* ── LÉGALITÉ DES ACTIONS MATRICIELLES (relevé 2026-09-05, p.245) ──
         `illegal: true` marque les actions dont la LIMITE est Attaque ou
         Corruption. C'est la définition du livre, mot pour mot (p.233) : « au
         moment où il effectue une action illégale (d'Attaque ou de
         Corruption), il obtient un Score de Surveillance […] son SS augmente
         du nombre de succès que la cible obtient à son test de défense ».
         Le drapeau ne fait donc pas monter le SS tout seul : il dit QUAND le
         proposer, et le nombre vient de la table (l'app ne connaît pas les
         succès de la défense).

         Deux coquilles du livre tranchées ici plutôt que recopiées :
         · « Effacer une signature matricielle » figure DEUX FOIS dans la table
           des limites, sous Attaque ET sous Firewall. Son entrée propre
           (p.240) écrit « Informatique + Résonance [Attaque] » : c'est donc
           Attaque, et SR6 la classe illégale aussi.
         · « Imiter un ordre » (texte p.241) et « Falsifier un ordre »
           (table p.245) sont la même action sous deux noms VF. */
      { key: "mxChargerProgramme", name: "Charger un programme", cost: [{ key: "free", n: 1 }], domain: "matrice", lines: ["Charge un programme dans le cyberdeck"] },
      { key: "mxEchangerAttributs", name: "Échanger deux attributs matriciels", cost: [{ key: "free", n: 1 }], domain: "matrice", lines: ["Permute deux attributs du persona"] },
      { key: "mxDesactiverProgramme", name: "Désactiver un programme", cost: [{ key: "free", n: 1 }], domain: "matrice", lines: ["Décharge un programme actif"] },
      { key: "mxRemplacerProgramme", name: "Remplacer un programme en cours", cost: [{ key: "free", n: 1 }], domain: "matrice", lines: ["Substitue un programme en mémoire à un programme actif"] },

      { key: "mxAppelerSprite", name: "Appeler / renvoyer un sprite", cost: [{ key: "simple", n: 1 }], domain: "resonance", lines: ["Convoque ou congédie un sprite enregistré"] },
      { key: "mxChangerIcone", name: "Changer son icône", cost: [{ key: "simple", n: 1 }], domain: "matrice", lines: ["Modifie l'apparence de son icône"] },
      { key: "mxEnvoyerMessage", name: "Envoyer un message", cost: [{ key: "simple", n: 1 }], domain: "matrice", lines: ["Envoie un message matriciel"] },
      { key: "mxVerifierSurveillance", name: "Vérifier son Score de Surveillance", illegal: true, cost: [{ key: "simple", n: 1 }], domain: "matrice", lines: ["Consulte son Score de Surveillance courant"] },

      /* ══ DATA TRAILS — nouvelles actions matricielles (p. 185) ══
         Le supplément Matrice de SR5 n'en ajoute que DEUX, et c'est la bonne
         nouvelle : le reste de son chapitre est du programme et de la
         configuration de deck, pas de l'action.

         `illegal` se déduit de la LIMITE, comme partout en SR5 (p. 233,
         « action illégale d'Attaque ou de Corruption ») : Inversion des
         entrées/sorties teste [Corruption] ⇒ illégale ; Remonter un rétrolien
         teste [Traitement de données] ⇒ légale. On ne lit pas une étiquette,
         on lit le test — c'est ce que fait la table des limites du livre. */
      { key: "mxInversionES", name: "Inversion des entrées/sorties", illegal: true, cost: [{ key: "complex", n: 1 }], domain: "matrice",
        source: "Data Trails", lines: [
          "Logiciels + Logique [Corruption] contre Logique + Firewall · 3 marks requises",
          "Intervertit UNE commande d'entrée avec UNE commande de sortie sur un seul appareil",
          "Jamais de reprogrammation complète — « une seule touche » · rebooter l'appareil restaure le code"] },
      { key: "mxRemonterRetrolien", name: "Remonter un rétrolien", cost: [], variable: true, domain: "matrice",
        source: "Data Trails", lines: [
          "Test étendu d'Informatique + Intuition [Traitement de données], 30 minutes · mark de propriétaire",
          "Sur une GRILLE seulement, jamais dans un serveur · la mark doit avoir été repérée (Perception matricielle)",
          "Seuil = 10 + l'indice de Corruption du persona qui a marké — il évolue si cet indice change",
          "Cible en mode silencieux : la piste s'arrête à proximité, et le pisteur le sait"] },
      { key: "mxChangerInterface", name: "Changer de mode d'interface", cost: [{ key: "simple", n: 1 }], domain: "matrice", lines: ["Bascule entre RA et RV"] },
      { key: "mxOrdreSprite", name: "Donner un ordre à un sprite", cost: [{ key: "simple", n: 1 }], domain: "resonance", lines: ["Commande un sprite sous ses ordres"] },
      { key: "mxInviterMarkage", name: "Inviter au markage", cost: [{ key: "simple", n: 1 }], domain: "matrice", lines: ["Autorise volontairement une mark sur son persona"] },
      { key: "mxSeDebrancher", name: "Se débrancher", cost: [{ key: "simple", n: 1 }], domain: "matrice", lines: ["Quitte la Matrice"] },

      { key: "mxControlerAppareil", name: "Contrôler un appareil", cost: [], variable: true, domain: "matrice", lines: [
        "Type d'action VARIABLE : il dépend de l'appareil et de ce qu'on lui demande",
      ] },
      { key: "mxRechercherDonnees", name: "Rechercher des données", cost: [], variable: true, domain: "matrice", lines: [
        "Type d'action VARIABLE : test étendu dont la durée dépend de l'obscurité de l'information",
      ] },

      { key: "mxBrouiller", name: "Brouiller les signaux", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Brouille les communications d'une zone"] },
      { key: "mxCompilerSprite", name: "Compiler un sprite", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "resonance", via: "compilation", lines: ["Compile un sprite et négocie ses tâches"] },
      { key: "mxDecompilerSprite", name: "Décompiler un sprite", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "resonance", via: "decompilation", lines: ["Tente de dissoudre un sprite"] },
      { key: "mxDesamorcerBombe", name: "Désamorcer une bombe matricielle", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Neutralise une bombe matricielle repérée"] },
      { key: "mxEditerFichier", name: "Éditer un fichier", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Crée, modifie, copie ou supprime un fichier"] },
      { key: "mxEffacerMark", name: "Effacer une mark", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", via: "matrice", lines: ["Retire une mark posée sur une icône"] },
      { key: "mxEffacerSignature", name: "Effacer une signature matricielle", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Efface la trace laissée par une action matricielle"] },
      { key: "mxEntrerServeur", name: "Entrer / sortir d'un serveur", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Franchit la frontière d'un serveur"] },
      { key: "mxFormaterAppareil", name: "Formater un appareil", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Reformate un appareil pour en changer le propriétaire"] },
      { key: "mxFureter", name: "Fureter", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Fouille un serveur à la recherche de fichiers"] },
      { key: "mxHackerVolee", name: "Hacker à la volée", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", via: "matrice", lines: ["Pose une mark en discrétion, sans autorisation"] },
      { key: "mxImiterOrdre", name: "Imiter un ordre", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Fait passer un ordre pour légitime auprès d'un appareil"] },
      { key: "mxInscrireSprite", name: "Inscrire un sprite", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "resonance", lines: ["Enregistre durablement un sprite compilé"] },
      { key: "mxPasserForce", name: "Passer en force", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Pose une mark par la force, en privilégiant l'Attaque"] },
      { key: "mxPerceptionMatricielle", name: "Perception matricielle", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Analyse un objet matriciel ou scanne les environs"] },
      { key: "mxPicDonnees", name: "Pic de données", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", via: "matrice", lines: ["Attaque matricielle infligeant des dommages"] },
      { key: "mxPiraterFichier", name: "Pirater un fichier", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Lève la protection d'un fichier"] },
      { key: "mxPisterIcone", name: "Pister une icône", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Localise physiquement le porteur d'une icône"] },
      { key: "mxPlanterProgramme", name: "Planter un programme", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", via: "matrice", lines: [
        "Met hors service un programme actif de la cible",
        "⚠ Le livre le donne complexe p.165 et simple p.245 — on retient la liste d'actions",
      ] },
      { key: "mxPlongerVehicule", name: "Plonger dans un véhicule interfacé", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Prend le contrôle direct d'un véhicule interfacé"] },
      { key: "mxPoserBombe", name: "Poser une bombe matricielle", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Piège un fichier ou un appareil"] },
      { key: "mxRebooter", name: "Rebooter un appareil", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Redémarre un appareil, ce qui purge son état matriciel"] },
      { key: "mxSauterGrille", name: "Sauter vers une grille", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Change de grille matricielle"] },
      { key: "mxSeCacher", name: "Se cacher", illegal: true, cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "matrice", lines: ["Passe son icône en mode silencieux vis-à-vis d'une cible"] },
      { key: "mxTisserForme", name: "Tisser une forme complexe", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "resonance", via: "formes", lines: ["Tisse une forme complexe, avec sa Dissonance"] },
      { key: "mxTuerForme", name: "Tuer une forme complexe", cost: [{ key: "complex", n: 1 }, { key: "simple", n: 2 }], domain: "resonance", lines: ["Dissipe une forme complexe en cours"] },
    ],
  },
  /** MODES DE TIR (lot F2) — table p.180, recopiée ligne pour ligne.

      `requires` est le token que la CHAÎNE de l'arme doit déclarer : les armes
      portent leurs modes depuis toujours (`SA/TR/TA`, `CC/TR`…), le parseur les
      jetait faute de lecteur. Une arme `SA` ne se voit donc jamais proposer le
      tir automatique.

      `defense` est le modificateur à ANNONCER au défenseur, jamais à injecter
      dans sa fiche : un mode de tir est circonstanciel, il appartient au jet
      (même arbitrage que les modificateurs de situation, cf. `statusModel`).

      `recoil: false` — les deux lignes que le livre exempte : le coup par coup
      (« l'avantage de ne pas souffrir de recul progressif dans ce mode »,
      p.178) et le tir de couverture (colonne « Pas de recul »). */
  fireModes: [
    { key: "cc", name: "Coup par coup", requires: "CC", actionKey: "faireFeuSimple", bullets: 1, defense: 0, recoil: false },
    { key: "sa", name: "Semi-automatique", requires: "SA", actionKey: "faireFeuSimple", bullets: 1, defense: 0 },
    { key: "rsa", name: "Rafale semi-automatique", requires: "SA", actionKey: "faireFeuComplexe", bullets: 3, defense: -2 },
    { key: "tr", name: "Tir en rafale", requires: "TR", actionKey: "faireFeuSimple", bullets: 3, defense: -2 },
    { key: "rl", name: "Rafale longue", requires: "TR", actionKey: "faireFeuComplexe", bullets: 6, defense: -5 },
    { key: "ta6", name: "Tir automatique (simple)", requires: "TA", actionKey: "faireFeuSimple", bullets: 6, defense: -5 },
    { key: "ta10", name: "Tir automatique (complexe)", requires: "TA", actionKey: "faireFeuComplexe", bullets: 10, defense: -9 },
    { key: "couverture", name: "Tir de couverture", requires: "TA", actionKey: "faireFeuComplexe", bullets: 20, defense: null, recoil: false,
      note: "la cible se jette au sol ou à couvert · zone réduite de 1 m par 2 balles manquantes" },
  ],
  /** RECHARGEMENT (lot F2) — table p.169. Renvoie les CLÉS D'ACTION du
      catalogue, jamais un coût : `actionModel` porte déjà ces coûts, et une
      valeur qui vit à deux endroits finit par diverger.

      ⚠ Le chargeur amovible (c) coûte DEUX actions simples — « retire OU
      insère » — soit la phase d'action entière. C'est le point que le livre
      écrit et que personne n'applique en table. Avec un smartgun, l'éjection
      devient GRATUITE (p.165) et il ne reste qu'une simple. */
  reloadPlan(parsed, pnj) {
    const mech = (parsed && parsed.capacity && parsed.capacity[0] && parsed.capacity[0].mech) || null;
    if (!mech) return [];
    if (mech === "c" || mech === "cy") {
      // ⚠ SYNERGIE À DEUX MOITIÉS, comme le bonus de dés `smartlinkBonus`.
      // Le livre écrit « Un personnage CONNECTÉ à un système smartgun prêt
      // peut éjecter le chargeur de l'arme à l'aide d'une commande mentale.
      // Il faudra néanmoins dépenser une action simple pour insérer un nouveau
      // chargeur plein. » Être connecté demande le smartlink du PERSONNAGE
      // (lunettes, yeux cybernétiques, `pnj.smartlink`), pas seulement le
      // système sur l'arme : sans lui, l'éjection reste une action simple et
      // le rechargement coûte la phase d'action entière.
      const connecte = !!(parsed.smart && pnj && pnj.smartlink);
      return connecte
        ? ["ejecterChargeurSmartgun", "insererChargeur"]
        : ["ejecterChargeur", "insererChargeur"];
    }
    return ["rechargerArme"]; // bande, cb, b, t, m, cn → action complexe
  },
  /** RECUL PROGRESSIF (lot F2) — p.177-178.

      « 1 point de compensation gratuit à chaque fois que le personnage commence
      à faire feu, auquel on ajoute Force / 3 (arrondie au supérieur) et la
      compensation de recul dont disposent les armes. »

      `resetOn: "nonShot"` — « les modificateurs de recul s'accumulent d'une
      phase d'action et d'un tour de combat à l'autre à moins que le personnage
      ne dépense […] une action simple ou complexe pour autre chose que faire
      feu ». Le cumul est donc porté par le PERSONNAGE (pas par l'arme) et ne
      meurt ni au changement de passe ni au changement de round : seul un geste
      qui n'est pas un tir l'éteint. C'est le lot F1 qui rend ça lisible —
      `Actions.isShot`. */
  recoilModel: {
    free: 1,
    fromAttr: { attr: "FOR", div: 3 },
    // Les natures d'action qui remettent le cumul à zéro : le livre écrit
    // « une action SIMPLE OU COMPLEXE pour autre chose que faire feu ». Une
    // action gratuite ne suffit donc pas — parler, lâcher un objet ou cibler
    // n'a jamais calmé un canon. C'est écrit ici et pas dans le contrôleur :
    // les noms de groupes sont une affaire d'édition.
    resetGroups: ["simple", "complex"],
  },
  /** ÉTATS DE COMBAT (lot E1) — ⚠ SR5 N'A PAS de système d'états. Le livre a
      des MODIFICATEURS DE SITUATION (tables p.179, p.189, récap p.483), qui
      sont RELATIONNELS et se calculent par test : « défenseur étendu −2 » n'est
      pas une propriété du personnage, c'est une ligne de table que l'attaquant
      consulte. Coller le vocabulaire SR6 (« Aveuglé II ») sur une fiche SR5
      serait un contresens.

      Ce catalogue ne retient donc QUE les circonstances réellement PERSISTANTES
      — celles qui survivent d'un test à l'autre et que le MJ doit se rappeler.
      Tout le reste (modes de tir, allonge, dispersion, recul, tir ciblé…) est
      circonstanciel : ça appartient au jet, pas au personnage, et ça n'entre
      pas ici.

      Les libellés sont ceux du LIVRE SR5, pas ceux de SR6 : « Étendu », pas
      « À terre » ; « Bon couvert », pas « Couvert III ». */
  statusModel: {
    unit: "round",
    catalog: [
      { key: "etendu", name: "Étendu", levels: 0, quick: true, page: "p.483",
        defenseDice: { flat: -2 },
        lines: [
          "−2 dés aux tests de défense",
          "+1 dé à l'attaquant en mêlée · −1 dé si l'étendu attaque en mêlée",
          "Se relever coûte une action simple (test CON+VOL (2) si blessé, p.170)",
        ] },
      // Couvert partiel (+2) et Bon couvert (+4) : deux crans, pas quatre —
      // SR5 n'a pas l'échelle I-IV de SR6.
      { key: "couvert", name: "Couvert", levels: 2, quick: true, page: "p.189",
        // `perLevel` colle au livre sans table : I → +2, II → +4.
        defenseDice: { perLevel: 2 },
        lines: [
          "I — Couvert partiel : +2 dés en défense",
          "II — Bon couvert : +4 dés en défense",
          "Se mettre à couvert = une action simple (impossible si surpris, p.193)",
        ] },
      // ⚠ Le −2 vit dans la table du chapitre COMBAT À DISTANCE (p.179) : il
      // frappe les attaques à distance, pas toutes les actions. Le +2 en
      // défense, lui, est général (p.483).
      { key: "course", name: "En course", levels: 0, quick: true, page: "p.179",
        // ⚠ Seul le +2 en DÉFENSE passe en automatique. Le −2 de la même
        // entrée frappe les ATTAQUES À DISTANCE de celui qui court (table du
        // chapitre Combat à distance) : l'app ne sait pas si le jet qui part
        // est une attaque à distance, et un −2 global serait faux partout
        // ailleurs. Il reste affiché et sourcé, comme « Aveuglé » l'est en SR6.
        defenseDice: { flat: 2 },
        lines: [
          "−2 dés aux ATTAQUES À DISTANCE de celui qui court",
          "+2 dés en défense contre les attaques qui le visent",
        ] },
      { key: "melee", name: "En mêlée", levels: 0, quick: true, page: "p.483",
        lines: [
          "−3 dés à ses propres attaques à distance",
          "−3 dés en défense contre une attaque à distance qui le vise",
        ] },
      // Le seul état SR5 dont TOUS les leviers existent déjà dans l'app — et
      // le seul dont le livre écrit la durée : « jusqu'au début de la prochaine
      // passe d'initiative » → until:"pass", que le tracker sait déjà compter.
      // AUTO-APPLIQUÉ (E3) : le −10 entre dans `_rollInit`, là où le malus de
      // blessure entre déjà — et surtout PAS dans `adjustInit`, sinon SR5
      // relance l'initiative au round suivant et efface le malus alors que
      // l'état est toujours posé. Le reste (pas de défense, interdiction
      // d'agir contre les non-surpris) reste du texte : ce sont des
      // arbitrages, pas des soustractions.
      // INTERDICTIONS CIBLÉES (F3b, complété au lot F4) : le livre écrit « Un
      // personnage surpris ne peut pas se jeter au sol » (chap. Actions, « Se
      // jeter au sol ») et « Un personnage surpris ne peut pas se mettre à
      // couvert » (chap. Actions, « Se mettre à couvert »). Deux actions
      // nommées, aucune condition — même traitement que Sprinter sous
      // Électrocuté en SR6. Le verrou des INTERRUPTIONS, lui, reste porté par
      // `interruptBlockedBy` : ce sont deux surfaces distinctes.
      //
      // ⚠ LE LIVRE SE CONTREDIT, et c'est vérifié dans les deux sens. Le
      // chapitre Combat, § « Effets de la surprise », donne « se jeter au
      // sol » comme EXEMPLE de ce qu'un surpris peut encore faire : « Un
      // personnage surpris peut, par contre, effectuer d'autres actions qui ne
      // sont pas directement dirigées contre ceux qui l'ont surpris, telles
      // que se jeter au sol ou préparer une arme (mais pas faire feu) ». Le
      // chapitre Actions dit l'inverse, mot pour mot.
      // On garde l'interdiction — c'est le texte le plus SPÉCIFIQUE (il nomme
      // l'action dans sa propre entrée, seul critère de `forbids`) — mais la
      // contradiction est DITE dans le `why`, qui s'affiche sur la puce grisée.
      // Le MJ voit donc qu'il arbitre, au lieu de subir un bouton mort ; et
      // personne ne « corrigera » cette entrée un jour sans savoir qu'il
      // choisit entre deux passages du même livre.
      { key: "surpris", name: "Surpris", levels: 0, quick: true, page: "p.193-194",
        forbids: [{ actions: ["seJeterAuSol", "seMettreACouvert"], why: "un personnage surpris ne peut ni se jeter au sol ni se mettre à couvert (chap. Actions) — ⚠ le chapitre Combat, « Effets de la surprise », donne au contraire « se jeter au sol » en exemple de ce qui reste permis : à vous de trancher" }],
        until: "pass", initMalus: 10,
        lines: [
          "−10 au score d'initiative",
          "Aucun test de défense possible",
          "Ne peut rien faire qui affecte, entrave ou contre les personnages non surpris",
          "Ni se jeter au sol ni se mettre à couvert (⚠ contredit par « Effets de la surprise »)",
          "Dure jusqu'au début de la prochaine passe d'initiative",
        ] },
      // Échelle environnementale p.176, réduite à ses trois crans de malus.
      // Le livre croise QUATRE axes (visibilité / lumière / vent / portée) et
      // ajoute une ligne « combinaison » à −10 : on porte le cran, le MJ garde
      // l'arbitrage du croisement.
      { key: "visibilite", name: "Visibilité réduite", levels: 3, quick: true, page: "p.176",
        lines: [
          "I — léger (pluie/brouillard/fumée, lumière partielle) : −1",
          "II — modéré (lumière faible, éblouissement modéré) : −3",
          "III — dense (obscurité totale, éblouissement aveuglant) : −6",
          "Combinaison de plusieurs conditions au cran III : −10",
        ] },
      // ⚠ « Défenses multiples » A ÉTÉ RETIRÉ de ce catalogue, et ne doit pas y
      // revenir. La règle (« −1 dé cumulatif par test de défense additionnel
      // depuis la dernière phase d'action ») est MOTORISÉE ailleurs, et
      // entièrement : le tracker compte les défenses (`Encounter.countDefense`,
      // porté par le ⛉ lui-même) et `CardRenderer.defensePool` retranche
      // `multiDefenseMalus` sur les trois surfaces. L'entrée de catalogue ne
      // déclarait aucun `defenseDice` : c'était une puce que le MJ pouvait
      // poser et qui ne faisait RIEN — la « promesse vide » que la doctrine
      // interdit, doublée d'un compteur manuel concurrent du compteur réel.
    ],
  },
  /** Règles de round pour le tracker de combat (lues via App.editionModule,
      jamais de branche d'édition côté Encounter). SR5 : l'initiative est
      relancée à chaque tour de combat, et chaque tour se joue en passes
      d'initiative — −10 par passe, un combattant rapide rejoue tant que son
      score reste > 0 (SR5 p.159). `passDecrement > 0` active les passes. */
  combatModel: { rerollEachRound: true, passDecrement: 10, hasSoak: true, hasFullDefense: true },

  /* ========================================================
     COURSE-POURSUITE (moteur ⇉) — Livre de Règles, p. 204-205.

     ⚠ Ne pas importer le régime SR6 : SR5 n'a **pas** de test obligatoire
     par round et **pas** d'attribut comparé. Son environnement choisit une
     LIMITE (Vitesse ou Maniabilité) pour des tests qu'on ne fait que si on
     tente quelque chose — quatre actions complexes, plus une interruption
     déjà au catalogue (« Conduite évasive », −10 init).

     Et ses portées d'engagement sont en MÈTRES QUI CHANGENT avec
     l'environnement (0-10 en rapide, 0-5 en encombré) : la même bande
     « courte » ne couvre pas la même rue.
     ======================================================== */

  /* ========================================================
     DÉPLACEMENT À PIED (lot P7) — SR5 p. 163-164

     Trois types : la marche, la course et le sprint. Les deux premiers sont
     des DISTANCES PAR TOUR DE COMBAT (« et non pas par passe d'initiative »),
     dérivées de l'Agilité ; le troisième est un TEST qui augmente la course.

     Ce que la table fait varier par métatype, c'est **le gain de sprint, et
     lui seul** : +1 m par succès pour les nains et les trolls, +2 m pour les
     elfes, les humains et les orks. La marche et la course sont AGI × 2 et
     AGI × 4 pour tout le monde. C'est peu, mais c'est ce que le livre écrit,
     et le lot P7 s'interdit d'étoffer une table qu'il n'a pas.

     Une métavariante peut REMPLACER les trois (Run Faster) : un centaure est
     en ×1/×4/+4, un équin en ×3/×10/+6. Ces multiplicateurs vivent sur
     l'entrée de métavariante (`move`), à côté du trait qui les écrit en
     clair.
     ======================================================== */
  movementModel: {
    unit: "m",
    note: "par tour de combat, pas par passe — dépasser sa vitesse de marche met « En course » jusqu'à la fin du tour",
    /** L'état que le livre attache au déplacement. SR5 est la seule édition où
        dépasser une vitesse a une CONSÉQUENCE mécanique — « En course » vaut
        +2 dés en défense et −2 sur tout le reste —, et jusqu'ici rien ne
        disait au MJ à partir de combien de mètres. */
    statusKeys: ["course"],
    /** Multiplicateurs d'Agilité et gain de sprint, par souche. La marche et
        la course ne varient pas ; seul le gain le fait. */
    metatypes: {
      Humain: { walk: 2, run: 4, sprint: 2 },
      Elfe: { walk: 2, run: 4, sprint: 2 },
      Ork: { walk: 2, run: 4, sprint: 2 },
      Nain: { walk: 2, run: 4, sprint: 1 },
      Troll: { walk: 2, run: 4, sprint: 1 },
    },
    rates(pnj, { racial, baseMeta } = {}) {
      const agi = typeof Actor !== "undefined" ? Actor.attr(pnj, "AGI") : null;
      if (!Number.isFinite(agi) || agi <= 0) return null;
      // La forme raciale l'emporte quand elle existe (« qui remplacent celles
      // du métatype de base »), sinon la souche, sinon l'humain — un métatype
      // qu'on ne reconnaît pas ne vaut pas un trou.
      const t = racial || this.metatypes[baseMeta] || this.metatypes.Humain;
      const arrondi = (n) => Math.round(n * 10) / 10; // le falcin marche en ×0,5
      return {
        unit: this.unit,
        note: this.note,
        steps: [
          { key: "marche", label: "Marche", value: arrondi(agi * t.walk) },
          { key: "course", label: "Course", value: arrondi(agi * t.run), note: "−2 dés sauf sprint et charge, +2 dés en défense" },
        ],
        sprint: {
          perHit: t.sprint,
          label: `Sprint : +${String(t.sprint).replace(".", ",")} m par succès, au-delà de la course (Course + FOR, action complexe)`,
        },
        /** Le mode secondaire quand la forme en a un (le pixie vole, le naga
            nage) : on le NOMME au lieu de l'écraser sur la marche. */
        alt: racial && racial.alt
          ? {
              mode: racial.alt.mode,
              steps: [
                { key: "marche", label: "Marche", value: arrondi(agi * racial.alt.walk) },
                { key: "course", label: "Course", value: arrondi(agi * racial.alt.run) },
              ],
              perHit: racial.alt.sprint,
            }
          : null,
      };
    },
    /** « Les personnages qui sprintent souffrent aussi de fatigue » : l'app le
        rappelle, elle ne l'applique pas (règle R4). */
    sprintSpec(pnj) {
      const skills = (pnj && pnj.skills) || [];
      const s = skills.find((k) => k && /course/i.test(k.name || ""));
      const rank = s ? Number(s.rank != null ? s.rank : s.val) || 0 : null;
      if (rank == null) return null;
      const attr = (k) => (typeof Actor !== "undefined" ? Actor.attr(pnj, k) : 0) || 0;
      return {
        pool: rank + attr("FOR"),
        label: "Course + FOR [Physique]",
        action: "1 complexe",
        // « limité à la moitié de sa compétence Course, avec un minimum de un »
        maxTests: Math.max(1, Math.floor(rank / 2)),
      };
    },
  },

  chaseModel: {
    glyph: "⇉",
    defaultTerrain: "vehicule",
    terrains: {
      vehicule: { label: "En véhicule", testLabel: "Compétence de véhicule + RÉA" },
      /** Le core SR5 ne règle QUE les véhicules (« quand tous les
          protagonistes sont dans des véhicules en déplacement »). À pied, il
          n'a que Course/Sprint — utile, mais ce n'est pas un système de
          poursuite. On le dit plutôt que de recopier le régime SR6. */
      pied: {
        label: "À pied",
        unruled: true,
        testLabel: "Course + FOR (Sprint)",
        note: "SR5 ne règle la course-poursuite qu'en véhicule — à pied, arbitrage MJ sur des tests de Course opposés",
      },
    },
    /** Portées d'engagement (p. 204). Le livre donne DEUX échelles de mètres
        selon l'environnement ; les deux sont affichées, c'est la seule façon
        honnête de ne pas mentir sur la bande. */
    lanes: [
      { key: "courte", label: "Courte", hint: { all: "rapide 0-10 m · encombré 0-5 m" } },
      { key: "moyenne", label: "Moyenne", hint: { all: "rapide 11-50 m · encombré 6-20 m" } },
      { key: "longue", label: "Longue", hint: { all: "rapide 51-150 m · encombré 21-80 m" } },
      { key: "extreme", label: "Extrême", hint: { all: "rapide 151-300 m · encombré 81-150 m" } },
    ],
    envs: [
      {
        key: "rapide", label: "Rapide", maniaMod: 0, footThreshold: null,
        examples: "autoroute, terrain dégagé, eaux calmes, ciel clair",
        // Cadré `vehicule` (lot G) : « le véhicule est immédiatement hors de
        // contrôle » (p. 205) parle d'un engin. Sur `all`, la piste annonçait
        // un accident de voiture à quelqu'un qui court. À pied, ce livre ne
        // règle rien — et un vide assumé vaut mieux qu'une phrase fausse.
        onFail: { vehicule: "véhicule hors de contrôle (accident, ralentissement…)" },
      },
      {
        key: "encombre", label: "Encombré", maniaMod: 0, footThreshold: null,
        examples: "rues résidentielles, gorges, port bondé, vol au niveau de la rue",
        // Cadré `vehicule` (lot G) : « le véhicule est immédiatement hors de
        // contrôle » (p. 205) parle d'un engin. Sur `all`, la piste annonçait
        // un accident de voiture à quelqu'un qui court. À pied, ce livre ne
        // règle rien — et un vide assumé vaut mieux qu'une phrase fausse.
        onFail: { vehicule: "véhicule hors de contrôle (accident, ralentissement…)" },
      },
    ],
    /** L'environnement choisit la LIMITE du test, pas un gain : « test de
        Compétence de véhicule + Réaction [Vitesse ou Maniabilité] ». Le
        `meaning` le dit à l'écran — un chiffre nu ferait croire à un bonus. */
    attr(envKey, terrain) {
      // À pied, Vitesse/Maniabilité sont des caractéristiques d'ENGIN : les
      // afficher sur quelqu'un qui court était faux (le paramètre `terrain`
      // arrivait déjà de `Chase.attrSpec`, ce modèle ne le lisait pas).
      // Le livre donne le test de Sprint « Course + Force [Physique] » — donc
      // FOR, comme le dit déjà `terrains.pied.testLabel`. On ne motorise
      // toujours PAS de poursuite à pied (`unruled` reste) : on cesse
      // seulement de demander au MJ un chiffre que l'app tient déjà.
      if (terrain === "pied")
        return { short: "FOR", label: "Force", meaning: "test de Sprint (limite Physique)" };
      return envKey === "encombre"
        ? { short: "MAN", label: "Maniabilité", meaning: "limite du test" }
        : { short: "VIT", label: "Vitesse", meaning: "limite du test" };
    },
    attrValue(pnj, { terrain, env, ride } = {}) {
      if (terrain === "pied") {
        const v = typeof Actor !== "undefined" ? Actor.attr(pnj, "FOR") : null;
        return Number.isFinite(v) && v > 0 ? v : undefined;
      }
      const s = (this._engin(pnj, ride) || {}).stats || null;
      if (!s) return undefined;
      const v = env === "encombre" ? s.mania : s.vitesse;
      return Number.isFinite(v) ? v : undefined;
    },
    /** L'engin dont on lit les caractéristiques (lot P6) : la monture
        DÉCLARÉE sur la piste d'abord — elle seule sait qu'on a sauté dans un
        taxi que personne ne possède —, le premier véhicule déployé depuis
        l'équipement en repli, pour le rigger qui joue sa propre moto. */
    _engin(pnj, ride) {
      if (ride) return ride;
      if (typeof Vehicles === "undefined" || !pnj) return null;
      const liste = Vehicles.linkedTo(pnj.id) || [];
      return liste.find((v) => v.deployed) || liste[0] || null;
    },
    threshold() {
      // Seuil de manœuvre : table des seuils de pilotage + modificateur de
      // terrain, tous deux arbitrés par le MJ selon ce qu'on tente. L'app ne
      // le devine pas — elle rappelle les actions, elle ne fixe pas leur prix.
      return null;
    },
    /** « Test de Compétence de véhicule + Réaction [Vitesse ou Maniabilité] ».
        La compétence dépend du milieu (terrestre, aquatique, aérien) : on
        prend la première que porte la fiche, et `null` si elle n'en a aucune. */
    /** ⚠ LE FILTRE EST ANCRÉ EN DÉBUT DE NOM, et ce n'est pas de la coquetterie.
        `/véhicule/i` attrapait **« Armes de véhicule »**, qui est une compétence
        de COMBAT (Agilité au catalogue, rangée p. 92 avec Armes de jet, Armes
        lourdes et Combat à mains nues) : l'app formait une réserve de
        mitrailleur pour un test de PILOTAGE, silencieusement, et le chiffre
        était assez plausible pour passer la relecture. Les compétences de
        conduite, elles, sont celles du groupe Pilotage (`skillcatalog.js`,
        toutes en Réaction) : Véhicules terrestres / aquatiques, Véhicule
        exotique, Appareils volants / spatiaux, Marcheurs. Aucune ne commence
        par « Armes ».

        ── SE DÉFAUSSER (p. 132) ──
        « Il est possible de se défausser en n'utilisant que l'attribut pour
        former votre réserve de dés. […] Se défausser impose un modificateur de
        -1 dé. » Et le livre nomme justement notre cas : « **Véhicules
        terrestres** ou Combat à mains nues […] peuvent être tentées sans
        entraînement formel et il est donc possible de se défausser. » Un PNJ
        sans la compétence lance donc RÉA − 1, plutôt que rien — c'est la
        différence entre un ⚄ mort et un round jouable. */
    testPool(pnj, { terrain } = {}) {
      const skills = (pnj && pnj.skills) || [];
      const rank = (re) => {
        const s = skills.find((k) => k && re.test(k.name || ""));
        return s ? Number(s.rank != null ? s.rank : s.val) || 0 : null;
      };
      const attr = (k) => (typeof Actor !== "undefined" ? Actor.attr(pnj, k) : 0) || 0;
      // Se défausser retire un dé de l'attribut seul ; à 1 il ne reste rien à
      // lancer, et une réserve de 0 n'est pas un jet (elle serait remontée à 1
      // par le clamp du moteur de dés — un succès offert par erreur d'arrondi).
      const defausse = (k, nom) => {
        const v = attr(k) - 1;
        return v >= 1 ? { pool: v, label: `${nom} − 1 (se défausser)`, defaulted: true } : null;
      };
      if (terrain === "pied") {
        const r = rank(/^course\b/i);
        return r == null ? defausse("FOR", "FOR") : { pool: r + attr("FOR"), label: "Course + FOR (Sprint)" };
      }
      const r = rank(/^(véhicules?|appareils|marcheurs)\b/i);
      return r == null
        ? defausse("REA", "RÉA")
        : { pool: r + attr("REA"), label: "Compétence de véhicule + RÉA" };
    },
    round: {
      /** Pas de test par round : ce sont des ACTIONS, choisies. */
      test: null,
      onSuccess: null,
      onSkip: null,
      /** `onSuccess: null` — VIDE ASSUMÉ, et le pendant exact de `test: null`
          juste au-dessus : sans test de ronde, il n'y a aucune réussite à
          convertir en déplacement. Ce livre déplace par des ACTIONS, et deux
          d'entre elles le font vraiment (p. 204-205) : Cascade — le
          poursuivant qui rate le test imposé « s'éloigne d'une catégorie de
          portée », et « si le poursuivant était déjà à portée extrême, le
          véhicule poursuivi parvient à s'échapper » — et Rattraper, qui
          change la portée « d'un nombre de niveaux égal à son accélération »,
          « pour chaque succès excédentaire ». La fin de ronde n'y touche pas. */
      move: { onSuccess: null, freeDirection: true, targetMoves: true, via: "lane" },
      /** Les quatre actions de course-poursuite (actions complexes) —
          « Conduite évasive » vit déjà dans `interruptActions`.

          `terrain: "vehicule"` sur chacune (lot G) : le livre les introduit par
          « un PILOTE peut effectuer n'importe laquelle de ces actions […] tant
          que le VÉHICULE ciblé est à la portée d'engagement spécifiée »
          (p. 204). Sans ce cadrage, la piste proposait Percuter et Cascade à
          quelqu'un qui court. */
      actions: [
        /** Ce que ce livre donne à un COUREUR — et il ne donne que ça : il n'a
            pas de système de poursuite à pied (cf. `terrains.pied.unruled`),
            mais il a Sprinter, déjà au catalogue avec son coût. C'est la seule
            action que la piste peut honnêtement lui proposer, et elle
            n'apparaissait nulle part parce que les manœuvres n'étaient pas
            cadrées par terrain. Aucune règle neuve : une entrée existante,
            rendue atteignable. */
        { key: "sprinter", terrain: "pied", label: "Sprinter", range: "toutes",
          lines: ["Augmenter sa vitesse de course, avec un test de Course + FOR",
                  "Dépasser sa vitesse de marche met « En course » jusqu'à la fin du tour"] },
        { key: "cascade", terrain: "vehicule", label: "Cascade", range: "toutes",
          lines: ["Manœuvre folle pour semer : seuil selon l'environnement et le terrain",
                  "Réussie ⇒ tous les poursuivants refont le même test · raté ⇒ hors de contrôle",
                  "Un poursuivant qui rate s'éloigne d'une catégorie ; déjà à extrême, il perd la cible"],
          /** L'effet de PISTE (lot B). « Tous les véhicules poursuivants
              doivent immédiatement faire un test identique, avec le même
              seuil » : l'app les marque, elle ne lance pas pour eux. C'est le
              ✗ posé ensuite qui éloigne — « il n'a pas pris de risques et
              s'éloigne d'une catégorie de portée d'engagement » —, et à la
              dernière bande ce n'est plus un déplacement mais une ISSUE : « le
              véhicule poursuivi parvient à s'échapper », que le MJ déclare. */
          effect: { kind: "cascade", retest: "poursuivants", onFail: { move: 1, atLastLane: "lost" } } },
        { key: "couperRoute", terrain: "vehicule", label: "Couper la route", range: "courte",
          lines: ["Test opposé de Compétence de véhicule + RÉA [Maniabilité]",
                  "Succès ⇒ la cible refait un test de pilotage pour éviter l'accident"] },
        { key: "percuter", terrain: "vehicule", label: "Percuter", range: "courte",
          lines: ["Test opposé [Vitesse ou Maniabilité selon l'environnement]",
                  "Succès ⇒ collision : la cible encaisse la Structure de l'attaquant + succès nets, l'attaquant la moitié de la sienne"] },
        { key: "rattraper", terrain: "vehicule", label: "Rattraper / Prendre de l'avance", range: "toutes",
          lines: ["Change la portée d'un nombre de niveaux égal à l'Accélération",
                  "Test [Vitesse ou Maniabilité] au seuil de manœuvre · +1 niveau par succès excédentaire"],
          /** La seule action du corpus qui déplace SUR ANNONCE. Le livre donne
              deux chiffres et l'app n'en tient qu'un : l'Accélération plafonne
              (`cap`), les succès excédentaires font le compte — et les succès,
              c'est la table qui les annonce. On OUVRE donc le déplacement
              jusqu'au plafond, le MJ pose ce que le jet a donné. Écrire un
              nombre de crans nous-mêmes reviendrait à lancer les dés à sa
              place. `free` : « augmenter OU diminuer », les deux sens. */
          effect: { kind: "grant", cap: "accel", free: true,
                    why: "Rattraper — un niveau par succès excédentaire, dans la limite de l'Accélération" } },
      ],
    },
    edge: { compare: false, chasePool: false, roles: null },
    variants: [],
    /** Un seul mode : ce livre ne décrit ni course ni filature comme
        variantes de la course-poursuite. La rangée de modes disparaît
        d'elle-même — on n'importe pas les variantes de SR6. */
    /** `combatRound` : la ronde de poursuite EST la ronde de combat. Le livre
        range les quatre manœuvres parmi les ACTIONS COMPLEXES, dépensées en
        phase d'action — elles se paient donc dans la ronde de combat, elles ne
        courent pas à côté. */
    modes: { poursuite: { label: "Poursuite", counter: "Round", next: "Round suivant", combatRound: true } },
    outcomes: {
      poursuite: {
        caught: { label: "Rattrapé", cond: { all: "à portée courte : Percuter, Couper la route" } },
        lost: {
          label: "Échappé",
          cond: { all: "un poursuivant déjà à portée extrême qui rate perd sa cible — le MJ dit s'il la retrouve" },
        },
      },
    },
  },
  /** Disposition de combat (Vague D) : { down, morale } — lu par le tracker via
      l'API neutre, jamais de branche d'édition côté Encounter.
      SR5 « brutes » (p.381) : le moral est de GROUPE, selon le Professionnalisme,
      sur la proportion d'alliés hors de combat. group = { down, total } fourni
      par le tracker (proxy PJ-vs-reste). down réutilise isDestroyed (moniteur
      physique plein). PJ / entités sans proRating : pas de drapeau. */
  combatDisposition(pnj, group) {
    const down = this.conditionMonitor.isDestroyed(pnj);
    if (down) return { down: true, morale: null };
    const pr = pnj.proRating;
    if (pr == null || !group || !group.total)
      return { down: false, morale: null };
    const frac = group.down / group.total;
    let flee;
    if (pr <= 0)
      flee = group.down >= 1; // 0 : un allié tombe → le reste fuit
    else if (pr <= 2)
      flee = frac > 0.25; // 1-2 : > ¼ de l'équipe hors combat
    else if (pr <= 4)
      flee = frac > 0.5; // 3-4 : > ½ de l'effectif
    else flee = false; // 5-6 : élite, ne craque pas
    return { down: false, morale: flee ? "flee" : "steady" };
  },
  summonPower: {
    field: "force",
    label: "Puissance",
    steps: () =>
      [2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: String(n) })),
  },
  skillModel: { shape: "simple", valRange: [1, 12], hasGroups: true },
  hasEdges: false,
  /** Attribut MAG chiffré (Livre de Règles p.68, table Attributs par
      métatype) : absent en Anarchy (magie narrative, pas d'attribut).
      Gate EditModal — MAG toujours affiché (0 par défaut, éditable) +
      verrouille Sorts/Pouvoirs à 0. */
  magicAttr: "MAG",
  /** Attribut RES chiffré, jumeau de magicAttr — même gate EditModal. */
  resonanceAttr: "RES",
  /** Verrou d'accès arcanique pour l'EditModal (contrat neutre lu par
      editmodal.js — prohibition n°1 : le contrôleur ne lit plus l'attribut
      d'édition lui-même). `discipline` ∈ {"magic","resonance"}. SR5/SR6 :
      gate sur l'attribut chiffré (MAG/RES > 0, débloqué en le posant dans la
      même modale). Renvoie `null` si accessible, `{hint}` si verrouillé. */
  arcaneLock(pnj, discipline) {
    const attr = discipline === "resonance" ? this.resonanceAttr : this.magicAttr;
    if (!attr || Actor.attr(pnj, attr) > 0) return null;
    const what = discipline === "resonance" ? "de la Résonance" : "de la Magie";
    return { hint: `Nécessite ${what} (${attr} > 0).` };
  },
  /** Régime persona SR5 — lu par Resonance via App.editionModule.technoModel.
      Mappage DIRECT attributs mentaux → matriciels (p.252, table
      « Persona incarné »), aucun point bonus à répartir (contrairement à
      SR6) : `redistributable` absent/false. */
  technoModel: {
    label: "Résonance",
    resonanceAttr: "RES",
    livingPersona: true,
  },
  /** Régime Initiation/Submersion SR5, lu par Esoteric via
      App.editionModule.esotericModel[voie]. Coût Karma p.257 (Initiation
      ET Submersion, même table — le livre renvoie l'une à l'autre) :
      10 + (Grade × 3). Délai (mois/épreuves) NON motorisé (arbitrage 4
      du plan — trop de variantes de réduction pour un chiffre unique). */
  esotericModel: {
    initiation: { attr: "MAG", acquisLabel: "Métamagie", costLabel: "Karma", cost: (grade) => 10 + grade * 3 },
    submersion: { attr: "RES", acquisLabel: "Écho", costLabel: "Karma", cost: (grade) => 10 + grade * 3 },
  },
  /** Connaissances éditables à la main (nom libre + catégorie →
      Logique/Intuition, cf. SkillCatalog.knowledgeCategories) — modèle
      absent en Anarchy (pas de pool de connaissances chiffré). */
  hasKnowledges: true,
  /** Neutre : les drogues SR5 sont des équipements, pas des atouts au
      choix — matchItem() filtre déjà par source, pas de correspondance
      universelle nécessaire (concept propre à Anarchy 2.0 p.150). */
  drugModel: { matchAll: false },
  /** Invocation d'esprits : SR5 invoque via Conjuration,
      types = éléments classiques (Spirits.SR_TYPES). `types` est lazy
      car spirits.js (catalogs) charge après les modules d'édition. */
  spiritModel: { canSummon: true, types: () => Spirits.SR_TYPES },
  /** Compilation de sprites (T3) : régime « sr » (Niveau + 4 attributs
      matriciels), 5 types du cœur, compétences SR5 par type. Lu par
      Sprites via App.editionModule.spriteModel (aucune branche d'édition). */
  spriteModel: {
    regime: "sr",
    skillKey: "skillsSR5",
    types: () => Sprites.SR_TYPES,
    /** Amplitude de compilation (jumeau de summonPower, vocabulaire techno). */
    compilePower: {
      field: "level",
      label: "Niveau",
      steps: () => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: String(n) })),
    },
    /** Résolution du jet de compilation (T3c, Livre de Règles p.252-254),
        structure identique à l'invocation : le technomancien jette
        Compilation + Résonance, le sprite oppose **Niveau** dés ; succès nets
        = tâches dues. VD de Technodrain = **2 × succès du sprite** (min 2),
        résistée RES+VOL (pnj.technoDrainResist), physique si Niveau > RES
        (via technoDrainType, castHits = Niveau). */
    compileSkill: "Compilation",
    compileOpposeDice: (level) => level,
    compileFading: (spriteHits) => Math.max(2, 2 * spriteHits),
    /** Décompilation (p.259) — inverse de la compilation, jumeau du
        bannissement d'esprit (banishSkill). Test opposé Décompilation +
        Résonance [limite Sociale] contre Niveau du sprite (+ Résonance du
        compilateur si le sprite est inscrit) ; chaque succès net retire une
        tâche (`decompileEffect:"tasks"`) ; Technodrain = 2 × succès du sprite
        (min 2), résisté RES+VOL. */
    decompileSkill: "Décompilation",
    decompileOppose: (sprite, ownerRes) =>
      (sprite.level || 0) + (sprite.registered ? ownerRes || 0 : 0),
    decompileEffect: "tasks",
    decompileFading: (spriteHits) => Math.max(2, 2 * spriteHits),
  },
  /** Réserves de dés et initiative des véhicules/drones liés (js/catalogs/
      vehicles.js) : Autopilote + autosoft, limite de précision inexistante
      ici (pas de PRE sur un drone). */
  vehicleModel: {
    /** Champs de stats affichés en pills (card) et édités (modal). */
    statFields: [
      ["mania", "Man"],
      ["vitesse", "Vit"],
      ["accel", "Acc"],
      ["structure", "Str"],
      ["blindage", "Blind"],
      ["pilote", "Auto"],
      ["senseurs", "Sens"],
    ],
    /** Champ supplémentaire édité (pas affiché en pill) : autosoft
        d'attaque autonome, distinct de l'autopilote (Riggers p.265-272). */
    formExtraFields: [["autosoft", "Autosoft"]],
    pools(v) {
      const s = v.stats || {};
      const autosoft = s.autosoft || s.pilote || s.autopilote || 0;
      return [
        {
          label: "Attaque",
          pool: (s.pilote || 0) + autosoft,
          title: "Autopilote + autosoft Acquisition [Précision]",
          weaponOnly: true,
        },
        {
          label: "Défense",
          pool: (s.pilote || 0) + autosoft,
          title: "Autopilote + autosoft Évasion [Maniabilité]",
        },
        {
          label: "Capteurs",
          pool: (s.pilote || 0) + (s.senseurs || 0),
          title: "Autopilote + autosoft Acuité [Senseurs]",
        },
        {
          label: "Encaissement",
          pool: (s.structure || 0) + (s.blindage || 0),
          title: "Structure + Blindage",
        },
      ];
    },
    initiative(v) {
      const p = (v.stats && v.stats.pilote) || 0;
      return { base: p * 2, dice: 4 };
    },
  },
  /** Bloc « mécanique de table » du PJ léger
      (`pcLight`) — ce que le MJ demande dix fois par soirée, saisi une fois.
      Optionnel, jamais dérivé (le PJ léger n'a pas d'attributs) : chaque
      valeur est un nombre entré à la main. `monitorKind:"double"` réutilise
      physMon/stunMon + physFilled/stunFilled, exactement le modèle des PNJ
      complets SR5 (cf. `conditionMonitor` ci-dessous) — mêmes champs, donc
      `CardRenderer._monitorBoxes`/`UI.toggleMonitor` s'appliquent tels quels. */
  /** Réputation SR5 (Livre de Règles p.374) : trois scores distincts —
      Crédibilité (accomplissements), Rumeur (côté négatif), Renommée
      (reconnaissance publique). Suivis librement par le MJ (compteurs de
      campagne, cf. Campaign) : la Crédibilité dérive du Karma dans le livre
      mais d'autres facteurs l'altèrent, on ne l'auto-calcule donc pas. */
  reputationTracks: [
    { key: "cred", label: "Crédibilité" },
    { key: "rumeur", label: "Rumeur" },
    { key: "renommee", label: "Renommée" },
  ],

  pcTableBlock: {
    fields: [
      { key: "initBase", label: "Initiative (base)", kind: "number" },
      { key: "initDice", label: "Dés d'initiative", kind: "number" },
      { key: "mentalLimit", label: "Limite mentale", kind: "number" },
      { key: "perception", label: "Perception", kind: "number" },
      { key: "volonte", label: "Volonté", kind: "number" },
    ],
    monitorKind: "double",
  },
  /** Malus de dés dû aux effets MAINTENUS : −2 dés à TOUS les tests par sort
      (p.284, « Étape 7 ») OU forme complexe (p.253, « Tissage ») maintenu,
      cumulatif. Le compte (effets marqués) est neutre — Utils.sustainedCount —,
      le mapping −2/effet est la règle SR5. */
  sustainMalus(pnj) {
    return Utils.sustainedCount(pnj) * 2;
  },
  /** Malus de dés dû aux ÉTATS posés (lot E3) — miroir de `sustainMalus`.
      Vaut 0 en pratique aujourd'hui : AUCUN des 7 modificateurs de situation
      SR5 retenus n'est global (« Visibilité réduite » frappe la vue et le tir,
      pas tous les tests ; « En course » les seules attaques à distance). Le
      contrat est là quand même, pour que l'édition réponde comme les autres et
      qu'un état global ajouté un jour s'applique sans toucher au moteur. */
  statusMalus(pnj) {
    return Statuses.globalDiceMalus(pnj);
  },
  /** Malus d'initiative dû aux états — lu par `_rollInit`. En SR5 c'est le
      −10 de Surpris (p.193-194). */
  statusInitMalus(pnj) {
    return Statuses.initMalus(pnj);
  },
  /** Présence en scène (CODIR D10, 2026-09-04) : `{ astral, vr }`, lu par
      Jouer pour proposer la bascule RA → RV/astral d'un participant.
      « L'interface neurale directe (ainsi qu'un module sim) est requise pour
      l'usage de la RV » ; on dispose d'une IND « lorsque vous portez des
      électrodes, ou que vous avez un datajack, un commlink ou un cyberdeck
      implanté » (LdB SR5 p.222). Un technomancien s'y branche sans matériel.
      La fiche d'un PNJ ne détaille pas toujours l'IND : un cyberdeck ou une
      console de rigger suffisent à dire « a de quoi jouer en RV ». Astral =
      Éveillé (Magie, sorts ou pouvoirs). */
  presenceModes(pnj) {
    const gear = [...(pnj.equip || []), ...(pnj.augs || [])].map((i) => ItemResolver.itemStr(i)).join(" ");
    const awakened =
      (Actor.attr(pnj, "MAG") || 0) > 0 || !!(pnj.spells && pnj.spells.length) || !!(pnj.powers && pnj.powers.length);
    const vr =
      !!pnj.cyberdeck ||
      (Actor.attr(pnj, "RES") || 0) > 0 ||
      /cyberdeck|datajack|électrodes|electrodes|module sim|console de contrôle de rigger|\bRCC\b|commlink implanté/i.test(gear);
    return { astral: awakened, vr };
  },
  /** Malus de dés lié aux cases de moniteur remplies : −1D par tranche de
      `woundMod` cases (physique + étourdissement cumulés), réglable en
      Réglages (défaut 3, désactivable à 0). */
  conditionMonitor: {
    model: "double physique+étourdissement, cases = 8 + attribut/2",
    fields: { primary: "physMon" },
    woundMalus(pnj) {
      const div = parseInt(Settings.get("woundMod", 3), 10);
      if (!div) return 0;
      // Chap. Dommages : « -1 par tranche de trois cases dans l'UN des
      // moniteurs […] les modificateurs issus de CHACUN se cumulent » — donc
      // par piste puis somme, jamais sur le total (cf. Utils.woundMalusTracks).
      // Le Compensateur (p.464) fournit un stock de cases librement réparti.
      return Utils.woundMalusTracks(
        pnj.physFilled,
        pnj.stunFilled,
        div,
        Utils.woundBoxesIgnored(pnj),
      );
    },
    /** Neutre : les esprits SR5 utilisent le moniteur générique basé sur
        CON (cf. spawn), pas de formule dédiée comme en SR6. */
    spiritMonitor: null,
    /** Forme du moniteur d'un véhicule/drone lié : "total" (monTotal/
        monFilled, ⌈Structure/2⌉+8) en SR5/SR6, cf. vehicles.js:_monitor. */
    vehicleFields: "total",
    /** Détruit : véhicule/drone dont le moniteur total est plein, ou
        esprit dont le moniteur physique (physMon, cf. spirits.js:_spawnSR)
        est plein. */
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
        (ou total pour un véhicule, matriciel pour un sprite) → isDestroyed
        devient vrai. Réversible par _resetMonitors (bouton ✚). */
    knockOut(entity) {
      if (entity.type === "sprite") Utils.matrixKnockOut(entity);
      else if (entity.type === "vehicle") entity.monFilled = entity.monTotal || 0;
      else entity.physFilled = entity.physMon || 0;
    },
    /** Descripteur de moniteur pour les jauges (barre fine + cases spectateur).
        Forme ÉCHELLE (`Utils.ladderGauge`) : physique + étourdissement cumulés
        (mêmes champs que isDestroyed/knockOut), l'alarme suit la fraction de
        cases. `null` si pas de moniteur. */
    gauge(entity) {
      if (entity.type === "sprite") return Utils.matrixGauge(entity);
      if (entity.type === "vehicle")
        return Utils.ladderGauge(entity.monFilled || 0, entity.monTotal || 0);
      return Utils.ladderGauge(
        (entity.physFilled || 0) + (entity.stunFilled || 0),
        (entity.physMon || 0) + (entity.stunMon || 0),
      );
    },
    /** Résultat NET de dégâts (déjà résisté par le MJ hors app) appliqué au
        moniteur — le cockpit n'a pas la valeur d'attaque, il ne fait que
        remplir des cases. `opts.type` = "phys" (défaut, arme physique) ou
        "stun" (bascule un tap dans le cockpit) — jamais recalculé ici, juste
        clampé à la taille du moniteur visé (débordement laissé au MJ). */
    applyDamage(entity, n, opts) {
      const amount = Math.max(0, n || 0);
      const type = opts && opts.type === "stun" ? "stun" : "phys";
      const field = type === "stun" ? "stunFilled" : "physFilled";
      const max = type === "stun" ? entity.stunMon : entity.physMon;
      const before = entity[field] || 0;
      entity[field] = Utils.clamp(before + amount, 0, max ?? 99);
      return { field, applied: entity[field] - before };
    },
    /** Descripteur neutre lu par le cockpit pour bâtir les chips de
        dégâts — SR5 a deux pistes (Physique/Étourdissant), défaut Physique. */
    damageUI() {
      return {
        kind: "numeric",
        chips: [1, 2, 3, 5],
        hasType: true,
        defaultType: "phys",
      };
    },
  },
  /** Résolution du jet d'arme (WeaponRoll) : synergie smartgun/smartlink
      (+2 implanté / +1 externe), la Précision (PRE) plafonne les succès,
      spécialité = +2 dés sur le pool, armes lues dans pnj.equip. */
  weaponModel: {
    smartlinkBonus: { implanted: 2, external: 1 },
    accuracyLimit: true,
    specMechanic: "diceBonus",
    source: "equip",
  },

  /* Ordre d'affichage des armes sur la carte (léger → lourd), lu par
     `weaponCategoryRank`. Ce sont les clés d'`equipPools` : aucune
     nouvelle taxonomie, juste l'ordre où le catalogue les déclare déjà. */
  _WEAPON_CATEGORY_ORDER: [
    "meleeWeapons",
    "armesExotiques",
    "pistoletsPoche",
    "pistoletsLegers",
    "pistoletsLourds",
    "mitraillettes",
    "fusilsAssaut",
    "shotguns",
    "snipers",
    "mitrailleuses",
    "armesSpeciales",
  ],

  /** Rang de tri d'une arme pour l'affichage carte (Mains nues → mêlée →
      pistolets → armes d'épaule → lourd). Plus petit = affiché plus tôt.
      Match direct dans `equipPools` (les armes du catalogue sont poussées
      telles quelles dans `pnj.equip`) ; repli par famille de combat pour
      un nom hors catalogue (import, arme custom). */
  weaponCategoryRank(name) {
    if (WeaponRoll.isUnarmed(name)) return -1;
    for (let i = 0; i < this._WEAPON_CATEGORY_ORDER.length; i++) {
      const key = this._WEAPON_CATEGORY_ORDER[i];
      const idx = (this.equipPools[key] || []).indexOf(name);
      if (idx !== -1) return i * 1000 + idx;
    }
    const tail = this._WEAPON_CATEGORY_ORDER.length * 1000;
    const family = WeaponRoll.combatFamily(name, "sr5");
    return family === "melee" ? tail : tail + 100000;
  },

  /* Régime Matrice SR5 — lu par Matrix via App.editionModule.matrixModel
     (jamais de branche `_edition === "sr5"` dans js/rules/matrix.js). CI à
     jets de dés, attributs ASDF, Score de Surveillance. */
  matrixModel: {
    hasAttrs: true,
    indiceRange: [1, 12],
    profileKey: "sr5",
    // Régime de brickage des appareils (armes) — SR5 a un vrai moniteur
    // matriciel d'appareil (8+Indice/2, p.229) : cases cliquables + indice.
    deviceBricking: "monitor",
    // Table « connecté » par catégorie d'`equipPools` (dérivée par
    // Matrix._resolveCat, jamais besoin de tagger chaque item), taxonomie
    // tranchée. cyberware/equipSpecial restent NON par défaut : le
    // sans-fil réel (cyberyeux/oreilles, cyberdeck implanté, antenne…) passe
    // par l'override regex de Matrix.deviceConnected, pas cette table.
    connectedByCat: {
      commlinks: true,
      cyberdecks: true,
      electroarmes: true,
      pistoletsPoche: false,
      pistoletsLegers: false,
      pistoletsLourds: false,
      mitraillettes: false,
      fusilsAssaut: false,
      shotguns: false,
      mitrailleuses: false,
      snipers: false,
      armesSpeciales: false,
      armesExotiques: false,
      meleeWeapons: false,
      armures: false,
      grenades: false,
      explosifs: false,
      cyberware: false,
      bioware: false,
      nanotechnologie: false,
      equipSpecial: false,
    },
    icMonitorSize(indice) {
      return 8 + Math.ceil(indice / 2);
    },
    /** Descripteur de combat d'une CI (SR5), lu par le cockpit + les handlers de
        jet via Matrix.icCombat. Attaque/perception = indice×2 (+ limite
        d'attribut, p.249). Défense ET encaissement = indice + Firewall : le
        livre n'a pas de ligne de défense dédiée → l'indice de serveur remplace
        l'attribut mental manquant (Volonté/Intuition, p.238), et la résistance
        aux dommages matriciels est « indice d'appareil + Firewall » (p.229). */
    icCombat(kind, host) {
      const i = host.indice;
      const fw = i + ((host.attrs && host.attrs.firewall) || 0);
      if (kind === "atk") return { roll: true, pool: i * 2, limit: this.attrLimit("atk", host), suffix: "attaque" };
      if (kind === "def") return { roll: true, pool: fw, limit: null, suffix: "défense (indice + Firewall)" };
      if (kind === "soak") return { roll: true, pool: fw, limit: null, suffix: "encaissement (indice + Firewall)" };
      if (kind === "per") return { roll: true, pool: i * 2, limit: this.attrLimit("per", host), suffix: "perception matricielle" };
      return null;
    },
    maxActiveIC(indice) {
      return indice;
    },
    profileRangeText(p) {
      return ` (${p.min}-${p.max})`;
    },
    monitorBoxLabel(n) {
      return `Case ${n}`;
    },
    monitorBoxSep() {
      return "";
    },
    firewallLabel: "",
    overwatchDelta() {
      return 0;
    },
    pickCount(indice, candLen) {
      return Utils.clamp(
        2 + Math.ceil(indice / 3) + Utils.randInt(-1, 1),
        2,
        candLen,
      );
    },
    icThresholdsText(srv) {
      const a = srv.attrs || { attack: "?" };
      return `attaque ${srv.indice * 2} dés [Attaque ${a.attack}] · moniteur ${this.icMonitorSize(srv.indice)} cases · max ${srv.indice} CI active${srv.indice > 1 ? "s" : ""}`;
    },
    actionRoll(kind, srv) {
      const i = srv.indice;
      const a = srv.attrs || {};
      if (kind === "per")
        return {
          txt: `Perception ${i * 2}d [T ${a.dataProcessing}]`,
          tip: "Perception matricielle de la Patrouilleuse : indice × 2, limitée par le Traitement de données",
        };
      if (kind === "atk")
        return {
          txt: `Attaque ${i * 2}d [A ${a.attack}]`,
          tip: "Attaque de la CI : indice × 2, limitée par l'Attaque du serveur (p.249)",
        };
      if (kind === "def")
        return {
          txt: `Défense ${i * 2}d`,
          tip: "Défense de la CI quand le decker l'attaque (indice × 2, usage — la VF ne détaille pas cette réserve)",
        };
      if (kind === "soak")
        return {
          txt: `Encaisse ${i + (a.firewall || 0)}d`,
          tip: "Résistance aux dommages matriciels : indice + Firewall du serveur (p.229)",
        };
      return null;
    },
    convergenceText() {
      return "VD 12 dommages matriciels, reboot forcé (perte des marks, éjection, choc en RV). Dans un serveur : 3 marks posées + déploiement de CI ; le demi-DIEU converge à la sortie (p.233, 249).";
    },
    /** T6c — actions de Résonance du technomancien : hors SS, sans mark
        (p.252). Ses actions matricielles STANDARD suivent le SS normalement. */
    resonanceOSNote() {
      return "Technomancien — ses actions de Résonance (compiler/décompiler, formes complexes, pouvoirs) sont hors Score de Surveillance et sans mark (p.252) ; seules ses actions matricielles standard comptent au SS.";
    },
    attrLimit(kind, srv) {
      const a = srv.attrs || {};
      if (kind === "atk") return a.attack ?? null;
      if (kind === "per") return a.dataProcessing ?? null;
      return null;
    },
    /* Topologie externe (schéma d'architecture, lot A) — lue par
       Matrix.topology* / TopologyGen. SR5 : chaîne de serveurs + WAN (serveur +
       appareils asservis — corebook « un serveur peut avoir un nombre illimité
       d'appareils esclaves asservis »). PAS de serveurs « imbriqués » (le terme
       est absent de Data Trails ; l'imbrication est propre à SR6). */
    topology: {
      archetypes: [
        { id: "chain", label: "Chaîne de serveurs" },
        { id: "wan", label: "Serveur + appareils asservis (WAN)" },
      ],
      entryModes: [
        { id: "matrix", label: "Matrice publique", glyph: "◎" },
        { id: "direct", label: "Connexion directe (câble)", glyph: "⎇" },
      ],
      targetLabel: "fichiers (Archive)",
      nodeBadge(srv) {
        const a = srv.attrs || {};
        return `Ind. ${srv.indice} · A${a.attack} C${a.sleaze} T${a.dataProcessing} F${a.firewall}`;
      },
    },

    /* Fondations du serveur (lot B, donjon de 7 nœuds) — lues par
       Matrix.foundation* / FoundationView. Données SOURCÉES : Data Trails VF
       « De plus en plus profond » p.113-124 (voir REFERENCE/FONDATIONS_SERVEUR_BT1.md).
       ⚠ Les chaînes `roll` sont écrites ICI, par édition : SR5 oppose
       `Indice + <attribut spécifique>` (Firewall/Traitement/Attaque) — NE PAS
       les composer via un accesseur neutre (SR6 oppose `Indice × 2`, mapping
       attribut→Fondation swappé : ce serait l'aplatissement que B-T1 documente).
       hasFoundation ABSENT en Anarchy 1 & 2 (aucune Fondation). */
    hasFoundation: true,
    foundation: {
      entryText:
        "Poser une mark sur le portail du serveur (Passer en force ou Hacker à la volée), " +
        "puis, une fois marké et en RV dans le serveur, entrer par une Action complexe. " +
        "Aussi via une ancre déjà posée (p.120).",
      paradigmHint:
        "Le paradigme EST le mécanisme de défense : agir hors-thème crée une Variance. " +
        "Réutilise la sculpture du serveur ci-dessus.",
      varianceNote:
        "Variance : Décompte secret tenu par le MJ (test de variance seuil 4 ; réserve " +
        "Firewall pour une variance mineure, Indice + Firewall pour une extrême). " +
        "Alerte quand le Décompte atteint 40 — « le Monde se retourne contre vous ».",
      /** Alerte à 40, décompte fixe (BT1 § 1.c, Data Trails p.123) — à la
          différence de SR6, ce n'est pas une formule dépendant de l'Indice. */
      varianceThreshold() {
        return 40;
      },
      /** Test de variance (BT1 § 1.c) : seuil TOUJOURS 4, réserve Firewall
          (mineure) ou Indice + Firewall (extrême) — jamais composé par un
          accesseur neutre, ces réserves sont spécifiques à ce test. */
      varianceTest: {
        threshold: 4,
        poolMineure(srv) {
          return (srv.attrs || {}).firewall || 0;
        },
        poolExtreme(srv) {
          return srv.indice + ((srv.attrs || {}).firewall || 0);
        },
      },
      nodes: [
        {
          id: "portail",
          label: "Le Portail",
          role: "Seul point de sortie ; on y pose l'ancre qui verrouille le paradigme.",
          actions: [
            { name: "Créer une ancre", roll: "Logiciel + Logique [Corruption] vs Indice + Firewall" },
            { name: "Quitter les Fondations", roll: "Informatique + Intuition [Corruption] vs Indice + Attaque" },
          ],
        },
        {
          id: "archive",
          label: "L'Archive",
          role: "Fichiers stockés en sécurité — cible de la plupart des runs profonds.",
          actions: [
            { name: "Trouver un fichier", roll: "Informatique + Logique [Traitement de données] vs Indice + Firewall" },
            { name: "Copier un fichier", roll: "Informatique + Logique [Traitement de données] vs Indice + Traitement de données" },
            { name: "Extraire un fichier", roll: "Informatique + Logique [Traitement de données] vs Indice + Firewall", effect: "L'intrus en devient propriétaire." },
            { name: "Modifier un fichier", roll: "Hacking + Logique [Corruption] vs Indice + Firewall", effect: "Modification indétectable à l'examen." },
            { name: "Supprimer un fichier", roll: "Informatique + Logique [Attaque] vs Indice + Firewall" },
          ],
        },
        {
          id: "echafaudage",
          label: "Contrôle de l'échafaudage",
          role: "Structure et niveaux supérieurs du serveur.",
          actions: [
            { name: "Observer le serveur", roll: "Informatique + Logique [Traitement de données] vs Indice + Firewall", effect: "≈ 1 min d'accès par succès excédentaire." },
            { name: "Modifier la structure du serveur", roll: "Informatique + Logique [Corruption] vs Indice + Firewall" },
            { name: "Rebooter le serveur", roll: "Cybercombat + Logique [Attaque] vs Indice + Firewall", effect: "Éjecte les personas ; retour en Indice minutes." },
          ],
        },
        {
          id: "securite",
          label: "Contrôle de la sécurité",
          role: "CI et contre-mesures d'intrusion du serveur.",
          actions: [
            { name: "Cibler une CI", roll: "Cybercombat + Logique [Attaque] vs Indice + Attaque", effect: "Prérequis pour choisir la cible d'un lancement." },
            { name: "Lancer une CI", roll: "Sans jet — lance un programme CI disponible (1/tour de combat)." },
            { name: "Rappeler une CI", roll: "Cybercombat + Intuition [Traitement de données] vs Indice + Attaque" },
            { name: "Configurer une CI", roll: "Sans jet — échange les programmes CI disponibles." },
          ],
        },
        {
          id: "regie",
          label: "Régie d'asservissement",
          role: "Tous les appareils asservis du serveur.",
          actions: [
            { name: "Contrôler un appareil asservi", roll: "Comme l'action matricielle « Contrôler » (p.238), sans mark." },
            { name: "Bricker un appareil", roll: "Hacking + Logique [Attaque] vs Indice + Firewall" },
            { name: "Appareil perma-marké", roll: "Hacking + Intuition [Corruption] vs Indice + Firewall", effect: "1 mark persistante (3 max, retirable normalement)." },
          ],
        },
        {
          id: "controle",
          label: "Centre de contrôle",
          role: "Contrôle total des Fondations du serveur.",
          actions: [
            { name: "Altérer la réalité des Fondations", roll: "Hacking + Intuition [Corruption] vs Indice + Firewall", effect: "Ajoute/retire/altère une phrase du paradigme." },
            { name: "Carte des Fondations", roll: "Informatique + Logique [Traitement de données] vs Indice + Traitement de données", effect: "Révèle identité + emplacement d'1 nœud par succès excédentaire." },
            { name: "Calmer la bête", roll: "Hacking + Logique [Corruption] vs Indice + Attaque" },
            { name: "Détruire le serveur", roll: "Cybercombat + Logique [Attaque] vs Indice + Firewall", effect: "Série : 1 test par point d'Indice, d'une traite ; crée une variance extrême à chaque test." },
            { name: "Augmenter le serveur", roll: "Informatique + Intuition [Traitement de données] vs Serveur + Corruption", effect: "1×/semaine, +1 à l'Indice du serveur." },
            { name: "Configurer les attributs du serveur", roll: "Informatique + Logique [Traitement de données] vs Indice + Firewall", effect: "Échange l'Indice de deux attributs (permanent)." },
          ],
        },
        {
          id: "vide",
          label: "Le Nœud vide",
          role: "Aucune fonction connue — la GPM le baptise « nœud mystère ».",
          actions: [],
        },
      ],
    },
  },

  /* Régime cyberdeck SR5 — lu par Cyberdeck
     via App.editionModule.cyberdeckModel. 4 attributs ASDF réallouables par
     action gratuite (p.229, réallocation motorisée) ; moniteur du deck
     et Limites d'attribut. */
  cyberdeckModel: {
    attrKeys: ["attack", "sleaze", "dataProcessing", "firewall"],
    reallocatable: true,
    reallocCostLabel: "action gratuite (p.229)",
    hasReroll: false,
    hasBiofeedbackFilter: false,
    label: "Cyberdeck",
    /** Moniteur matriciel du deck = 8 + (Indice d'appareil / 2), p.229.
        L'app ne porte pas de champ « Indice » séparé pour un deck (seulement
        ses 4 attributs) : approximation assumée = l'attribut le plus élevé,
        cohérent avec la fourchette officielle « Indice à Indice+3 » (p.441) où
        l'attribut haut plafonne près de l'Indice réel. */
    monitorSize(deck) {
      const vals = Object.values((deck && deck.attrs) || {});
      const top = vals.length ? Math.max(...vals) : 0;
      return 8 + Math.ceil(top / 2);
    },
    /* Catalogue d'actions matricielles OFFENSIVES (colonne « ATTAQUE »
       p.247, compétence Cybercombat). Pool simplifié = l'attribut du deck lié
       à la Limite entre crochets ([Attaque] → attack, [Corruption] → sleaze) ;
       VD chiffrée seulement pour le pic de données (VD = indice d'Attaque,
       p.242 — les +1/succès exc. et +2/mark s'ajoutent live, côté MJ). */
    /* `actionKey` (lot G2) — la CLÉ DU CATALOGUE que cette ligne de râtelier
       débite quand on la tape. Miroir exact de `fireModes[].actionKey`, qui
       fait déjà ça pour les modes de tir depuis F2 : la porte connaît le geste
       qu'elle facture, et le catalogue reste la seule source du coût.

       ⚠ Sans elle, ces quatre lignes étaient GRATUITES : `deck-action` lançait
       les dés sans jamais toucher au budget d'actions, alors que la même
       action depuis la feuille coûtait une complexe. L'entrée de catalogue
       correspondante porte `via: "matrice"` et ne s'affiche plus dans la
       feuille — les deux moitiés vont ensemble, on ne ferme pas une porte sans
       brancher le débit sur celle qui reste. */
    actions: [
      {
        key: "spike",
        actionKey: "mxPicDonnees",
        name: "Pic de données",
        type: "attack",
        page: 242,
        pool: (d) => (d.attrs || {}).attack || 0,
        dv: (d) => (d.attrs || {}).attack || 0,
      },
      {
        key: "crash",
        actionKey: "mxPlanterProgramme",
        name: "Planter un programme",
        type: "crash",
        page: 243,
        pool: (d) => (d.attrs || {}).attack || 0,
        dv: () => null,
      },
      {
        key: "erasemark",
        actionKey: "mxEffacerMark",
        name: "Effacer une mark",
        type: "erase",
        page: 242,
        pool: (d) => (d.attrs || {}).attack || 0,
        dv: () => null,
      },
      {
        key: "hackfly",
        actionKey: "mxHackerVolee",
        name: "Hacker à la volée",
        type: "access",
        page: 242,
        pool: (d) => (d.attrs || {}).sleaze || 0,
        dv: () => null,
      },
    ],
    /* Programmes matriciels (CYBERPROGRAMMES, p.246-248 ; collecte 2026-07-15).
       Dans cette app, les 4 attributs du deck (attack/sleaze/dataProcessing/
       firewall) SONT les limites matricielles et alimentent pools d'actions,
       défense (Firewall) et affichage — un programme qui relève un attribut/
       limite est donc pleinement motorisé via `attr:{…}` (effectiveAttrs).
       `dvByType`/`poolByType` restent pour les rares bonus purement liés à une
       action (Marteau = +VD au pic). `effect: null` = réellement non
       motorisable ici : bonus sur une action non modélisée (éditer/traquer un
       fichier…), résistance à un jet non tracké, ou effet narratif/règle. */
    programs: [
      { key: "configurateur", name: "Configurateur", page: 246, effect: null }, // config alternative rechargeable (narratif)
      {
        key: "cryptage",
        name: "Cryptage",
        page: 246,
        effect: { attr: { firewall: 1 } },
      }, // +1 Firewall (défense)
      { key: "edition", name: "Édition", page: 247, effect: null }, // +2 limite TdD pour « éditer un fichier » (action non modélisée)
      {
        key: "gommage-de-bruit",
        name: "Gommage de bruit",
        page: 247,
        effect: null,
      }, // réduction de bruit 2 (non tracké)
      {
        key: "machine-virtuelle",
        name: "Machine virtuelle",
        page: 247,
        effect: null,
      }, // +2 emplacements, +1 case dégât encaissé
      { key: "navigateur", name: "Navigateur", page: 247, effect: null }, // ÷2 temps de recherche matricielle
      {
        key: "toolbox",
        name: "Toolbox",
        page: 247,
        effect: { attr: { dataProcessing: 1 } },
      }, // +1 Traitement de données
      { key: "armure", name: "Armure", page: 247, effect: null }, // +2 dés résistance dommages matriciels (jet non tracké)
      { key: "agresseur", name: "Agresseur", page: 247, effect: null }, // +1 dégâts des marks (hors actions codées)
      { key: "biofeedback", name: "Biofeedback", page: 247, effect: null }, // dégâts biofeedback si cible organique (narratif)
      { key: "blackout", name: "Blackout", page: 247, effect: null }, // Biofeedback étourdissant seul (narratif)
      { key: "carapace", name: "Carapace", page: 247, effect: null }, // +1 dé résistance matriciel & biofeedback (jet non tracké)
      {
        key: "decryptage",
        name: "Décryptage",
        page: 247,
        effect: { attr: { attack: 1 } },
      }, // +1 Attaque (limite du Pic de données)
      { key: "demolition", name: "Démolition", page: 247, effect: null }, // +1 indice bombes matricielles
      { key: "desamorcage", name: "Désamorçage", page: 247, effect: null }, // +4 dés résistance bombes (jet non tracké)
      { key: "discretion", name: "Discrétion", page: 247, effect: null }, // +2 dés défense contre pistage (jet non tracké)
      {
        key: "exploitation",
        name: "Exploitation",
        page: 247,
        effect: { attr: { sleaze: 2 } },
      }, // +2 Corruption (Hacker à la volée)
      {
        key: "filtre-de-biofeedback",
        name: "Filtre de biofeedback",
        page: 247,
        effect: null,
      }, // +2 dés résistance biofeedback (jet non tracké)
      { key: "fork", name: "Fork", page: 247, effect: null }, // 2 cibles/1 action (règle)
      {
        key: "furtivite",
        name: "Furtivité",
        page: 247,
        effect: { attr: { sleaze: 1 } },
      }, // +1 Corruption
      { key: "garde", name: "Garde", page: 247, effect: null }, // réduit les dégâts des marks (défense, jet non tracké)
      { key: "maquillage", name: "Maquillage", page: 247, effect: null }, // apparence des icônes (narratif)
      {
        key: "marteau",
        name: "Marteau",
        page: 247,
        effect: { dvByType: { attack: 2 } },
      }, // +2 cases de dégâts au Pic de données
      { key: "pistage", name: "Pistage", page: 248, effect: null }, // +2 limite TdD pour « traquer une icône » (action non modélisée)
      { key: "surveillance", name: "Surveillance", page: 248, effect: null }, // connaît son Score de Surveillance (narratif)
      { key: "verrouillage", name: "Verrouillage", page: 248, effect: null }, // verrouille la connexion sur dégât (règle)
    ],
  },

  /* ----
     ATTRIBUTS PAR MÉTATYPE — table officielle p.68
     Format : { min, max } pour chaque attribut
     CON/AGI/REA/FOR/VOL/LOG/INT/CHA/CHC
  ---- */
  attrRange: {
    Humain: {
      CON: [1, 6],
      AGI: [1, 6],
      REA: [1, 6],
      FOR: [1, 6],
      VOL: [1, 6],
      LOG: [1, 6],
      INT: [1, 6],
      CHA: [1, 6],
      CHC: [2, 7],
    },
    Elfe: {
      CON: [1, 6],
      AGI: [2, 7],
      REA: [1, 6],
      FOR: [1, 6],
      VOL: [1, 6],
      LOG: [1, 6],
      INT: [1, 6],
      CHA: [3, 8],
      CHC: [1, 6],
    },
    Nain: {
      CON: [3, 8],
      AGI: [1, 6],
      REA: [1, 5],
      FOR: [3, 8],
      VOL: [2, 7],
      LOG: [1, 6],
      INT: [1, 6],
      CHA: [1, 6],
      CHC: [1, 6],
    },
    Ork: {
      CON: [4, 9],
      AGI: [1, 6],
      REA: [1, 6],
      FOR: [3, 8],
      VOL: [1, 6],
      LOG: [1, 5],
      INT: [1, 6],
      CHA: [1, 5],
      CHC: [1, 6],
    },
    Troll: {
      CON: [5, 10],
      AGI: [1, 5],
      REA: [1, 6],
      FOR: [5, 10],
      VOL: [1, 6],
      LOG: [1, 5],
      INT: [1, 5],
      CHA: [1, 4],
      CHC: [1, 6],
    },
  },

  /* ----
     ATTRIBUTS DE BASE PAR NIVEAU DE PROFESSIONNALISME
     Calibrés sur les PNJ de référence du livre (p.382-388)
     Prof 0 = Voyou décérébré, Prof 6 = Forces spéciales
  ---- */
  attrByProf: {
    //        CON  AGI  REA  FOR  VOL  LOG  INT  CHA  ESS
    0: {
      CON: 3,
      AGI: 3,
      REA: 3,
      FOR: 3,
      VOL: 3,
      LOG: 2,
      INT: 3,
      CHA: 2,
      ESS: 6,
    }, // Voyou/décérébré
    1: {
      CON: 4,
      AGI: 4,
      REA: 3,
      FOR: 4,
      VOL: 3,
      LOG: 2,
      INT: 3,
      CHA: 3,
      ESS: 6,
    }, // Ganger
    2: {
      CON: 4,
      AGI: 4,
      REA: 4,
      FOR: 3,
      VOL: 3,
      LOG: 2,
      INT: 3,
      CHA: 3,
      ESS: 6,
    }, // Sécu corpo de base
    3: {
      CON: 4,
      AGI: 3,
      REA: 4,
      FOR: 3,
      VOL: 3,
      LOG: 2,
      INT: 3,
      CHA: 3,
      ESS: 6,
    }, // Police de rue
    4: {
      CON: 4,
      AGI: 5,
      REA: 4,
      FOR: 4,
      VOL: 4,
      LOG: 3,
      INT: 4,
      CHA: 3,
      ESS: 6,
    }, // Crime organisé / sécu entraînée
    5: {
      CON: 6,
      AGI: 5,
      REA: 5,
      FOR: 4,
      VOL: 4,
      LOG: 4,
      INT: 5,
      CHA: 3,
      ESS: 1.9,
    }, // Sécu d'élite corpo (cyberware)
    6: {
      CON: 6,
      AGI: 6,
      REA: 5,
      FOR: 5,
      VOL: 5,
      LOG: 4,
      INT: 6,
      CHA: 4,
      ESS: 2.3,
    }, // Forces spéciales (full cyberware)
  },

  /* Modificateurs métatype sur les attributs de base des PNJ (p.382) */
  metaMod: {
    Humain: {},
    Elfe: { AGI: +1, CHA: +2 },
    Nain: { CON: +2, REA: -1, FOR: +2, VOL: +1 },
    Ork: { CON: +3, FOR: -1, LOG: -1, CHA: -1 },
    Troll: { CON: +4, AGI: -1, FOR: +4, LOG: -1, INT: -1, CHA: -2 },
  },

  /* ---- Armure officielle par proRating ---- */
  armureByProf: { 0: 0, 1: 9, 2: 12, 3: 12, 4: 9, 5: 18, 6: 18 },

  /** Archétype utilisé pour un spider (decker de sécurité lié à un serveur)
      — toujours le même en SR5. */
  spiderArchetype() {
    return "Spécialiste contre-mesures";
  },
  /** Valeur du champ "special" du générateur PNJ pour un spider. */
  spiderSpecial: "Decker",

  /** Bonus d'indice quand le serveur gère aussi la sécurité physique.
      Neutre : SR5 n'a pas cette règle (concept propre à Anarchy 2.0). */
  secPhysBonus: null,

  /* ---- Initiative ----
     Règle SR5 p.159 : Initiative = RÉA + INT + 1D6. Les dés supplémentaires
     viennent UNIQUEMENT des augmentations/pouvoirs (appliqués par BonusEngine),
     jamais de la cote de prof. La base reste donc 1D6 pour tout métahumain ;
     le champ `dice` vaut 1 partout (conservé pour compat. de forme). */
  initByProf: {
    0: { dice: 1 },
    1: { dice: 1 },
    2: { dice: 1 },
    3: { dice: 1 },
    4: { dice: 1 },
    5: { dice: 1 },
    6: { dice: 1 },
  },

  /* Plafond de dés d'initiative (SR5 p.159 : max 5D6). Lu par BonusEngine. */
  maxInitDice: 5,

  /* Sources de dés d'initiative issues des livres (cyber/bioware), toutes
     reconnues par BonusEngine.CYBER_BONUS. Pool DÉDIÉ (distinct du cyber
     générique) pour varier l'origine des dés des combattants mundains sans en
     refiler au hasard à des PNJ non augmentés. */
  initAugPool: [
    { label: "Réflexes câblés 1 [+1D6 initiative, +1 passe]", dice: 1 },
    { label: "Réflexes câblés 2 [+2D6 initiative, +2 passes]", dice: 2 },
    { label: "Réflexes câblés 3 [+3D6 initiative, +3 passes]", dice: 3 },
    { label: "Booster synaptique 1 [bioware, +1D6 initiative]", dice: 1 },
    { label: "Booster synaptique 2 [bioware, +2D6 initiative]", dice: 2 },
    { label: "Move-by-Wire 2 [+2D6 initiative, +2 passes]", dice: 2 },
  ],

  /** Tire une source d'init aléatoire, dés bornés par la cote (le plafond 5D6
      final reste géré par BonusEngine). Renvoie un libellé, jamais null. */
  initAugFor(proRating) {
    const maxBonus = proRating >= 6 ? 3 : 2;
    const eligible = this.initAugPool.filter((s) => s.dice <= maxBonus);
    return Utils.rand(eligible).label;
  },

  /* ---- Options du formulaire ---- */
  formOptions: {
    meta: ["Aléatoire", "Humain", "Elfe", "Nain", "Ork", "Troll"],
    gender: ["Aléatoire", "M", "F", "NB"],
    proRating: ["Aléatoire", "0", "1", "2", "3", "4", "5", "6"],
    archetype: [
      "Aléatoire",
      // Bas de l'échelle
      "Civil ordinaire",
      "Voyou de bas étage",
      "Décérébré / Foule en colère",
      "Sans-abri des Barrens",
      "Travailleur usine / docker",
      // Gangs
      "Ganger de rue",
      "Ganger vétéran",
      "Go-ganger",
      "Lieutenant de gang",
      "Ganger Halloweeners",
      "Ganger Ancients (elfe)",
      "Ganger Ork Rights Commission",
      // Sécurité corpo
      "Agent de sécurité corpo (entrée)",
      "Garde corpo (patrouille)",
      "Garde corpo (VIP)",
      "Agent de sécurité Renraku",
      "Agent de sécurité Ares",
      "Agent de sécurité Aztechnology",
      "Samouraï rouge Renraku",
      "Séraphin Ares",
      "Commando Aztlan",
      // Police et maintien de l'ordre
      "Flic des rues (Lone Star)",
      "Officier Knight Errant",
      "Détective Lone Star",
      "SWAT Knight Errant",
      "Unité anti-magie",
      // Crime organisé
      "Soldat Mafia",
      "Capo Mafia",
      "Gros bras Yakuza",
      "Wakagashira Yakuza",
      "Coursier Triade",
      "Gros bras Triade",
      "Vory v Zakone",
      "Koshari (contrebandier amérindien)",
      // Militaire & mercenaire
      "Soldat UCAS",
      "Soldat CAS",
      "Commando NAN",
      "Mercenaire freelance",
      "Mercenaire Ares private",
      "Pilote militaire",
      "Agent de renseignement",
      // Professionnels spécialisés
      "Contrebandier",
      "Passeur de frontière",
      "Pilote de location",
      "Trafiquant d'armes",
      "Dealer de rue",
      "Chimiste clandestin",
      "Cambrioleur professionnel",
      "Assassin freelance",
      "Faussaire",
      "Espion industriel",
      // Éveillés divers
      "Mage hermétique de rue",
      "Chaman urbain",
      "Adepte de rue",
      "Mage Aztechnology (sacrifice)",
      "Initié hermétique",
      // Techniciens
      "Rigger go-ganger",
      "Rigger militaire",
      "Decker freelance",
      "Technicien matriciel corpo",
      "Spécialiste contre-mesures",
      // Corpo & contacts
      "Cadre corpo",
      "Agent corpo",
      "Négociateur corpo",
      "Mage salarié",
    ],
    special: [
      "Aucun",
      "Aléatoire",
      "Lieutenant",
      "Decker",
      "Rigger",
      "Adepte",
      "Mage hermétique",
      "Chaman",
      "Technomancien",
      "Mage Aztechnology",
    ],
  },

  /* ----
     POOL DE COMPÉTENCES PAR ARCHÉTYPE
     Chaque profession tire 3-5 compétences dans son pool.
     Le niveau final = base + prof + variation aléatoire.
  ---- */
  skillPools: {
    // --- Bas de l'échelle ---
    "Civil ordinaire": [
      "Armes contondantes",
      "Combat à mains nues",
      "Perception",
      "Étiquette",
      "Négociation",
      "Discrétion",
      "Course",
      "Premiers soins",
    ],
    "Voyou de bas étage": [
      "Armes contondantes",
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Discrétion",
      "Course",
      "Perception",
      "Pistolets",
    ],
    "Décérébré / Foule en colère": [
      "Armes contondantes",
      "Combat à mains nues",
      "Intimidation",
      "Course",
    ],
    "Sans-abri des Barrens": [
      "Combat à mains nues",
      "Discrétion",
      "Perception",
      "Survie",
      "Premiers soins",
      "Étiquette (La rue)",
    ],
    "Travailleur usine / docker": [
      "Armes contondantes",
      "Combat à mains nues",
      "Course",
      "Mécanique industrielle",
      "Perception",
      "Pilotage (engins de chantier)",
    ],
    // --- Gangs ---
    "Ganger de rue": [
      "Armes contondantes",
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Pistolets",
      "Étiquette (La rue)",
      "Course",
      "Discrétion",
    ],
    "Ganger vétéran": [
      "Armes contondantes",
      "Armes tranchantes",
      "Combat à mains nues",
      "Armes à feu",
      "Intimidation",
      "Pistolets",
      "Étiquette (La rue)",
      "Leadership",
      "Perception",
    ],
    "Go-ganger": [
      "Armes à feu",
      "Pistolets",
      "Combat à mains nues",
      "Pilotage (motos)",
      "Mécanique automobile",
      "Intimidation",
      "Perception",
    ],
    "Lieutenant de gang": [
      "Armes automatiques",
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Leadership",
      "Pistolets",
      "Étiquette (La rue)",
      "Perception",
    ],
    "Ganger Halloweeners": [
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Explosifs",
      "Pistolets",
      "Étiquette (La rue)",
      "Discrétion",
    ],
    "Ganger Ancients (elfe)": [
      "Armes tranchantes",
      "Combat à mains nues",
      "Armes à feu",
      "Discrétion",
      "Étiquette (La rue)",
      "Perception",
      "Pilotage (motos)",
    ],
    "Ganger Ork Rights": [
      "Armes contondantes",
      "Combat à mains nues",
      "Intimidation",
      "Leadership",
      "Étiquette (Métahumains)",
      "Perception",
    ],
    // --- Sécurité corpo ---
    "Agent de sécurité corpo (entrée)": [
      "Armes automatiques",
      "Combat à mains nues",
      "Course",
      "Étiquette",
      "Perception",
      "Pistolets",
    ],
    "Garde corpo (patrouille)": [
      "Armes automatiques",
      "Combat à mains nues",
      "Course",
      "Étiquette",
      "Perception",
      "Pistolets",
      "Premiers soins",
    ],
    "Garde corpo (VIP)": [
      "Armes automatiques",
      "Armes à feu",
      "Combat à mains nues",
      "Discrétion",
      "Étiquette (Corporations)",
      "Perception",
      "Pistolets",
      "Premiers soins",
    ],
    "Agent de sécurité Renraku": [
      "Armes automatiques",
      "Combat à mains nues",
      "Cybercombat",
      "Électronique",
      "Perception",
      "Pistolets",
      "Samouraï (Arts martiaux)",
    ],
    "Agent de sécurité Ares": [
      "Armes automatiques",
      "Armes à feu",
      "Combat à mains nues",
      "Explosifs",
      "Perception",
      "Pistolets",
    ],
    "Agent de sécurité Aztechnology": [
      "Armes automatiques",
      "Combat à mains nues",
      "Armes à feu",
      "Connaissance ésotérique",
      "Perception",
      "Pistolets",
    ],
    "Samouraï rouge Renraku": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Discrétion",
      "Électronique",
      "Perception",
    ],
    "Séraphin Ares": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Explosifs",
      "Perception",
      "Pilotage",
    ],
    "Commando Aztlan": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Conjuration",
      "Perception",
      "Survie",
    ],
    // --- Police ---
    "Flic des rues (Lone Star)": [
      "Armes contondantes",
      "Armes automatiques",
      "Combat à mains nues",
      "Course",
      "Perception",
      "Pistolets",
      "Criminalité locale",
      "Maintien de l'ordre",
    ],
    "Officier Knight Errant": [
      "Armes automatiques",
      "Combat à mains nues",
      "Course",
      "Étiquette",
      "Perception",
      "Pistolets",
      "Procédures de sécurité",
    ],
    "Détective Lone Star": [
      "Armes à feu",
      "Combat à mains nues",
      "Enquête",
      "Étiquette (La rue)",
      "Informatique",
      "Perception",
      "Pistolets",
      "Psychologie",
    ],
    "SWAT Knight Errant": [
      "Armes à feu (GC)",
      "Armes automatiques",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Explosifs",
      "Perception",
    ],
    "Unité anti-magie": [
      "Armes à feu",
      "Combat à mains nues",
      "Observation astrale",
      "Perception",
      "Pistolets",
      "Résistance aux sorts",
    ],
    // --- Crime organisé ---
    "Soldat Mafia": [
      "Armes automatiques",
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Perception",
      "Pistolets",
    ],
    "Capo Mafia": [
      "Armes automatiques",
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Leadership",
      "Négociation",
      "Pistolets",
      "Perception",
    ],
    "Gros bras Yakuza": [
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Pistolets",
      "Étiquette (Yakuza)",
    ],
    "Wakagashira Yakuza": [
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Leadership",
      "Négociation",
      "Pistolets",
      "Étiquette (Yakuza)",
    ],
    "Coursier Triade": [
      "Armes tranchantes",
      "Combat à mains nues",
      "Discrétion",
      "Pilotage",
      "Perception",
      "Pistolets",
    ],
    "Gros bras Triade": [
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Pistolets",
      "Arts martiaux",
      "Perception",
    ],
    "Vory v Zakone": [
      "Armes automatiques",
      "Armes tranchantes",
      "Combat à mains nues",
      "Intimidation",
      "Pistolets",
      "Survie",
    ],
    "Koshari (contrebandier amérindien)": [
      "Armes à feu",
      "Combat à mains nues",
      "Discrétion",
      "Pilotage (aéronefs T-bird)",
      "Connaissance ésotérique",
      "Survie",
    ],
    // --- Militaire & mercenaire ---
    "Soldat UCAS": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Explosifs",
      "Perception",
      "Survie",
    ],
    "Soldat CAS": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Explosifs",
      "Perception",
      "Pilotage",
    ],
    "Commando NAN": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Discrétion",
      "Perception",
      "Survie",
      "Connaissance ésotérique",
    ],
    "Mercenaire freelance": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Explosifs",
      "Perception",
      "Pilotage",
      "Premiers soins",
    ],
    "Mercenaire Ares private": [
      "Armes à feu (GC)",
      "Athlétisme (GC)",
      "Combat rapproché (GC)",
      "Explosifs",
      "Électronique",
      "Perception",
    ],
    "Pilote militaire": [
      "Armes à feu",
      "Athlétisme",
      "Combat à mains nues",
      "Pilotage (aéronefs)",
      "Pilotage (drones)",
      "Perception",
      "Mécaniques aéro",
    ],
    "Agent de renseignement": [
      "Armes à feu",
      "Combat à mains nues",
      "Discrétion",
      "Électronique",
      "Étiquette",
      "Hacking",
      "Perception",
      "Psychologie",
    ],
    // --- Spécialisés ---
    Contrebandier: [
      "Armes à feu",
      "Combat à mains nues",
      "Discrétion",
      "Mécanique",
      "Pilotage (GC)",
      "Perception",
    ],
    "Passeur de frontière": [
      "Armes à feu",
      "Discrétion",
      "Étiquette",
      "Pilotage (GC)",
      "Survie",
      "Perception",
    ],
    "Pilote de location": [
      "Armes à feu",
      "Combat à mains nues",
      "Discrétion",
      "Pilotage (GC)",
      "Perception",
    ],
    "Trafiquant d'armes": [
      "Armes à feu",
      "Combat à mains nues",
      "Étiquette (La rue)",
      "Hardware",
      "Négociation",
      "Perception",
    ],
    "Dealer de rue": [
      "Armes tranchantes",
      "Combat à mains nues",
      "Discrétion",
      "Étiquette (La rue)",
      "Intimidation",
      "Perception",
    ],
    "Chimiste clandestin": [
      "Armes à feu",
      "Chimie",
      "Combat à mains nues",
      "Électronique",
      "Perception",
      "Premiers soins",
    ],
    "Cambrioleur professionnel": [
      "Acrobaties",
      "Armes à feu",
      "Combat à mains nues",
      "Crochetage",
      "Discrétion",
      "Électronique",
      "Perception",
    ],
    "Assassin freelance": [
      "Armes à feu",
      "Armes tranchantes",
      "Combat à mains nues",
      "Discrétion",
      "Imposition",
      "Perception",
      "Pistolets",
    ],
    Faussaire: [
      "Armes à feu",
      "Combat à mains nues",
      "Contrefaçon",
      "Électronique",
      "Hacking",
      "Perception",
    ],
    "Espion industriel": [
      "Armes à feu",
      "Combat à mains nues",
      "Discrétion",
      "Électronique",
      "Étiquette (Corporations)",
      "Hacking",
      "Perception",
    ],
    // --- Éveillés ---
    "Mage hermétique de rue": [
      "Contresort",
      "Conjuration (GC)",
      "Lancer de sorts",
      "Observation astrale",
      "Perception",
    ],
    "Chaman urbain": [
      "Conjuration (GC)",
      "Lancer de sorts",
      "Observation astrale",
      "Perception",
      "Survie",
    ],
    "Adepte de rue": [
      "Armes à feu",
      "Armes tranchantes",
      "Combat rapproché (GC)",
      "Discrétion",
      "Perception",
    ],
    "Mage Aztechnology (sacrifice)": [
      "Contresort",
      "Conjuration (GC)",
      "Lancer de sorts",
      "Observation astrale",
      "Perception",
      "Rituel sacrificiel",
    ],
    "Initié hermétique": [
      "Contresort",
      "Conjuration (GC)",
      "Lancer de sorts",
      "Magie rituelle",
      "Observation astrale",
      "Perception",
    ],
    // --- Techniciens ---
    "Rigger go-ganger": [
      "Armes à feu",
      "Combat à mains nues",
      "Hardware",
      "Pilotage (GC)",
      "Ingénierie (drones)",
      "Perception",
    ],
    "Rigger militaire": [
      "Armes à feu",
      "Athlétisme",
      "Hardware",
      "Pilotage (GC)",
      "Ingénierie (drones)",
      "Perception",
      "Explosifs",
    ],
    "Decker freelance": [
      "Cybercombat",
      "Électronique (GC)",
      "Hacking (GC)",
      "Informatique",
      "Perception",
      "Pistolets",
    ],
    "Technicien matriciel corpo": [
      "Cybercombat",
      "Électronique (GC)",
      "Hacking (GC)",
      "Informatique",
      "Perception",
    ],
    "Spécialiste contre-mesures": [
      "Cybercombat",
      "Électronique (GC)",
      "Hacking (GC)",
      "Hardware",
      "Informatique",
      "Perception",
    ],
    // --- Corpo & contacts ---
    "Cadre corpo": [
      "Négociation",
      "Étiquette",
      "Leadership",
      "Imposture",
      "Perception",
      "Informatique",
      "Pistolets",
    ],
    "Agent corpo": [
      "Pistolets",
      "Armes automatiques",
      "Combat à mains nues",
      "Étiquette",
      "Perception",
      "Informatique",
      "Premiers soins",
    ],
    "Négociateur corpo": [
      "Négociation",
      "Étiquette",
      "Leadership",
      "Imposture",
      "Escroquerie",
      "Perception",
      "Pistolets",
    ],
    "Mage salarié": [
      "Lancement de sorts",
      "Invocation",
      "Contresort",
      "Perception",
      "Étiquette",
      "Négociation",
      "Informatique",
    ],
  },

  /* ---- Nombre de compétences tirées par proRating ---- */
  skillCount: { 0: 3, 1: 4, 2: 4, 3: 4, 4: 5, 5: 5, 6: 6 },

  /* ---- Compétences spéciales par spécialisation ---- */
  specialSkills: {
    Lieutenant: [
      { name: "Leadership", bonus: 3 },
      { name: "Intimidation", bonus: 2 },
    ],
    Decker: [
      { name: "Cybercombat", bonus: 5 },
      { name: "Électronique (GC)", bonus: 4 },
      { name: "Hacking (GC)", bonus: 6 },
      { name: "Informatique", bonus: 4 },
    ],
    Rigger: [
      { name: "Pilotage (GC)", bonus: 5 },
      { name: "Ingénierie (drones)", bonus: 5 },
      { name: "Hardware", bonus: 3 },
      { name: "Cybercombat (drones)", bonus: 3 },
    ],
    Adepte: [
      { name: "Combat rapproché (GC)", bonus: 3 },
      { name: "Discrétion", bonus: 2 },
    ],
    "Mage hermétique": [
      { name: "Contresort", bonus: 4 },
      { name: "Lancer de sorts", bonus: 4 },
      { name: "Observation astrale", bonus: 4 },
      { name: "Conjuration (GC)", bonus: 3 },
    ],
    Chaman: [
      { name: "Conjuration (GC)", bonus: 5 },
      { name: "Lancer de sorts", bonus: 3 },
      { name: "Observation astrale", bonus: 4 },
    ],
    Technomancien: [
      { name: "Compilation", bonus: 7 },
      { name: "Cybercombat", bonus: 6 },
      { name: "Décompilation", bonus: 6 },
      { name: "Informatique", bonus: 6 },
    ],
    "Mage Aztechnology": [
      { name: "Conjuration (GC)", bonus: 5 },
      { name: "Lancer de sorts", bonus: 5 },
      { name: "Observation astrale", bonus: 4 },
      { name: "Rituel sacrificiel", bonus: 3 },
    ],
  },

  spellsByTradition: {
    "Mage hermétique": [
      "Barrière physique",
      "Boule étourdissante",
      "Détection de la vie",
      "Éclair de force",
      "Lumière",
      "Silence",
      "Armure",
      "Clairvoyance",
      "Manipulation physique",
    ],
    Chaman: [
      "Guérison",
      "Invisibilité",
      "Lumière",
      "Manipulation physique",
      "Sommeil",
      "Confusion",
      "Armure",
      "Détection des ennemis",
    ],
    "Mage Aztechnology": [
      "Foudre sanglante",
      "Terreur",
      "Armure",
      "Éclair de force",
      "Invocation de serviteurs",
    ],
    "Initié hermétique": [
      "Barrière physique",
      "Boule étourdissante",
      "Détection de la vie",
      "Éclair de force",
      "Lumière",
      "Armure",
      "Clairvoyance",
    ],
  },

  augsBySpecial: {
    Lieutenant: (proRating) =>
      proRating >= 3
        ? [
            EditionSR5.initAugFor(proRating),
            "Yeux cybernétiques (smartlink, vision nocturne)",
          ]
        : [],
    Decker: (proRating) => [
      "Datajack",
      Utils.rand(
        EditionSR5.equipPools.cyberdecks[EditionSR5._deckTier(proRating)],
      ),
    ],
    Rigger: () => [
      "Câblage de contrôle de véhicules",
      "Console de commande rigger",
    ],
    // V2b : les 4 entrées Éveillées (Adepte/Mage hermétique/Chaman/Mage
    // Aztechnology) ont été retirées — mortes depuis toujours. `_isAwakened`
    // les classe TOUTES comme Éveillées (magSpecials), et generate() force
    // `augs = []` pour tout Éveillé AVANT même d'appeler ce producteur (le
    // ternaire ne l'évalue pas). Les supprimer ne change rien au résultat ;
    // le lookup retombe sur "Aucun" ci-dessous, dont le retour est de toute
    // façon jeté par ce même garde-fou.
    Technomancien: () => ["Renfort naturel"],
    // Mundain aguerri (prof ≥ 4) : une source d'init variée, plus parfois un
    // autre cyber de saveur. Sous prof 4 : rien (initiative base 1D6).
    Aucun: (proRating) =>
      proRating >= 4
        ? [
            EditionSR5.initAugFor(proRating),
            ...(Utils.randBool(0.5)
              ? [
                  Utils.rand([
                    "Yeux cybernétiques (smartlink, vision nocturne)",
                    "Accroissement de réaction 1",
                    "Tonification musculaire 1",
                    "Armure dermique 1",
                  ]),
                ]
              : []),
          ]
        : [],
  },

  /* ----
     POOLS D'ÉQUIPEMENT — par catégorie
     generate() tire dans la catégorie correspondant au prof/profession
  ---- */
  equipPools: {
    commlinks: {
      bas: [
        "Commlink Aztechnology Calible",
        "Commlink Meta Link (Indice 1)",
        "Commlink Sony Emperor (Indice 2)",
      ],
      moyen: [
        "Commlink Renraku Sensei (Indice 3)",
        "Commlink Hermes Ikon (Indice 4)",
      ],
      haut: [
        "Commlink Hermes Ikon (Indice 4)",
        "Commlink Erika Elite (Indice 4)",
        "Commlink Novatech Airware (Indice 5)",
      ],
      elite: [
        "Commlink Erika Elite (Indice 4)",
        "Commlink Hermes Ikon (Indice 5)",
        "Commlink Sony CIY-720 (Indice 5)",
      ],
    },
    // Cyberdecks p.439-441 (Att/Corr/TDD/FW) — mêmes paliers de prof que
    // commlinks (cf. _deckTier). Lu par Cyberdeck.parseLegacy à la génération.
    cyberdecks: {
      bas: [
        "Cyberdeck Erika MCD-1 (Att 4, Corr 3, TDD 3, FW 2)",
        "Cyberdeck Microdeck Summit (Att 2, Corr 2, TDD 3, FW 4)",
      ],
      moyen: [
        "Cyberdeck Hermes Chariot (Att 3, Corr 5, TDD 4, FW 3)",
        "Cyberdeck Novatech Navigator (Att 3, Corr 3, TDD 5, FW 4)",
      ],
      haut: [
        "Cyberdeck Renraku Tsurugi (Att 5, Corr 4, TDD 4, FW 3)",
        "Cyberdeck Sony CIY-720 (Att 4, Corr 3, TDD 5, FW 6)",
      ],
      elite: [
        "Cyberdeck Shiawase Cyber-5 (Att 5, Corr 4, TDD 6, FW 7)",
        "Cyberdeck Fairlight Excalibur (Att 8, Corr 6, TDD 5, FW 4)",
      ],
    },
    // Pistolets de poche p.427 (catégorie absente de la sélection initiale).
    pistoletsPoche: [
      "Fichetti Tiffani Needler [PRE 5, VD 8P(f), PA +5, SA, 4(c)]",
      "Streetline Special [PRE 4, VD 6P, PA —, SA, 6(c)]",
      "Walther Palm Pistol [PRE 4, VD 7P, PA —, CC/TR, 2(cb)]",
      "Fichetti Tiffani Self-Defender 2075 [PRE 4, VD 6P, PA —, CC, 4(c)]",
      "Revolver Colt New Model [PRE 6, VD 4P, PA —, SA, 5(b)]",
    ],
    pistoletsLegers: [
      "Fichetti Security 600 [PRE 6(7), VD 7P, PA —, SA, 30(c), CR 0(1)]",
      "Colt America L36 [PRE 7, VD 7P, PA —, SA, 11(c)]",
      "Ares Light Fire 75 [PRE 6(8), VD 6P, PA —, SA, 16(c), smartgun]",
      "Ares Light Fire 70 [PRE 7, VD 6P, PA —, SA, 16(c)]",
      "Beretta 201T [PRE 6, VD 6P, PA —, SA, 21(c), crosse détachable, CR 0(1)]",
      "Taurus Omni-6 [PRE 5(6), VD 6P/7P, PA 0/-1, SA/CC, 6(cy), visée laser]",
      "Colt Agent Special [PRE 5, VD 8P, PA —, SA, 8(c)]",
      "Fichetti Executive Action [PRE 6, VD 7P, PA —, SA, 18(c)]",
      "Nitama Sporter [PRE 6(7), VD 6P, PA —, SA, 5(c)]",
      "Shiawase Arms Puzzler [PRE 4, VD 6P, PA —, SA, 12(c)]",
    ],
    pistoletsLourds: [
      "Ares Predator V [PRE 5(7), VD 8P, PA -1, SA, 15(c), smartgun]",
      "Browning Ultra-Power [PRE 5(6), VD 8P, PA -1, SA, 10(c)]",
      "Colt Government 2066 [PRE 6, VD 7P, PA -1, SA, 14(c)]",
      "Ruger Super Warhawk [PRE 5, VD 9P, PA -2, CC, 6(b)]",
      "Remington Roomsweeper [PRE 4, VD 7P, PA -1, SA, 8(m)]",
      "Ares Viper Slivergun [PRE 4, VD 9P(f), PA +4, SA/TR, 30(c), silencieux intégré]",
      "Cavalier Deputy [PRE 6, VD 7P, PA -1, SA, 7(b)]",
      "Colt Future Frontier [PRE 6, VD 8P, PA -1, CC, 7(b)]",
      "Cavalier Deputy [PRE 6, VD 7P, PA -1, SA, 7 (b)]",
      "Colt Future Frontier [PRE 5, VD 8P, PA -1, CC, 7 (b)]",
      "Onotari Arms Violator [PRE 5 (7), VD 7P, PA -1, SA, 10 (c)]",
      "Pistolet Lourd Pliant PSK-3 [PRE 4, VD 8P, PA -1, SA, 10 (c)]",
      "Pistolet Lourd Pliant PSK-3 v2 [PRE 5 (7), VD 7P, PA -1, SA, 10 (c)]",
      "Savalette Guardian [PRE 5 (7), VD 8P, PA -1, SA, 12 (c)]",
    ],
    mitraillettes: [
      "HK-227 [PRE 5(7), VD 7P, PA —, SA/TR/TA, 28(c), smartgun, silencieux, CR 0(1)]",
      "Ceska Black Scorpion [PRE 5, VD 6P, PA —, SA/TR, 35(c), CR 0(1)]",
      "Colt Cobra TZ-120 [PRE 4(5), VD 7P, PA —, SA/TR/TA, 32(c), CR 2(3)]",
      "HK Urban Combat [PRE 7(9), VD 8P, PA —, SA/TR/TA, 36(c)]",
      "Ingram Smartgun X [PRE 4(6), VD 8P, PA —, TR/TA, 32(c), CR 2]",
      "FN P93 Praetor [PRE 6, VD 8P, PA —, SA/TR/TA, 50(c), lampe torche, CR 1(2)]",
      "SCK Model 100 [PRE 5(7), VD 8P, PA —, SA/TR, 30(c), smartgun, crosse pliable, CR 0(1)]",
      "Uzi IV [PRE 4(5), VD 7P, PA —, TR, 24(c), crosse pliable, visée laser, CR 0(1)]",
      "Ares Crusader II [PRE 5(7), VD 7P, PA —, SA/TR, 40(c), smartgun, CR 2]",
      "Steyr TMP [PRE 4(5), VD 7P, PA —, SA/TR/TA, 30(c), visée laser]",
      "Cavalier Evanator [PRE 5 (6), VD 6P, PA —, TR/TA, 20 (c)]",
      "Fianchetti Military 100 [PRE 5 (7), VD 6P, PA —, SA/TR/TA, 20 (c)]",
      "Onotari Arms Equalizer [PRE 4 (5), VD 7P, PA —, TR/TA, 12 (c)]",
      "Pistolet Mitrailleur Pliant PPSK-4 [PRE 5 (6), VD 6P, PA —, SA/TR, 30 (c)]",
      "Remington Suppressor [PRE 6, VD 7P, PA -1, SA/TR, 15 (c)]",
      "Ares Executioner [PRE 4 (6), VD 7P, PA —, SA/TR/TA, 30 (c)]",
      "Ultimax 70 [PRE 5 (6), VD 6P, PA —, TR/TA, 15 (c)]",
      "Ares Sigma-3 [PRE 4 (6), VD 8P, PA —, SA/TR/TA, 50 (t)]",
      "Cavalier Arms Gladius [PRE 3 (4), VD 7P, PA —, TR/TA, 32 (c)]",
      "HK Urban Combat [PRE 7 (9), VD 8P, PA —, SA/TR/TA, 36 (c)]",
      "Krime Spree [PRE 4, VD 7P, PA —, TA, 30 (c)]",
    ],
    fusilsAssaut: [
      "Ares Alpha [PRE 5(7), VD 11P, PA -2, SA/TR/TA, 42(c), lance-grenades, CR 2]",
      "AK-97 [PRE 5, VD 10P, PA -2, SA/TR/TA, 38(c)]",
      "Colt M23 [PRE 4, VD 9P, PA -2, SA/TR/TA, 40(c)]",
      "FN HAR [PRE 5(6), VD 10P, PA -2, SA/TR/TA, 35(c), CR 2]",
      "HK XM30 [PRE 6(8), VD 9P, PA -2, SA/TR/TA, 30(c)]",
      "Yamaha Raiden [PRE 6(8), VD 11P, PA -2, TR/TA, 60(c), smartgun, silencieux, CR 1]",
      "AK-98 [PRE 5 (7), VD 10P, PA -2, SA/TR/TA, 38 (c)]",
      "Ares HVAR [PRE 5 (7), VD 8P, PA —, SA/TR/TA, 50 (c)]",
      "Colt Inception [PRE 7 (8), VD 10P, PA -1, SA/TR, 35 (c)]",
      "HK XM30 - Carabine [PRE 6 (8), VD 9P, PA -2, SA/TR/TA, 30 (c)]",
      "HK XM30 - Fusil [PRE 5 (7), VD 8P, PA -2, SA/TR/TA, 30 (c)]",
      "HK XM30 - Mitrailleuse légère [PRE 6 (8), VD 9P, PA -2, TR/TA, 30 (c)]",
      "HK XM30 - Shotgun [PRE 3 (5), VD 10P, PA -1, SA, 10 (c)]",
      "HK XM30 - Lance-grenades [PRE 4, VD *, PA —, CC, 6 (m)]",
      "Krupp Arms Kriegfaust [PRE 8, VD 9P, PA -1, SA/TR, 25 (t)]",
      "Nitama Optimum II [PRE 5 (7), VD 9P, PA -2, SA/TR/TA, 30 (c)]",
      "Nitama Optimum II - Shotgun [PRE 4 (6), VD 10P, PA -1, SA, 5 (m)]",
      "Carabine Ultimax Rain Forest [PRE 7, VD 14P, PA -4, SA, 18 (c)]",
      "SBD-44 [PRE 3, VD 10P, PA -1, SA/TR/TA, 32 (c)]",
      "Shiawase Arms Monsoon [PRE 5 (7), VD 10P, PA -1, SA/TA, 20 (cn)×6]",
    ],
    // Fusils à pompe (absents de la sélection initiale, p.429).
    shotguns: [
      "Defiance T-250 [PRE 4, VD 10P, PA -1, CC/SA, 5(m)]",
      "Enfield AS-7 [PRE 4(5), VD 13P, PA -1, SA/TR, 10(c) ou 24(t), visée laser]",
      "PJSS Model 55 [PRE 6, VD 11P, PA -1, CC, 2(cb), CR 0(1)]",
      "Auto-Assault 16 [PRE 4, VD 13P, PA -1, SA/TR/TA, 10 (c) ou 32 (t)]",
      "Cavalier Falchion [PRE 5 (7), VD 12P, PA -1, SA/TR, 8 (m)]",
      "Franchi SPAS-24 [PRE 4 (6), VD 12P, PA -1, SA/TR, 10 (c)]",
      "Krime Boss [PRE 3, VD 13P, PA -1, SA, 15 (t)]",
      "Mossberg AM-CMDT [PRE 5 (7), VD 12P, PA -1, SA/TR/TA, 10 (c)]",
      "Remington 990 [PRE 4, VD 11P, PA -1, SA, 8 (c)]",
      "Shiawase Arms Rain [PRE 4, VD 10P, PA -1, SA, 5 (cn)]",
      "Winchester Model 201 [PRE 8, VD 11P, PA -1, SA, 2 (cb)]",
      "Winchester Model 2054 [PRE 4 (5), VD 11P, PA -1, SA, 7 (m)]",
      "Winchester Model 2066 [PRE 8, VD 11P, PA -1, CC, 5 (m)]",
    ],
    // Mitrailleuses lourdes (absentes de la sélection initiale, p.430).
    mitrailleuses: [
      "Ingram Valiant [PRE 5(6), VD 9P, PA -2, TR/TA, 50(c) ou 100(bande), visée laser, CR 2(3)]",
      "Stoner-Ares M202 [PRE 5, VD 10P, PA -3, TA, 50(c) ou 100(bande)]",
      "RPK HMG [PRE 5, VD 12P, PA -4, TA, 50(c) ou 100(bande), CR 0(6)]",
      "GE Vindicator Minigun [PRE 4 (6), VD 9P, PA -4, TA, 100 ou 200 (bande)]",
      "Krime Wave [PRE 5, VD 10P, PA -2, TA, 50 (c) ou 100 (bande)]",
      "SA Nemesis [PRE 5 (7), VD 9P, PA -2, TR/TA, 50 (c) ou 100 (bande)]",
      "FN MAG-5 [PRE 4 (5), VD 11P, PA -3, TA, 50 (c) ou 100 (bande)]",
      "Ultimax MMG [PRE 5 (6), VD 10P, PA -2, TR/TA, 50 (c) ou 100 (bande)]",
      "Ruhrmetall SF-20 [PRE 5 (6), VD 12P, PA -4, TA, 50 (c) ou 100 (bande)]",
      "Ultimax HMG-2 [PRE 4 (5), VD 11P, PA -4, TA, 50 (c) ou 100 (bande)]",
    ],
    snipers: [
      "Ares Desert Strike [PRE 7, VD 13P, PA -4, SA, 14(c), CR 0(1)]",
      "Ranger Arms SM-5 [PRE 8, VD 14P, PA -5, SA, 15(c), silencieux, CR 0(1)]",
      "Remington 950 [PRE 7, VD 12P, PA -4, CC, 5(m)]",
      "Onotari JP-K50 [PRE 7, VD 12P, PA -3, SA/TR, 25(c)]",
      "Cavalier Arms Crockett EBR [PRE 6, VD 12P, PA -3, SA/TR, 20(c)]",
      "Ruger 101 [PRE 6, VD 11P, PA -3, SA, 8(m), lunette de visée intégrée, CR 0(1)]",
      "Barret Model 122 [PRE 7 (9), VD 14P, PA -6, SA, 14 (c)]",
      "M1 Garand [PRE 5, VD 12P, PA -1, SA, 8 (c)]",
      "Marlin 3041 BL [PRE 5, VD 10P, PA -3, SA, 6 (m)]",
      "Marlin 3468SS [PRE 4, VD 13P, PA -1, CC, 4 (m)]",
      "Marlin 79S [PRE 4, VD 6P, PA —, SA, 10 (c)]",
      "Marlin X71 [PRE 5, VD 12P, PA -4, CC, 5 (m)]",
      "Onotari Arms JP-K50 [PRE 7, VD 12P, PA -3, SA/TR, 25 (c)]",
      "Pioneer 60 [PRE 5, VD 9P, PA —, SA, 10 (c)]",
      "Springfield 2003 [PRE 9, VD 12P, PA -2, CC, 5 (m)]",
      "Springfield M1A [PRE 6, VD 12P, PA -1, SA, 20 (c)]",
      "Springfield Reproduction du Model 1855 [PRE 2, VD 10P, PA —, CC, 1 (ca)]",
      "Terracotta Arms AM-47 [PRE 7 (9), VD 15P, PA -4, SA, 18 (c)]",
      "Winchester Model 2024 [PRE 6, VD 12P, PA —, SA, 7 (m)]",
      "Winchester Model 2067 [PRE 5, VD 8P, PA -1, SA, 15 (m)]",
    ],
    // Armes spéciales : lance-grenades/missiles + projectiles chimiques (p.431-433).
    armesSpeciales: [
      "Ares Antioch-2 [lance-grenades, PRE 4(6), VD selon grenade, CC, 8(m), smartgun]",
      "ArmTech MGL-12 [lance-grenades, PRE 4, VD selon grenade, SA, 12(c)]",
      "Aztechnology Striker [lance-missiles, PRE 5, VD selon missile, CC, 1(canon)]",
      "Onotari Interceptor [lance-missiles, PRE 4(6), VD selon missile, CC, 2(canon), smartgun]",
      "Ares S-III Super Squirt [projecteur chimique, PRE 3, VD produit chimique, SA, 20(c)]",
      "Fusil à fléchettes Parashield [PRE 6, VD comme drogue/toxine, SA, 6(m), lunette de visée]",
      "Pistolet à fléchettes Parashield [PRE 5, VD comme drogue/toxine, SA, 5(c)]",
      "Canon d'Assaut Ares Vigorous [PRE 4, VD 16P, PA -4, SA, 6 (c)]",
      "Canon d'Assaut Ogre Hammer SWS [PRE 4, VD 16P, PA -6, CC, 12 (c)]",
      "Fusil Gauss Ares Thunderstruck [PRE 7 (8), VD 15P, PA -8, SA, 10 (c) + Énergie]",
      "Krime Bomb [PRE 6 (7), VD 16P, PA -6, CC, 4 (m)]",
      "Mitsubishi Yakusoku MRL [PRE 2 × 2, VD 20P, PA selon missile, SA/TR, selon missile]",
      "Onotari Arms Ballista MML [PRE CC, VD selon missile, PA selon missile, CC, 4 (m)]",
      "Ares Redline [PRE 9, VD 14P, PA -10, SA, 10 (c) ou source externe]",
      "Ares Lancer MP Laser [PRE 7, VD 7P, PA -10, SA, 2 × 10 (c) ou source externe]",
    ],
    // Armes à distance exotiques (Run & Gun, absentes du livre de base).
    armesExotiques: [
      "Bolas - Modèle Standard [PRE Phys, VD [FOR+3]E, PA +4, 6]",
      "Bolas - Monofilament [PRE Phys, VD [FOR+3]E/12P, PA +4/-8, 18P]",
      "Ares Shocknet (Bolas) [PRE Phys -2, VD 6E[e], PA —]",
      "Bracelet Pistolet [PRE 6[d], VD 7P, PA —, CC, 1(c)]",
      "Fusil Sonique Ares Screech [PRE 9, VD —, PA —, CC, —, 10[é]]",
      "Canne Pistolet Trafalgar [PRE 6, VD 7P, PA —, CC, 1(cb)]",
      "Canne Pistolet Contrefaite [PRE 5, VD 9P, PA —, CC, —]",
      "Lance-Filet - Modèle Standard [PRE 5, VD —, PA —, CC, 4(cb), 9, 750/]",
      "Lance-Filet - Modèle XL [PRE 5, VD —, PA —, CC, 2(cb), 9, 1000/]",
      "Shocknet [PRE flexible, VD 6E[e], PA -5, flexible, flexible, 10R, +]",
      "Pistolet FN-AAL Gyrojet [PRE 5, VD 10P, PA -2, SA, 10(c), 12P]",
      "Sarbacane [PRE 8, VD 1P, PA —, CC, 1(canon), 4]",
    ],
    meleeWeapons: [
      "Couteau [PRE 5, Allonge —, VD (FOR+1)P, PA -1]",
      "Couteau de combat [PRE 6, Allonge —, VD (FOR+2)P, PA -3]",
      "Épée [PRE 6, Allonge 1, VD (FOR+3)P, PA -2]",
      "Katana [PRE 7, Allonge 1, VD (FOR+3)P, PA -3]",
      "Hache de combat [PRE 4, Allonge 2, VD (FOR+5)P, PA -4]",
      "Matraque télescopique [PRE 5, Allonge 1, VD (FOR+2)P, PA —]",
      "Massue [PRE 4, Allonge 1, VD (FOR+3)P, PA —]",
      "Lame rétractable [cyberware, VD (FOR+3)P, PA -2]",
      "Griffes [cyberware, VD (FOR+2)P, PA -2]",
      "Bâton [PRE 6, VD (FOR+3)P]",
      "Nerf-de-bœuf [PRE 5, VD (FOR+2)E]",
      "Arme d'hast [PRE 5, Allonge 2, VD (FOR+3)P, PA -2]",
      "Couteau de survie [PRE 5, VD (FOR+2)P, PA -1, sans fil]",
      "Lames d'avant-bras [PRE 4, VD (FOR+2)P, PA -2, sans fil]",
      "Fouet monofilament [PRE 5(7 sans fil), Allonge 2, VD 12P, PA -8]",
      "Poing américain [VD (FOR+1)P]",
      "Arbalète légère [PRE 7, VD 5P, CC, 4(m)]",
      "Arbalète moyenne [PRE 6, VD 7P, PA -1, CC, 4(m)]",
      "Arbalète lourde [PRE 5, VD 10P, PA -3, CC, 4(m)]",
      "Arc [PRE 6, VD (indice+2)P, PA -(indice/4), CC]",
      "Couteaux de lancer / Shurikens [VD (FOR+1)P, PA -1]",
      "Masse d'osmium (Le Complete Trog, p.185) [VD (FOR+4)P, Allonge 2, PA -1, réservée trolls/orks forts]",
      "Claymore « Highland Forge » [PRE 5, ALLONGÉ 2, VD [FOR+5]P, PA -5]",
      "Cougar Fineblade - Lame Courte [PRE 7, VD [FOR+2]P, PA -1]",
      "Cougar Fineblade - Lame Longue [PRE 7, VD [FOR+3]P, PA -1]",
      "Épée Monofilament Ares « One » [PRE 5, ALLONGÉ 1, VD [FOR+3]P, PA -3]",
      "Lame à Mémoire Victorinox [PRE 5, ALLONGÉ 1, VD [FOR+2]P, PA -2]",
      "Dague [PRE 5, VD [FOR+1]P, PA -2]",
      "Rapière Horizon-Flynn [PRE 7, ALLONGÉ 1, VD [FOR+2]P, PA -3]",
      "Bâton Étourdissant Nemesis [PRE 6, ALLONGÉ 2, VD 3[Et(e)], PA —]",
      "Fouet [PRE 6, ALLONGÉ 2, VD [FOR+1]P, PA +3, 6]",
      "Garrot Standard [PRE 5, VD [FOR+4]E, PA -6, —]",
      "Garrot Monofilament [PRE 5, VD [FOR+0]P, PA -8, 18P]",
      "Tronçonneuse de Combat [PRE 5, ALLONGÉ 1, VD 8P, PA -4]",
      "Tronçonneuse Monofilament [PRE 5, ALLONGÉ 1, VD 12P, PA -8]",
      "Tronçonneuse de Combat Ash Arms [PRE 5, ALLONGÉ 1, VD 8P, PA -4]",
      "Tronçonneuse Monofilament Ash Arms [PRE 5, ALLONGÉ 1, VD 12P, PA -8]",
      "Bouteille (entière) [PRE 3, VD [FOR+1]E, PA —]",
      "Bouteille (brisée, après 1er coup) [PRE 3, VD [FOR]P, PA —]",
      "Chaîne (version 1) [PRE 4, ALLONGÉ 2, VD [FOR+1]P, PA —]",
      "Chaîne (version 2) [PRE 3, ALLONGÉ 1, VD [FOR+2]E, PA —]",
      "Crosse de Fusil [PRE 3, VD [FOR+3]P, PA —]",
      "Fourchette [PRE 4, VD [FOR-1]P, PA +1]",
      "Poêle à Frire [PRE 3, VD [FOR+1]P, PA —]",
      "Marteau [PRE 3, ALLONGÉ 1, VD [FOR-1]P, PA -1/2²]",
      "Masse [PRE 3, ALLONGÉ 2, VD [FOR+4]P, PA —, 1]",
      "Pistolets [PRE 4, VD [FOR+1]P, PA —]",
      "Queue de Billard [PRE 4, VD [FOR]P, PA —]",
      "Arbalète de Poing Ranger Sliver [PRE 7, VD 4P, PA —, CC]",
      "Fronde Ares Giantslayer [PRE 7, VD 2P, PA —, CC]",
      "Lance-Harpon Standard [PRE 5, VD 9P, PA -2, CC, 1(m)]",
      "Lance-Harpon Aquadyne Shark-XS [PRE 5, VD 9P, PA -2, CC, —]",
      "Boomerang - Modèle Standard [PRE Phys -1, VD [FOR+2]P, PA —, 4]",
      "Boomerang - Horizon BoomEye [PRE Phys -1, VD —, PA —, 4]",
      "Filet - Modèle Standard [PRE Phys -2, VD —, PA —, 6]",
      "Filet - Terracotta Shrednet [PRE Phys -2, VD 4P, PA —]",
      "Filet - Ares Shocknet [PRE Phys -2, VD 6E[e], PA —]",
      "Harpon/Javelot [PRE Phys +1, VD [FOR+2]P, PA -1, 4]",
      "Tomahawk Urban Tribe [PRE Phys +1, VD [FOR+2]P, PA -1, 4]",
    ],
    electroarmes: [
      "Électromatraque [VD 9E(e), PA -5, Allonge 1, 10 charges]",
      "Defiance EX Shocker [Taser, VD 9E(e), PA -5, CC, 4(m)]",
      "Électro-gants [VD 8E(e), PA -5]",
      "Bâton étourdissant Nemesis Arms Maul [PRE 6, Allonge 2, VD 9E(e), PA -5]",
      "Yamaha Pulsar [Taser, PRE 5, VD 7E(e), PA -5, SA, 4(m), sans fil]",
      "Cavalier Safeguard [PRE 5(6), VD 6E(e), PA -5, SA, 6(m), —]",
      "Tiffani-Defiance Protector [PRE 5(6), VD 7E(u), PA -5, SA, 3(m), 2]",
    ],
    // Foci magiques (SR5 p.318) — pools du slot `focus` du générateur (Éveillés
    // uniquement). Libellés de BASE ; l'indice est apposé à la génération
    // (« … (indice N) »), adossé au professionnalisme. Motorisés : les foci
    // caster via SkillEffects (+ Magic.actionPool), le focus d'arme via
    // WeaponEffects (réserve d'attaque en mêlée). Non listés dans _equipLabels
    // → hors sélecteur « ＋ Catalogue » (générateur seulement).
    fociCaster: [
      "Focus d'incantation",
      "Focus de contresort",
      "Fétiche de conjuration",
      "Focus de puissance",
    ],
    fociAdepte: ["Focus d'arme", "Focus de puissance"],
    armures: {
      legere: [
        "Veste pare-balles [9]",
        "Armure légère [12]",
        "Manteau renforcé [9]",
        "Vêtements pare-balles [6]",
        "Gilet pare-balles [9]",
        "Costume Armanté [8]",
        "Robe Armanté [8]",
        "Costume Berwick [9]",
        "Robe Berwick [8]",
        "Costume Crimson Sky [8]",
        "Costume Summit [8]",
        "Robe Summit [7]",
        "Ace of Cups [9]",
        "Ace of Swords [7]",
        "Ace of Wands [6]",
        "Ace of Coins [7]",
        "Ace of Spades [7]",
        "Ace of Clubs [7]",
        "Ace of Hearts [7]",
        "Ace of Diamonds [8]",
        "Synergist Business Line [9]",
        "Heritage [4/6/8/10/12]",
        "Nightshade/Moonsilver [7]",
        "Second Skin [6/+2]",
        "Gilet Globetrotter [9]",
        "Vêtements Globetrotter [7]",
        "Industrious [9]",
        "Rapid Transit [9]",
        "Armure moulante corporelle [8]",
        "Combinaison de moto de course [8]",
        "Combinaison de pompier [6]",
        "Armure corporelle en sac [8]",
        "Cotte de mailles [8]",
        "Armure rembourrée en cuir [7]",
      ],
      moyenne: [
        "Armure corporelle [12]",
        "Veste blindée [12]",
        "Combinaison de sécurité [13]",
        "Costume Actioneer [8]",
        "Combinaison Urban Explorer [9]",
        "Combinaison caméléon [9]",
        "Manteau Greatcoat [10/+3]",
        "Manteau Ulysses [10/+3]",
        "Manteau Argentum [12/+4]",
        "Steampunk [10]",
        "Manteau Long Synergist Business Line [10/+3]",
        "Sleeping Tiger [13]",
        "Executive Suite [12]",
        "Veste Globetrotter [12]",
        "Wild Hunt [12]",
        "Big Game Hunter [14]",
        "Armure anti-émeutes [14]",
      ],
      lourde: [
        "Armure corporelle intégrale [15]",
        "Armure corporelle intégrale + Casque [15+3]",
        "Armure lourde [16]",
        "Armure militaire renforcée légère [15]",
        "Armure militaire renforcée moyenne [18]",
        "Armure militaire renforcée lourde [20]",
        "Armure de sécurité légère [15]",
        "Armure de sécurité moyenne [18]",
        "Armure de sécurité lourde [20]",
        "Armure SWAT [15]",
      ],
      militaire: [
        "Armure corporelle intégrale [15] + Casque [+3] + Isolation chimique",
        "Armure militaire EVO [17] + Casque intégral",
      ],
      // Casques/boucliers p.440 : s'ajoutent à l'indice d'armure corporelle,
      // pas une catégorie séparée dans le sélecteur (aplatis avec le reste).
      accessoires: [
        "Casque [+2 à +3]",
        "Bouclier anti-émeutes [+6]",
        "Bouclier balistique [+6]",
        "Chemise blindée signature Rockblood (Le Complete Trog, p.187) [8]",
        "Casque armure militaire [+3]",
        "Casque armure de sécurité [+3]",
        "Casque moto de course [+2]",
        "Casque pompier [+2]",
        "Casque anti-émeutes [+2]",
        "Casque SWAT [+3]",
        "Kit SecureTech PPP pour bras [+1]",
        "Kit SecureTech PPP pour jambes [+1]",
        "Kit SecureTech PPP pour organes vitaux [+1]",
        "Ares FlaShield [+6]",
      ],
      /* ---- supplements ---- Run & Gun p.223-224 : les armures absentes du Livre de Règles, aux NOMS EXACTS de
         l'annexe pour que `armorReserveFor` retrouve leur capacité propre (ArmuresSR5).
         Généré par REFERENCE/accessoires-armures/genere_pools.py — régénérer. */
      supplements: [
        "Armure anti-émeutes — Casque [+2]",
        "Armure corporelle intégrale — Casque [+3]",
        "Armures de sécurité — Légère [15]",
        "Armures de sécurité — Moyenne [18]",
        "Armures de sécurité — Lourde [20]",
        "Armures de sécurité — Casque [+3]",
        "Armure macabre [13]",
        "Armure militaire renforcée — Casque [+3]",
        "Armure SWAT — Casque [+3]",
        "Combinaison de moto de course — Casque [+2]",
        "Combinaison de pompier — Casque [+2]",
        "Combinaison Urban Explorer — Casque [+2]",
        "Ares Armored Survivalist [8]",
        "Armure de plongée [7]",
        "Bulle de survie [4]",
        "Combinaison Ares Arctic Forces [15]",
        "Combinaison contre le froid blindée Ares [9]",
        "Combinaison de camouflage polaire Ares [6]",
        "Combinaison de plongeur arctique [1]",
        "Combinaison de survie polaire [6]",
        "Combinaison Evo HEL [8]",
        "Combinaison Mitsuhama EE [6]",
        "Combinaison spatiale [12]",
        "Combinaison spatiale de sécurité [15]",
        "Combinaison spatiale blindée Evo Armadillo [16]",
        "Tenue désert [3]",
        "Tenue Ghillie [4]",
      ],
    },
    grenades: [
      "Grenade à fragmentation [VD 16P, Souffle 3m]",
      "Grenade fumigène [Souffle 10m de rayon]",
      "Grenade fumigène thermique [Souffle 10m de rayon]",
      "Grenade à plasma [VD 14P]",
      "Grenade flash-bang [VD 8S, Aveuglement]",
      "Grenade gaz [chimique, Souffle 10m]",
      "Grenade hautement explosive [VD 16P, Souffle -2/m]",
    ],
    // Explosifs p.438 (indice = disponibilité/puissance selon quantité).
    explosifs: [
      "Explosifs civils [Indice 5]",
      "Mousse explosive [Indice 6-25]",
      "Plastic [Indice 6-25]",
      "Détonateur",
    ],
    cyberware: [
      "Réflexes câblés 1 [+1D6 initiative, +1 passe]",
      "Réflexes câblés 2 [+2D6 initiative, +2 passes]",
      "Accroissement de réaction (+1 REA)",
      "Tonification musculaire (+1 AGI)",
      "Yeux cybernétiques [Indice 2, smartlink, vision nocturne]",
      "Yeux cybernétiques [Indice 3, compensation antiflash, vision thermique]",
      "Oreilles cybernétiques [Indice 2, filtre de son]",
      "Bras cybernétique [FOR +2 à bras]",
      "Armure dermique (+1 armure)",
      "Datajack [connexion directe commlink]",
      // Céphaloware (p.454-456)
      "Amplificateur gustatif [Indice 1-6, bonus Perception (goût)]",
      "Amplificateur olfactif [Indice 1-6, bonus Perception (odorat)]",
      "Bombe corticale (nano) [détruit un cyberware ciblé]",
      "Bombe corticale (micro) [tue le porteur]",
      "Câblage de contrôle de véhicules [Indice 1-3, bonus Pilotage à distance]",
      "Compartiment dentaire [stockage minuscule dissimulé]",
      "Cyberdeck implanté [hacking mobile]",
      "Datalock [Indice 1-12, coffre-fort numérique implanté]",
      "Modulateur vocal [Indice 1-6, imitation de voix, bonus Imposture]",
      "Senseur à ultrasons [Indice 1-6, sonar actif/passif]",
      "Skilljack [Indice 1-6, compétences logicielles implantées]",
      // Implants oculaires (p.456-458)
      "Amplification visuelle [Indice 1-3, portée/clarté]",
      "Compensation antiflash [protection contre éclairs]",
      "Drone oculaire [spyball implanté, contrôlable à distance]",
      "Vision thermographique [cyberyeux]",
      "Vision nocturne [cyberyeux]",
      // Auriculoware (p.458-459)
      "Oreilles cybernétiques [Indice 1-4, remplacement auditif]",
      "Amplification auditive [Indice 1-3, portée accrue]",
      "Amortisseur sonore [protection bruit excessif]",
      "Filtre sonore sélectif [Indice 1-6, bonus Perception (ouïe)]",
      // Somatoware (p.459-460)
      "Blindage dermique [armure supplémentaire]",
      "Câblage de compétences [Indice 1-6, compétence implantée]",
      "Réservoir d'air interne [Indice 1-3, apnée prolongée]",
      "Substitut musculaire [Indice 1-4, bonus FOR]",
      "Synthétique dermique [peau de remplacement, armure bonus]",
      // Cybermembres (p.460-462)
      "Main/pied cybernétique [remplacement, apparent ou synthétique]",
      "Avant-bras cybernétique [remplacement, apparent ou synthétique]",
      "Bras entier cybernétique [remplacement, apparent ou synthétique]",
      "Jambe entière cybernétique [remplacement, apparent ou synthétique]",
      "Cybermembre : Agilité [Indice 1-3, bonus AGI au membre]",
      "Cybermembre : Force [Indice 1-3, bonus FOR au membre]",
      "Cybermembre : Armure [Indice 1-3, armure = indice×5]",
      "Monture gyroscopique [bonus tir équivalent gyrostabilisateur 3]",
      "Vérin hydraulique [Indice 1-6, saut/sprint, réduit dégâts de chute]",
      // Armes cyber-implantées (p.462)
      "Griffes rétractables [VD (FOR+2)P, PA -2]",
      "Électro-main [VD 9E(e), PA -5]",
      "Pistolet de poche implanté [PRE 4(6), VD 6P, SA, 2(m)/6(c)]",
      "Pistolet lourd implanté [PRE 4(6), VD 7P, PA -1, SA, 8(m)/12(c)]",
      "Antenne [Essence 0.1, récepteur longues distances]",
      "Augmentation du spectre auditif [Essence 0.1, détection infrason/ultrasonic]",
      "Lampe oculaire [Essence 0.1, vision à portée 2m + lumière nocturne]",
      "Lentilles microscopiques [Essence 0.2, vision à 50x]",
      "Monture oculaire supplémentaire [Essence 0.2, +2 aux tests de surprise]",
      "Protections oculaires [Essence 0.1, armure +3 pour yeux]",
      "Yeux d'araignée [Essence 0.2, détection à 10m minimum]",
      "Système d'orientation [Essence 0.2, bonus +2 à Orientation]",
      "USP mathématique [Essence 0.1, bonus +4 à compétences scientifiques]",
      "Visualiseur [Essence 0.1, créer image mentale en 5 secondes]",
      "Senseur radar [Indice 1-4, détection obstacles/mouvements]",
      "Synthlink [Essence 0.1, interface instruments musicaux intelligents]",
      "Autoinjectoreur [Essence 0.05, administration de médicaments/drogues]",
      "Articulations intelligentes [Essence 0.5, Limite physique +2]",
      "Biomoniteur [Essence 0.1, suivi données de santé constant]",
      "Ancres de pied [Essence 0.25, bonus +1 à équilibre/escalade]",
      "Griffe d'escalade rétractiles [Essence 0.2, escalade facilitée]",
      "Interface tactile [Essence 0.1, sens tactile +2 pour tests Perception]",
      "Main flexible [Essence 0.15, compression/déformation mains]",
      "Neuro-stimulateur gastrique [Essence 0.2, immunité nausée/poison]",
      "Palmes cybernétiques [Essence 0.1, vitesse nage +150%]",
      "Pointeur laser [Essence 0.2, Précision d'arme +1]",
      "Queue balancier [Essence 0.25, Équilibre bonus +1]",
      "Routeur interne [Essence 0.7, système sans fil intégré]",
      "Système magnétique [Essence 0.25, Force de 6 pour soulever métal]",
      "Système move-by-wire [Indice 1-3, réflexes +1 à +3 selon indice]",
      "Membres modulaires connecteurs [Essence 0.35-1.3, configuration flexible]",
      "Corps liminaire [Essence 3.0, restructuration abdominale complète]",
      "Crâne cybernétique partiel [Essence 0.4, remplacement os du crâne]",
      "Doigts cybernétiques [Essence 0.05, configuration spécialisée]",
      "Doigts serpentiformes [Essence variable, articulations rotatives]",
      "Glisseurs [Essence variable, vitesse nage x2-3]",
      "Hydrojet [Essence variable, vitesse nage augmentée]",
      "Jambe de digitigrade [Essence variable, forme animale]",
      "Kit utilitaire intégré [Essence 0.45, outils spécialisés embarqués]",
      "Main grappin [Essence 0.45, lancer projectile ou grappin]",
      "Médikit intégré [Essence 0.45, kit médical embarqué]",
      "Branchies cybernétiques OXSYS [Essence 0.25, respiration aquatique]",
      "Compétence câblée [Indice variable, compétence active liée Matrix]",
      "Cran de sûreté cybernétique [—, freinage arme intégrée]",
      "Extension de stockage des excréments [Indice variable, stockage journée]",
      "Chipjack [Essence Indice 0.05, Capacité Indice x2, accès logiciels]",
      "Connaissance câblée [Essence Indice 0.05, Capacité Indice x4, savoir embarqué]",
      "Coprocesseur attentionnel [Essence 0.3, Limite mentale +1 à Perception]",
      "Enregistreur onrique [Essence 0.1, enregistrement rêves]",
      "Faux visage [Essence 0.5, apparence humanoïde modifiable]",
      "Camouflage vocal [Essence 0.1, voix modifiable +8P]",
      "Réduction de métaype [Essence 0.2, apparence humaine sans payer Karma]",
      "Tatouages LED [Essence petit/moyen/grand, affichage LEDs sous peau]",
      "Modification d'enveloppe [Essence variable, cybernétique personnalisée]",
      "Organes génitaux cybernétiques [Essence 0.25, configuration modulaire]",
    ],
    bioware: [
      "Augmentation de densité osseuse [Indice 1-4, bonus résistance dégâts]",
      "Défenses immunitaires optimisées [Indice 1-6, résistance maladies]",
      "Extracteur de toxines [Indice 1-6, réduit dégâts toxines]",
      "Filtre trachéal [Indice 1-6, protège gaz/pathogènes]",
      "Orthoderme [Indice 1-4, armure bonus]",
      "Phéromones optimisées [Indice 1-3, bonus Charisme social]",
      "Pompe à adrénaline [Indice 1-3, boost temporaire FOR/AGI/REA/VOL]",
      "Renforcement musculaire [Indice 1-4, bonus FOR]",
      "Symbiotes [Indice 1-4, bonus tests de guérison]",
      "Synthécarde [Indice 1-3, bonus Athlétisme cardio]",
      "Yeux de chat [vision nocturne naturelle]",
      "Amélioration mnémonique [Indice 1-3, bonus Connaissances]",
      "Booster cérébral [Indice 1-3, bonus LOG/INT]",
      "Booster synaptique [Indice 1, +1 REA, bonus initiative]",
      "Compensateur de dommages [Indice 1-12, récupération accélérée]",
      "Augmentation de densité musculaire [Indice 1-4, bonus dégâts à mains nues]",
      "Résistance aux drogues [réduit effets drogues/poisons]",
      "Modification d'enveloppe [—, chirurgie mineure/modérée/importante]",
      "Modification ethnique/changement de sexe [Essence —, restructuration faciale]",
      "Augmentation mammaire [Essence —, modification taille implants]",
      "Oreilles pointues [Essence —, modification esthétique]",
      "Peau de caméléon [Essence —, camouflage thermique/colorimétrique]",
      "Peau soyeuse [Essence —, aspect esthétique]",
      "Pigmentation dermique [Essence —, tatouages biologiques]",
      "Nouveaux cheveux [Essence —, croissance naturelle]",
      "Rucoloation des yeux [Essence —, coloration oculaire]",
      "Réduction du poids [Essence —, allègement corporel]",
      "Régimeware [Essence 0.1, métabolisme accéléré]",
      "Réduction de troll [Essence 0.2-0.5, réduction physique troll]",
      "Peau à chloroplastes [Essence 0.2, bonus +2 aux tests Survie]",
      "Peau sensible [Essence —, augmentation sensibilité tactile]",
      "Croissance capillaire [Essence —, croissance rapide cheveux]",
      "Métabolisme propre [Essence 0.1, système digestif optimisé]",
      "Amélioration de l'ouïe [Essence 0.1, +1 test Perception auditive]",
      "Articulations élastiques [Essence 0.2, Limite physique +1 en glisr espaces]",
      "Augmentation de spectre vocal [Essence 0.1-0.2, sons supplémentaires]",
      "Expansion du spectre auditif [Essence 0.1, détection 5-20kHz/200kHz]",
      "Bouclier rénal [Essence Indice, résistance drogues/poisons]",
      "Glande à soies d'araignée [Essence 0.3, soies projectiles]",
      "Glande chimique [Essence 0.1, production substances chimiques]",
      "Membrane nictitante [Essence 0.05, protection oculaire anti-flash]",
      "Phéromones de créatures optimisées [Essence Indice 1-3, influence animale]",
      "Réalignement spinal [Essence 0.1, traitement colonne vertébrale]",
      "Remplacement d'un membre [Essence 0.1-0.4, bras/jambe/main]",
      "Replacement d'articulations [Essence 0.05, restructuration osseuse]",
      "Sensibilité tactile [Essence 0.1, +2 tests Perception tactile]",
      "Système immunitaire amplifié [Essence Indice, résistance maladies]",
      "Volume respiratoire étendu [Essence Indice 1-4, résistance fatigue]",
      "Yeux de trolls [Essence 0.2, vision thermique]",
      "Croissance capillaire [Essence —, surface equivalent tête humaine]",
      "Accroissement de la neuro-rétention [Essence 0.1, mémoire photographique gratuite]",
      "Accroissement de traitement sensoriel [Essence 0.2, traitement données sensorielles]",
      "Cervelet amplifié [Essence —, amplification coordination]",
      "Réaction [hormone transgenique de stress]",
      "Qualia [hormone reptilienne - stimule cortex sensoriel]",
      "Pushed [protéine HyperDensité - augmente cellules]",
      "Pneumacité squelettique [résistance osseuse]",
      "Synch [protéine nootropique - perception/intuition]",
      "Vasocon [régule flux sanguin]",
      "Vision tétrachromatique [vision métamaine type cône]",
      "Adaptation à la chaleur [résiste dommages froid]",
      "Adaptation à la microgravité [résiste dégâts chutes/microgravité]",
      "Adaptation au froid [résiste dommages froid extrême]",
      "Cryotolélrance [ensemble modifications génétiques - résistance froid]",
      "Tolérance à la pollution [réduit dommages toxines chimiques]",
      "Tolérance aux radiations [réduit dommages radiations]",
      "Tolérance à l'hypoxie [retient souffle prolongé]",
      "Tolérance aux allergènes [réduit allergies]",
      "Immunisation [immunité complète une maladie/toxine]",
      "Altération transgenique [modifie phénotype]",
      "Optimisation d'accroissement de réaction [+1 Initiative]",
      "Optimisation de fixateur de réflexes [pas modifiateur supplémentaire]",
      "Optimisation de la pompe à adrénaline [retarde cortisol]",
      "Optimisation des réflexes câblés [réduit vitesse déclenchement]",
      "Optimisation du câblage de contrôle de véhicules [+1 Pilotage]",
      "Symbiose améliorée [améliore fonctionnement pancréas]",
      "Infusions génétiques [traitement génétique]",
      "Restauration génétique [guérison essence de l'expérience de vie]",
      "Extension de l'espérance de vie [augmente longévité]",
      "Guérison augmentée [plus rapide de 25%]",
      "Réparation cellulaire [traitement régénérant]",
      "Revitalisation [vitesse réaction essence]",
      "Vigeur physique [détection origine magnétique]",
    ],
    // Nanotechnologie (Chrome Flesh, absente du livre de base).
    nanotechnologie: [
      "Amplificateur d'interface de rigging [+modifiateur pour Pilotage de véhicules/drones]",
      "Antirad [réduit dommages radiations]",
      "Chasseur de nanites [détruit nanites actives]",
      "Nanodonnées [transporte données sensibles]",
      "Nanomarqueurs [marque/identifie nanites]",
      "Nanotatouages [afficheur d'images cutané programmable]",
      "Soigneur d'implant [répare implants endommagés]",
      "Amplificateur neuraux - Stimulateur d'apprentissage [améliore compréhension]",
      "Amplificateur neuraux - Limbique [modifiateur réflexes câblés]",
      "Amplificateur neuraux - Néocortical [améliore pensée abstraite]",
      "Amplificateur neuraux - Rappel [améliore mémoire]",
      "Antitoxine [réduit puissance toxines]",
      "Carcérande-plus [transporte drogue en sphères moléculaires]",
      "Cellules-O [réduit indices pathogènes viraux/bactériens]",
      "Nanosymbiótes [colonnes nanites spécialisées]",
      "Nantidotes [immunité toxines]",
      "Oxyrush [stabilise oxygène sanguin]",
      "Nanocybernétique [hybride nanoware/cyberware]",
      "Imitateur vocal [modifie voix du sujet]",
      "Nanoruche [implant de coordination/control]",
      "Peau intelligente [polymères intelligents pour camouflage]",
      "Système flash-back [sauvegarde souvenirs/stimulation mémoire]",
      "Alternapeau [couche réactive de nanites]",
      "Graveurs [inscrit permanemment sur os]",
      "Médikit Savior [soins nanométriques]",
      "Monofilaments [câbles super fins]",
      "Nanoscanner [détecte nanoware implanté]",
      "Nanospion [surveillance discrète]",
      "Nanocréme de maquillage [déguisement cosmétique]",
      "Corrosifs intelligents [nanites en solution chimique]",
      "Enduit universel [nanites en suspension]",
    ],
    equipSpecial: [
      "Lunettes de soleil [interface visuelle, smartlink]",
      "Lunettes smartlink [Indice 2]",
      "Visière tactique [vision nocturne, smartlink]",
      "Lance-grappin",
      "Kit de premiers soins",
      "Menottes magnétiques",
      "Scanner de signatures magiques",
      "Détecteur de matrice [Indice 3]",
      // Gear général p.440-448 (hors commlinks/cyberdecks, déjà catalogués).
      "Binoculaires [zoom, accepte améliorations vision]",
      "Jumelles électroniques [zoom + améliorations vision]",
      "Lentilles de contact [sans fil, capacité réduite]",
      "Holo-projecteur [Indice 3, hologramme 5m]",
      "Lecteur biométrique [empreintes, rétinien, vocal, ADN]",
      "Liaison satellite [Indice 4, hors zones sans fil]",
      "Microphone subvocal [communication discrète, -4 détection]",
      "Simrig [enregistrement simsens]",
      "Marqueurs RFID standards [Indice 1, géomarquage]",
      "Marqueurs RFID de sécurité [Indice 3, blindés]",
      "Marqueurs RFID furtifs [Indice 3, mode silencieux]",
      "Démarqueur [destruction RFID]",
      "Brouilleur crânien [Indice 1-6, neutralise implants]",
      "Brouilleur de zone [Indice 1-6, sphérique]",
      "Brouilleur directionnel [Indice 1-6, cône 30°]",
      "Générateur de bruit blanc [Indice 1-6, masque les sons]",
      "Scanner de fréquence [détection 20m, mesure signal RF]",
      "Vêtements électrochromes [changement de couleur, indice variable]",
      "Caméra [photo/vidéo/tridéo + son]",
      "Caméra micro [Capacité 1, dissimulée]",
      "Jumelles optiques [zoom, sans amélioration électronique]",
      "Monocle [affichage unique, bandeau/chaîne]",
      "Électrodes [interface neurale directe, bandeau/filet/chapeau]",
      "Gants RA [interaction tactile augmentée, retour sensoriel]",
      "Imprimante [couleur, portable]",
      "Puces de données [stockage, transfert physique, Indice 1]",
      "Dérivateur de données [piratage de câble de communication]",
      "Atelier [van, réparations/constructions spécialisées]",
      "Installation [bâtiment, constructions avancées]",
      "Vêtements à retour haptique [feedback tactile RA]",
      "Grille d'antenne (Le Complete Trog, p.184) [Essence 0,1, double portée réseau sans fil]",
      "Chaise Meta pliante (Le Complete Trog, p.184) [ajustable morphologie troll/ork]",
      "Compartiment de corne (Le Complete Trog, p.184) [rangement discret dissimulé]",
      "Cordes renforcées (Le Complete Trog, p.185) [charge 600kg, standard/furtif/microcâble]",
      "Injecteur chimique portable [3 tailles de doses : 3 doses/500 nuyens, 5 doses/750 nuyens, 20 doses/2500 nuyens]",
      "Pharmacie quotidienne [contraceptifs, analgésiques, antihistaminiques]",
      "Préparation de drogues [accessoires de rue]",
      "Ensemble de drogues customisées [à faible, modéré ou haut coût]",
    ],
  },

  /* ---- Catalogue d'équipement (API neutre lue par EditModal) ----
     `_equipLabels` fixe l'ordre et les libellés lisibles des catégories du
     sélecteur « ＋ Catalogue » ; ItemResolver aplatit `equipPools` (dont les
     sous-listes commlinks/armures). Tout item du catalogue est une chaîne
     poussée telle quelle dans `pnj.equip` (les armes SR5 y vivent déjà). */
  _equipLabels: {
    commlinks: "Commlinks",
    cyberdecks: "Cyberdecks",
    pistoletsPoche: "Pistolets de poche",
    pistoletsLegers: "Pistolets légers",
    pistoletsLourds: "Pistolets lourds",
    mitraillettes: "Mitraillettes",
    fusilsAssaut: "Fusils d'assaut",
    shotguns: "Fusils à pompe",
    mitrailleuses: "Mitrailleuses",
    snipers: "Fusils de précision",
    armesSpeciales: "Armes spéciales",
    armesExotiques: "Armes exotiques",
    meleeWeapons: "Corps à corps",
    electroarmes: "Électro-armes",
    armures: "Armures",
    grenades: "Grenades",
    explosifs: "Explosifs",
    cyberware: "Cyberware",
    bioware: "Bioware",
    nanotechnologie: "Nanotechnologie",
    equipSpecial: "Équipement spécial",
  },
  equipCatalog() {
    return ItemResolver.flattenEquipPools(this.equipPools, this._equipLabels);
  },
  addCatalogItem(pnj, id) {
    ItemResolver.addEquipString(pnj, this.equipPools, id, this.AUGS_KEYS);
  },
  // #63 : clés du catalogue reconnues comme augmentation (routage affichage
  // « Augmentations », cf. ItemResolver.augItems) — donnée d'édition, pas
  // une branche.
  AUGS_KEYS: ["cyberware", "bioware", "nanotechnologie"],
  /** #66 : groupes métatype/métavariante pour le sélecteur d'édition PNJ
      (EditModal, `SingleSelect.create({groups})`), même source que le
      générateur (`Metavariants.pickerGroups`). */
  metaOptions() {
    return { groups: Metavariants.use("sr5").pickerGroups() };
  },
  /* Sorts/pouvoirs d'adepte : catalogues partagés (taxonomie commune aux
     4 éditions), source unique dans Content — cf. Content.spellCatalogFor. */
  spellCatalog() {
    return Content.spellCatalogFor(this.id);
  },
  addSpellItem(pnj, id) {
    Content.addSpellItem(pnj, this.id, id);
  },
  /* Formes complexes (T2) : même patron délégué que les sorts ci-dessus. */
  complexFormCatalog() {
    return Content.complexFormCatalogFor(this.id);
  },
  addComplexFormItem(pnj, id, attr) {
    Content.addComplexFormItem(pnj, this.id, id, attr);
  },
  powerCatalog() {
    return Content.powerCatalogFor(this.id);
  },
  addPowerItem(pnj, id) {
    Content.addPowerItem(pnj, this.id, id);
  },
  /* Métamagies/échos (P3/P4) : même patron délégué, catalogue partagé
     via Content.metamagics/echoes. */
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

  /* ----
     RÈGLE DE SÉLECTION D'ÉQUIPEMENT
     Par profession et professionnalisme, on sélectionne un profil
     qui tire dans les pools ci-dessus.
  ---- */
  /* ----
     COHÉRENCE ÉVEILLÉ / ESSENCE
     En SR, le cyberware coûte de l'Essence, qui plafonne la Magie.
     Un Éveillé (mage, chaman, adepte, prof magique) n'a donc pas
     d'augmentations cybernétiques. Ce détecteur centralise la règle.
  ---- */
  _isAwakened(archetype, special) {
    const magSpecials = [
      "Adepte",
      "Mage hermétique",
      "Chaman",
      "Mage Aztechnology",
    ];
    if (magSpecials.includes(special)) return true;
    const magProf = ["Mage", "Chaman", "Adepte", "Initié", "Conjuration"];
    return magProf.some((k) => (archetype || "").includes(k));
  },

  /** Palier de matériel selon le professionnalisme — mêmes seuils que le
      tirage de commlink ci-dessous, réutilisé pour les cyberdecks. */
  _deckTier(proRating) {
    return proRating <= 1
      ? "bas"
      : proRating <= 3
        ? "moyen"
        : proRating <= 5
          ? "haut"
          : "elite";
  },

  /** true si `name` désigne une arme de mêlée du catalogue SR5 (utilisé par
      WeaponEffects pour gater le Focus d'arme). Détection par le pool
      `meleeWeapons` (base name) + repli sur la stat-line « Allonge » — jamais
      de liste d'armes en dur dans le moteur neutre. */
  isMeleeWeapon(name) {
    const base = String(name || "")
      .split(" [")[0]
      .trim()
      .toLowerCase();
    if (!base) return false;
    return (
      this.equipPools.meleeWeapons.some(
        (w) => String(w).split(" [")[0].trim().toLowerCase() === base,
      ) || /\ballonge\b/i.test(String(name))
    );
  },

  /* ----
     PROFIL DE LOADOUT (V2) — données d'affinage consommées par LoadoutEngine.
     Rareté (`tier`) : gate par proRating (chevauchement doux). Affinité
     (`tags`) : dérivée des rôles/milieux Coherence déjà portés par le PNJ.
     SIDECAR : les chaînes d'`equipPools` restent inchangées. Les pools
     SOUS-BUCKETÉS (commlinks/armures) sont exclus : déjà tierés par leurs
     sous-buckets dans buildLoadout.
  ---- */
  loadoutProfile: {
    proRatingBuckets: [
      [1, "grouille"],
      [2, "amateur"],
      [4, "pro"],
      [5, "vet"],
      [Infinity, "elite"],
    ],
    tierWeights: {
      grouille: { courant: 85, pro: 15, militaire: 0, blackops: 0 },
      amateur: { courant: 55, pro: 40, militaire: 5, blackops: 0 },
      pro: { courant: 25, pro: 55, militaire: 18, blackops: 2 },
      vet: { courant: 10, pro: 40, militaire: 42, blackops: 8 },
      elite: { courant: 5, pro: 25, militaire: 50, blackops: 20 },
    },
    tierByCat: {
      pistoletsPoche: "courant",
      pistoletsLegers: "courant",
      pistoletsLourds: "courant",
      mitraillettes: "pro",
      fusilsAssaut: "pro",
      shotguns: "pro",
      snipers: "militaire",
      mitrailleuses: "militaire",
      armesSpeciales: "militaire",
      armesExotiques: "militaire",
      meleeWeapons: "courant",
      electroarmes: "courant",
      grenades: "militaire",
      explosifs: "militaire",
      cyberware: "pro",
      bioware: "pro",
      nanotechnologie: "militaire",
      equipSpecial: "courant",
      fociCaster: "pro",
      fociAdepte: "pro",
    },
    // V4 — vérifié au livre (Shadowrun 5 - Livre de Règles + Run & Gun) :
    // valeurs de Dispo réelles cross-checkées ligne à ligne dans les tables
    // du chapitre équipement, pas des suppositions. Bandes D1 : courant≤6,
    // pro 7-11, militaire 12-17, blackops 18+.
    tierByItem: {
      "Fusil Gauss": "blackops", // Ares Thunderstruck, Run & Gun p.62 : Dispo 24 — CONFIRMÉ
      "Ares Lancer MP Laser": "blackops", // Run & Gun p.64 : Dispo 18 — CONFIRMÉ (à la limite)
      "Ares Redline": "militaire", // Run & Gun p.64 : Dispo 14 — CORRIGÉ (était blackops, deviné avant vérif)
      Monofilament: "militaire",
      Katana: "pro", // Livre de Règles p.421 : Dispo 9R — CONFIRMÉ
      "AK-97": "courant", // Livre de Règles p.427 : Dispo 4R — le fusil d'assaut de base est bien plus
      // répandu que la catégorie fusilsAssaut (pro) ne le laisse supposer par défaut.
      Fétiche: "courant",
      "Focus de puissance": "militaire",
    },
    tagsByCat: {
      meleeWeapons: ["melee", "adepte", "gang"],
      electroarmes: ["nonlethal", "police", "securite_corpo"],
      snipers: ["sniper", "militaire"],
      mitrailleuses: ["heavy", "militaire"],
      armesSpeciales: ["heavy", "militaire"],
      fusilsAssaut: ["combattant"],
      pistoletsPoche: ["holdout", "stealth"],
      pistoletsLegers: ["holdout"],
      fociCaster: ["magical", "mage", "chamane"],
      fociAdepte: ["magical", "adepte"],
      nanotechnologie: ["militaire"],
    },
    affinity: {
      combattant: {
        tags: { combattant: 3 },
        cats: { fusilsAssaut: 2, pistoletsLourds: 2 },
      },
      adepte: { tags: { melee: 4, magical: 3 }, cats: { meleeWeapons: 3 } },
      mage: { tags: { magical: 4, mage: 3 } },
      chamane: { tags: { magical: 4, chamane: 3 } },
      infiltrateur: { tags: { stealth: 4, holdout: 3 } },
      social: { tags: { holdout: 2 } },
      militaire: { tags: { heavy: 4, sniper: 3, militaire: 3 } },
      police: { tags: { nonlethal: 4, police: 3 }, cats: { electroarmes: 4 } },
      securite_corpo: { tags: { nonlethal: 2 }, cats: { electroarmes: 2 } },
      gang: { tags: { melee: 3, holdout: 2, gang: 2 } },
      crime: { tags: { holdout: 2, melee: 2 } },
      ombres: { tags: { stealth: 2, holdout: 2 } },
    },
  },

  buildLoadout(archetype, proRating, special, role, milieu) {
    const p = proRating;
    const pools = this.equipPools;
    const awakened = this._isAwakened(archetype, special);
    const profile = this.loadoutProfile;
    const ctx = { proRating: p, role, milieu, archetype, special, awakened };
    // Tire un item pondéré (rareté × affinité) dans une ou plusieurs catégories
    // PLATES d'equipPools. Remplace `Utils.rand(pool)`.
    const pick = (cats) =>
      LoadoutEngine.weightedPick(
        LoadoutEngine.gatherCandidates(pools, cats),
        ctx,
        profile,
      );

    // Commlink / armure : pools SOUS-BUCKETÉS, déjà tierés par prof — inchangés.
    const commlink =
      p <= 1
        ? Utils.rand(pools.commlinks.bas)
        : p <= 3
          ? Utils.rand(pools.commlinks.moyen)
          : p <= 5
            ? Utils.rand(pools.commlinks.haut)
            : Utils.rand(pools.commlinks.elite);
    const armure =
      p <= 1
        ? Utils.rand(pools.armures.legere)
        : p <= 3
          ? Utils.rand(pools.armures.moyenne)
          : p <= 5
            ? Utils.rand(pools.armures.lourde)
            : Utils.rand(pools.armures.militaire);

    // Arme principale : tout l'éventail à distance. La matrice de rareté
    // (proRating→tier) + l'affinité (militaire→heavy/sniper) remplacent les
    // anciens seuils de prof ET la liste `isHeavy` en dur.
    const primaryWeapon = pick([
      "pistoletsPoche",
      "pistoletsLegers",
      "pistoletsLourds",
      "mitraillettes",
      "fusilsAssaut",
      "shotguns",
      "snipers",
      "mitrailleuses",
      "armesSpeciales",
    ]);

    const result = [commlink, primaryWeapon];
    result.push("Mains nues [Allonge —, VD (FOR)E, PA —]");

    // Arme secondaire (aléa d'arsenal) — pistolets/mêlée, via le moteur.
    const secondaryWeapon = pick([
      "pistoletsLegers",
      "pistoletsLourds",
      "meleeWeapons",
    ]);
    if (
      Utils.randBool(0.6) &&
      secondaryWeapon &&
      secondaryWeapon !== primaryWeapon
    ) {
      result.push(secondaryWeapon);
    }

    // Arme de mêlée : l'affinité de rôle/milieu (adepte, gang, crime organisé)
    // remplace l'ancienne liste `melee` en dur.
    const meleeAffinity =
      role === "adepte" || milieu === "gang" || milieu === "crime";
    if (meleeAffinity || Utils.randBool(0.4))
      result.push(pick(["meleeWeapons"]));

    // Électromatraque : l'affinité police/sécu remplace la liste `police`.
    const policeLike = milieu === "police" || milieu === "securite_corpo";
    if (policeLike) result.push(pick(["electroarmes"]));

    // Armure
    result.push(armure);

    // Grenades : prof 4+
    if (p >= 4 && Utils.randBool(0.5)) result.push(pick(["grenades"]));

    // Cyberware : prof 3+ — JAMAIS pour un Éveillé (coût en Essence). Second
    // tirage (prof 5+) distinct du premier (anti-doublon de bonus, cf.
    // BonusEngine.CYBER_BONUS reconnu par préfixe).
    if (!awakened && p >= 3) {
      const firstCyber = pick(["cyberware"]);
      if (firstCyber) result.push(firstCyber);
      if (p >= 5) {
        const secondCyber = pick(["cyberware"]);
        if (secondCyber && secondCyber !== firstCyber) result.push(secondCyber);
      }
    }

    // Focus / fétiche : matériel magique des Éveillés (comble le trou §9.7 —
    // aucun n'était généré). Caster → foci d'incantation/invocation/puissance ;
    // adepte → focus d'arme/de puissance. L'indice est adossé au prof (grouille
    // → fétiche d'indice 1, éveillé chevronné → focus de puissance d'indice 4).
    // Motorisé : SkillEffects (caster) / WeaponEffects (focus d'arme).
    if (awakened) {
      const isAdept = special === "Adepte" || role === "adepte";
      const focus = pick([isAdept ? "fociAdepte" : "fociCaster"]);
      if (focus)
        result.push(
          `${focus} (indice ${Utils.clamp(1 + Math.floor(p / 2), 1, 4)})`,
        );
    }

    // Équip spécial : flics/sécu ou pros
    if (policeLike || p >= 3) result.push(pick(["equipSpecial"]));

    // Drones et véhicules : riggers (stats du catalogue js/vehicles.js) — hors
    // equipPools, inchangés. Le rôle Coherence remplace le test de libellé.
    const rigger =
      role === "rigger" || archetype.includes("Rigger") || special === "Rigger";
    if (rigger) {
      result.push(
        Utils.rand([
          "Drone Lockheed Optic-X2 (surveillance)",
          "Drone Aztechnology Crawler",
        ]),
      );
      result.push(
        Utils.rand([
          "Drone GM-Nissan Doberman [avec fusil d'assaut]",
          "Drone MCT-Nissan Roto-drone [avec fusil d'assaut]",
        ]),
      );
      if (p >= 4)
        result.push(
          Utils.rand([
            "Drone Steel Lynx [avec mitrailleuse]",
            "Drone Cyberspace Designs Dalmatian",
          ]),
        );
      result.push(
        Utils.rand(["Fourgon GMC Bulldog", "Ares Roadmaster", "Toyota Gopher"]),
      );
    }

    return result.filter(Boolean);
  },

  /* ---- Génération principale ---- */
  generate(opts) {
    Metavariants.use("sr5");
    let meta =
      opts.meta === "Aléatoire" ? Metavariants.randomMeta() : opts.meta;

    // Résolution métavariante : une métavariante/conscience/zoocanthrope
    // remplace les ranges de sa souche et porte ses traits raciaux.
    const mv = Metavariants.resolve(meta);
    // Résolution Infecté (Livre de Règles p.406-408) — remplace la
    // résolution métavariante habituelle.
    const infected = !mv ? Infected.use("sr5").resolve(meta) : null;
    const baseMetatype = mv
      ? mv.baseMetatype
      : infected
        ? infected.baseMetatype
        : meta;
    // Bassin de noms : si non imposé, hériter de la métavariante
    let originPoolOverride = null;
    if (
      mv &&
      mv.originPools &&
      (!opts.originPool || opts.originPool === "Aléatoire")
    ) {
      originPoolOverride = Utils.rand(mv.originPools);
    }
    // Origine effective (nom + biais tradition/esprit mentor)
    const effectiveOrigin =
      opts.originPool && opts.originPool !== "Aléatoire"
        ? opts.originPool
        : originPoolOverride;

    const gender =
      opts.gender === "Aléatoire" ? Utils.randGender() : opts.gender;
    const proRating =
      opts.proRating === "Aléatoire"
        ? Utils.randInt(0, 6)
        : parseInt(opts.proRating, 10);
    const archetype =
      opts.archetype === "Aléatoire"
        ? Utils.rand(this.formOptions.archetype.slice(1))
        : opts.archetype;

    // Cohérence : rôle/milieu résolus depuis l'archétype (ProfCategories +
    // mots-clés), pour piocher des attributs/compétences variés mais
    // cohérents (cf. js/rules/coherence.js).
    const { role, milieu } = Coherence.resolveTuple("sr5", archetype);

    // Spécialisation
    let special = opts.special || "Aucun";
    if (special === "Aléatoire") {
      special = Utils.randBool(0.18)
        ? Utils.rand([
            "Lieutenant",
            "Decker",
            "Adepte",
            "Mage hermétique",
            "Chaman",
            "Technomancien",
          ])
        : "Aucun";
    }

    // Cohérence : une profession magique implique sa tradition si aucune
    // spécialisation n'est déjà fixée (sinon le « mage » n'aurait pas de Magie).
    if (special === "Aucun") {
      if (archetype.includes("Chaman")) special = "Chaman";
      else if (archetype.includes("Adepte")) special = "Adepte";
      else if (archetype.includes("Mage") || archetype.includes("Initié"))
        special = "Mage hermétique";
    }

    // Un archétype matriciel implique la spécialisation Decker (compétences
    // matricielles + cyberdeck), sauf spécialisation déjà fixée. `role` vient
    // de Coherence.resolveTuple (ci-dessus) ; /matriciel/ rattrape les
    // archétypes typés « technicien » (ex. « Technicien matriciel corpo »).
    if (
      special === "Aucun" &&
      (role === "decker" || /matriciel/i.test(archetype))
    )
      special = "Decker";

    // V2b : même réconciliation pour le rigger — jusqu'ici SEUL le decker
    // en bénéficiait. Un archétype nommé dont le rôle résout à "rigger"
    // (ex. « Rigger de gang ») restait sur special="Aucun" par défaut,
    // silencieusement privé à la fois des compétences de spécialisation
    // (specialSkills.Rigger : Pilotage/Ingénierie/Hardware/Cybercombat
    // drones) ET de l'équipement de contrôle (augsBySpecial.Rigger :
    // câblage + console) — les drones eux-mêmes restaient corrects (déjà
    // gatés sur `role`, cf. buildLoadout ci-dessous), mais un rigger sans
    // console pour s'y jacker n'a rien d'un rigger. Sans risque de doublon
    // (specialSkills fusionne par nom déjà unique, cf. _buildSkills).
    if (special === "Aucun" && role === "rigger") special = "Rigger";

    // Attributs de base selon professionnalisme
    const archetypeIdx = Utils.clamp(proRating, 0, 6);
    const baseAttrs = { ...this.attrByProf[archetypeIdx] };
    // Les modificateurs de PNJ suivent la souche (métatype parent)
    const mods = this.metaMod[baseMetatype] || {};
    // Les ranges suivent la métavariante si présente, sinon la souche
    let range = mv
      ? mv.ranges
      : this.attrRange[baseMetatype] || this.attrRange["Humain"];

    // Infecté (Run Faster p.105-111) : étend le maximum de la
    // souche/métaconscience hôte du modificateur imprimé dans le livre.
    // Sasquatch n'a pas d'entrée dans attrRange : bornes propres via
    // Metavariants (métaconsciences SR5).
    if (infected && infected.attrMod) {
      const mcRange = Metavariants.use("sr5").resolve(
        infected.baseMetatype,
      )?.ranges;
      const src = mcRange || range;
      const extended = {};
      for (const k of Object.keys(src)) {
        extended[k] = [src[k][0], src[k][1] + (infected.attrMod[k] || 0)];
      }
      range = extended;
    }

    const attrs = {};
    for (const k of ["CON", "AGI", "REA", "FOR", "VOL", "LOG", "INT", "CHA"]) {
      const raw = (baseAttrs[k] || 3) + (mods[k] || 0) + Utils.randInt(-1, 1);
      const lo = range[k] ? range[k][0] : 1;
      const hi = range[k] ? range[k][1] : 6;
      attrs[k] = Utils.clamp(raw, lo, hi);
    }
    // Repondération par rôle (ex. LOG/INT pour un decker) — reclampée
    // dans les mêmes bornes de métatype, pour varier sans sortir du cadre.
    const roleAttrs = Coherence.reweightAttrs(attrs, role, 1);
    for (const k of Object.keys(roleAttrs)) {
      const lo = range[k] ? range[k][0] : 1;
      const hi = range[k] ? range[k][1] : 6;
      attrs[k] = Utils.clamp(roleAttrs[k], lo, hi);
    }
    attrs.ESS = baseAttrs.ESS;

    // Infecté (Howling Shadows, anglais) : certains types n'ont que des
    // fiches PNJ à stats absolues (pas de plage de chargen comme Run
    // Faster/SR6) — utilisées comme centre d'un léger tirage.
    if (infected && infected.attrFixed) {
      for (const k of Object.keys(infected.attrFixed)) {
        attrs[k] = Utils.clamp(
          infected.attrFixed[k] + Utils.randInt(-1, 1),
          1,
          15,
        );
      }
    }

    // Spécialisations magiques
    if (["Mage hermétique", "Chaman", "Adepte"].includes(special)) {
      attrs.MAG = Utils.clamp(proRating + Utils.randInt(1, 2), 1, 6);
    }
    if (special === "Technomancien") {
      // Plafond RES ≤ ⌊Essence⌋ (p.252) — attrs.ESS déjà posé ci-dessus.
      attrs.RES = Utils.clamp(
        Math.min(proRating + Utils.randInt(1, 2), Math.floor(attrs.ESS)),
        1,
        6,
      );
    }
    if (special === "Decker") {
      attrs.ESS = Utils.clamp(6 - Utils.randInt(1, 2), 3, 6);
    }

    // Chance (CHC, p.68) : attribut suivant la souche métatype (attrRange
    // du baseMetatype, toujours présent — les mv.ranges/infected peuvent
    // l'omettre). Le centre du tirage monte avec le professionnalisme (un
    // figurant reste au plancher racial, une élite atteint ~60 % de la
    // plage), toujours borné par attrRange. Ressource de relance « Seconde
    // chance ».
    const chcR = this.attrRange[baseMetatype]?.CHC || [1, 6];
    const chcCenter =
      chcR[0] +
      Math.round((chcR[1] - chcR[0]) * Utils.clamp(proRating / 6, 0, 1) * 0.6);
    attrs.CHC = Utils.clamp(chcCenter + Utils.randInt(0, 1), chcR[0], chcR[1]);

    // Limites naturelles
    const limPhys = Math.ceil((attrs.FOR * 2 + attrs.CON + attrs.REA) / 3);
    const limMent = Math.ceil((attrs.LOG * 2 + attrs.INT + attrs.VOL) / 3);
    const limSoc = Math.ceil(
      (attrs.CHA * 2 + attrs.VOL + (proRating || 0)) / 3,
    );

    // Initiative
    const initData = this.initByProf[archetypeIdx];
    const init = attrs.REA + attrs.INT;
    // Base 1D6 pour tout métahumain ; les dés en plus (Réflexes câblés, pouvoir
    // adepte « Réflexes améliorés », etc.) sont ajoutés ensuite par BonusEngine.
    // Zoocanthrope : dés d'initiative animale propres (ex. "2D6") priment.
    const zooInitDice = mv && mv.init ? parseInt(mv.init, 10) : null;
    const initDice = zooInitDice || initData.dice;

    // Tradition magique & esprit mentor (corrélés à l'origine).
    // Le mage/chaman lance des sorts (drainResist) ; l'adepte « pur » non.
    const isAwakened = this._isAwakened(archetype, special);
    const castsSpells = isAwakened && special !== "Adepte";
    const tradition = castsSpells
      ? Magic.pickTradition("sr5", effectiveOrigin, special, archetype)
      : null;
    const mentorSpirit = isAwakened
      ? Magic.pickMentor(
          "sr5",
          effectiveOrigin,
          Magic.mentorKind(tradition, special),
        )
      : null;

    // Résistance au Drain : Volonté + attribut de la tradition.
    const drainResist = tradition
      ? attrs.VOL + (attrs[tradition.drainAttr] || 0)
      : null;
    // Résistance au Technodrain (T2, p.252) : Résonance + Volonté.
    const technoDrainResist =
      special === "Technomancien" ? attrs.RES + attrs.VOL : null;

    // Réserves utiles au MJ (SR5, LdB p.174 & p.189)
    const armure = this.armureByProf[archetypeIdx] || 0;
    const defense = attrs.REA + attrs.INT; // test de défense
    const damageResist = attrs.CON + armure; // résistance aux dommages phys
    const composure = attrs.VOL + attrs.CHA; // sang-froid
    const judgeIntentions = attrs.INT + attrs.CHA; // jauger les intentions
    const memory = attrs.LOG + attrs.VOL; // mémoire
    const liftCarry = attrs.FOR + attrs.CON; // soulever/porter
    const surprise = attrs.REA + attrs.INT; // surprise

    // Moniteurs
    const physMon = 8 + Math.ceil(attrs.CON / 2);
    const stunMon = 8 + Math.ceil(attrs.VOL / 2);

    // Compétences
    const { skills, knowledges } = this._buildSkills(
      archetype,
      proRating,
      special,
      role,
      milieu,
    );

    // Équipement
    const equip = this._buildEquip(archetype, proRating, special, role, milieu);
    if (infected) equip.push(...infected.naturalWeapons);
    if (mv && mv.naturalWeapons) equip.push(...mv.naturalWeapons);

    // Augmentations — supprimées pour tout Éveillé (cohérence Essence/Magie)
    const awakened = this._isAwakened(archetype, special);
    const augsProducer =
      this.augsBySpecial[special] || this.augsBySpecial["Aucun"];
    // Anti-doublon inter-source : equip (cyberware du loadout) et augs
    // (pioches spéciales) peuvent porter le même bonus sous un libellé
    // différent (« Accroissement de réaction (+1 REA) » vs « ... 1 ») ;
    // BonusEngine.CYBER_BONUS les reconnaît tous deux par préfixe, donc on
    // n'en repioche pas un déjà présent côté equip (bug constaté : +3 RÉA
    // au lieu de +1, cumulé depuis deux sources indépendantes).
    const equipCyberPrefixes = BonusEngine.CYBER_BONUS.sr5
      .map(([prefix]) => prefix)
      .filter((prefix) =>
        equip.some((e) => typeof e === "string" && e.startsWith(prefix)),
      );
    const augs = awakened
      ? []
      : augsProducer(proRating).filter(
          (a) => !equipCyberPrefixes.some((prefix) => a.startsWith(prefix)),
        );

    // Tags d'archétype pour la sélection de contenu cohérent
    const contentTags = Flavor.tagsFor({ archetype, special });

    // Sorts — enrichis avec descriptions cliquables.
    // Un adepte « pur » canalise sa magie en pouvoirs physiques, pas en
    // sorts ; les mages/chamans lancent des sorts.
    let spellsList = [];
    const adeptePur = special === "Adepte";
    if (awakened && !adeptePur) {
      spellsList = Content.pickSorts("sr5", proRating, contentTags);
    } else if (!adeptePur && this.spellsByTradition[special]) {
      spellsList = this.spellsByTradition[special].slice(
        0,
        2 + Math.floor(proRating / 2),
      );
    }

    // Formes complexes (T2) — seulement pour les technomanciens ; connues
    // max RES×2 (p.252), plafond appliqué après le tirage (pickComplexForms
    // ne le connaît pas, il est propre à SR5).
    const complexFormsList =
      special === "Technomancien"
        ? Content.pickComplexForms("sr5", proRating).slice(
            0,
            Math.max(1, attrs.RES * 2),
          )
        : [];

    // Pouvoirs d'adepte — seulement pour les adeptes
    const powers =
      special === "Adepte"
        ? Content.pickPouvoirs("sr5", proRating, proRating >= 4 ? 3 : 2)
        : [];

    // Trait de couleur cohérent (parfois)
    const traits = Utils.randBool(0.5)
      ? Content.pickTraits("sr5", contentTags, proRating, 1)
      : [];

    const pnj = {
      id: Utils.uid(),
      edition: "sr5",
      name:
        opts.name && opts.name.trim()
          ? opts.name.trim()
          : Utils.genName(
              opts.originPool && opts.originPool !== "Aléatoire"
                ? opts.originPool
                : originPoolOverride,
            ),
      meta: baseMetatype,
      metavariant: mv ? mv.name : null,
      metaFamily: mv ? mv.family : null,
      metaTraits: mv ? mv.traits : [],
      gender,
      proRating,
      archetype,
      special,
      attrs,
      role,
      milieu,
      limPhys,
      limMent,
      limSoc,
      init,
      initDice,
      drainResist,
      technoDrainResist,
      tradition: tradition ? tradition.name : null,
      traditionDrainAttr: tradition ? tradition.drainAttr : null,
      traditionDesc: tradition ? tradition.desc : null,
      mentorSpirit,
      defense,
      damageResist,
      composure,
      judgeIntentions,
      memory,
      liftCarry,
      surprise,
      physMon,
      stunMon,
      physFilled: 0,
      stunFilled: 0,
      armure: this.armureByProf[archetypeIdx] || 0,
      skills,
      knowledges,
      equip,
      augs,
      spells: spellsList,
      complexForms: complexFormsList,
      powers,
      traits,
      infected: infected ? infected.name : null,
      infectedPowers: infected ? infected.powersFixed : [],
      infectedWeaknesses: infected ? infected.weaknesses : [],
      notes: "",
    };
    if (infected && infected.bonus) pnj._infectedBonus = infected.bonus;

    // Couche d'habillage cohérente
    // Cohérence arme <-> compétence (renomme une compétence de combat si besoin)
    WeaponRoll.reconcile(pnj, "sr5");
    BonusEngine.apply(pnj, "sr5");
    Flavor.apply(pnj);
    Cyberdeck.hydrate(pnj, "sr5");
    Resonance.hydrate(pnj, "sr5");

    // Progression ésotérique (P6) : « Initié hermétique » restitue enfin
    // l'intention perdue par le fourre-tout retiré en P1 — un GRADE et des
    // MÉTAMAGIES, pas un nom. Les autres Éveillés/technomanciens ont une
    // chance croissante avec proRating d'être déjà initiés/submergés
    // (variété du générateur, pas une règle du livre).
    if (awakened) {
      Esoteric.rollForGeneration(pnj, "sr5", "initiation", {
        forced: archetype.includes("Initié"),
        proRating,
      });
    } else if (special === "Technomancien") {
      Esoteric.rollForGeneration(pnj, "sr5", "submersion", { proRating });
    }
    return pnj;
  },

  _buildSkills(archetype, proRating, special, role, milieu) {
    const p = Utils.clamp(proRating, 0, 6);
    const basePool =
      this.skillPools[archetype] || this.skillPools["Voyou de bas étage"];
    // Élargit le pool figé du livre avec les compétences du rôle/milieu
    // résolus (js/rules/coherence.js) : le pool du livre reste le plancher,
    // le rôle/milieu ajoute de la variété cohérente autour.
    const coherentPool = [
      ...Coherence.skillsForRole("sr5", role),
      ...Coherence.skillsForMilieu("sr5", milieu),
    ];
    const mergedPool = [...new Set([...basePool, ...coherentPool])];
    // Un groupe de compétences ("Conjuration (GC)"…) couvre déjà toutes ses
    // compétences membres au même rang (SkillCatalog.sr5Groups). Si l'une de
    // ces membres traîne aussi dans le pool à côté du groupe, elle tirerait
    // un rang indépendant et divergerait du groupe sans qu'aucune n'ait été
    // "cassée" du groupe — on retire donc les membres déjà couverts par un
    // groupe présent dans le pool.
    const activeGroups = mergedPool.filter((n) => n.endsWith("(GC)"));
    const coveredMembers = new Set(
      activeGroups.flatMap(
        (g) => SkillCatalog.sr5Groups[g.replace(/\s*\(GC\)\s*$/, "")] || [],
      ),
    );
    const pool = mergedPool.filter(
      (n) => activeGroups.includes(n) || !coveredMembers.has(n),
    );
    const count = this.skillCount[p] || 4;

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, count).map((name) => ({
      name,
      val: Utils.clamp(p + 2 + Utils.randInt(-1, 2), 1, 12),
    }));

    // Compétences de spécialisation — sans doublon avec le pool
    const existingNames = new Set(picked.map((s) => s.name));
    const specialList = this.specialSkills[special] || [];
    for (const s of specialList) {
      if (!existingNames.has(s.name)) {
        picked.push({
          name: s.name,
          val: Utils.clamp(p + s.bonus + Utils.randInt(0, 1), 1, 12),
        });
        existingNames.add(s.name);
      }
    }

    // Compétences actives vs connaissances (Livre de Règles p.130-152) —
    // certains pools de ce fichier mêlaient encore des connaissances (ex.
    // « Connaissance ésotérique ») aux compétences actives ; on route à
    // part uniquement ce qui est EXPLICITEMENT une connaissance connue
    // (SkillCatalog.sr5Knowledges). Ne pas inverser ce test (actif si
    // présent dans SkillCatalog.sr5) : plusieurs pools utilisent encore
    // une orthographe pré-nettoyage ("Armes à feu", "Athlétisme", "Combat
    // rapproché"…) absente de la liste canonique resserrée — les traiter
    // comme connaissances par défaut les sortirait à tort de pnj.skills
    // et casserait le rapprochement arme↔compétence (WeaponRoll).
    const isKnowledge = (name) => {
      const base = name.replace(/\s*\(.*\)\s*$/, "").trim();
      return !!SkillCatalog.sr5Knowledges[base];
    };
    const skills = picked.filter((s) => !isKnowledge(s.name));
    const knowledges = picked.filter((s) => isKnowledge(s.name));

    // Complète avec 1-2 connaissances suggérées (les connaissances SR5
    // sont libres dans le livre ; cette réserve n'est qu'une saveur).
    const knownNames = new Set(knowledges.map((k) => k.name));
    const knowledgePool = Object.keys(SkillCatalog.sr5Knowledges).filter(
      (n) => !knownNames.has(n),
    );
    const shuffledK = [...knowledgePool].sort(() => Math.random() - 0.5);
    for (const name of shuffledK.slice(0, Utils.randInt(1, 2))) {
      knowledges.push({
        name,
        val: Utils.clamp(p + 1 + Utils.randInt(-1, 1), 1, 12),
      });
    }

    return { skills, knowledges };
  },

  _buildEquip(archetype, proRating, special, role, milieu) {
    return this.buildLoadout(archetype, proRating, special, role, milieu);
  },

  /** Décompose une réserve dérivée en contributions nommées {label,value}
      (source unique consommée par le popover ⓘ et le résultat du jet — ne
      duplique pas la formule de recalc, lit les mêmes attributs totaux). */
  reserveBreakdown(pnj, key) {
    const A = (k) => Actor.attr(pnj, k);
    switch (key) {
      case "defense":
        return [
          { label: Utils.attrFullName("REA"), value: A("REA") },
          { label: Utils.attrFullName("INT"), value: A("INT") },
        ];
      case "damageResist": {
        const armure = pnj.armure || 0;
        const pieces = ItemResolver.armorPieces(pnj);
        const armorContrib = { label: "Armure", value: armure };
        // Réconciliation Lot C (Failsafe) : detail imbriqué SEULEMENT si la
        // somme des pièces lues dans l'équipement colle exactement à la
        // valeur stockée — jamais de contradiction avec pnj.armure/
        // pnj.damageResist (armure motorisée séparément par palier de pro,
        // pas dérivée de l'équipement choisi ; coïncide surtout après une
        // édition manuelle cohérente).
        if (
          pieces.length &&
          pieces.reduce((s, p) => s + p.value, 0) === armure
        ) {
          armorContrib.detail = pieces;
        }
        return [
          { label: Utils.attrFullName("CON"), value: A("CON") },
          armorContrib,
        ];
      }
      case "drainResist": {
        const attr =
          pnj.traditionDrainAttr ||
          (["Mage hermétique", "Chaman"].includes(pnj.special) ? "LOG" : null);
        if (!attr) return null;
        return [
          { label: Utils.attrFullName("VOL"), value: A("VOL") },
          { label: Utils.attrFullName(attr), value: A(attr) },
        ];
      }
      case "composure":
        return [
          { label: Utils.attrFullName("VOL"), value: A("VOL") },
          { label: Utils.attrFullName("CHA"), value: A("CHA") },
        ];
      case "judgeIntentions":
        return [
          { label: Utils.attrFullName("INT"), value: A("INT") },
          { label: Utils.attrFullName("CHA"), value: A("CHA") },
        ];
      case "memory":
        return [
          { label: Utils.attrFullName("LOG"), value: A("LOG") },
          { label: Utils.attrFullName("VOL"), value: A("VOL") },
        ];
      case "liftCarry": {
        const forAgit = this.limbAttr(pnj, "FOR");
        return [
          forAgit
            ? { label: forAgit.label.replace(/^FOR/, Utils.attrFullName("FOR")), value: forAgit.value }
            : { label: Utils.attrFullName("FOR"), value: A("FOR") },
          { label: Utils.attrFullName("CON"), value: A("CON") },
        ];
      }
      case "surprise":
        return [
          { label: Utils.attrFullName("REA"), value: A("REA") },
          { label: Utils.attrFullName("INT"), value: A("INT") },
        ];
      default:
        return null;
    }
  },

  /** Perte d'Essence → réduction Magie/Résonance (invariant de recalc).
      Livre VF : Magie « diminuée de la perte totale d'Essence arrondie au
      supérieur » (p.280) ; Résonance « max naturel = ⌊Essence⌋, −1 par point
      entier franchi » (p.252). Les deux libellés coïncident numériquement dès
      que l'Essence naturelle vaut 6 (identité ⌈6−E⌉ = 6−⌊E⌋), mais on garde
      les deux expressions citées séparément — ne pas aplatir la distinction
      des livres dans un accesseur unique. Appliqué en MOD étiqueté
      `source:"essence"` (réversible : Essence restaurée → mod retiré au recalc
      suivant), jamais en écrasant la base. Ne descend jamais l'attribut sous 0
      (« réduit à zéro » = grillé, p.280) et n'agit que sur un MAG/RES déjà
      présent (un mondain n'a pas de Magie à réduire). */
  _applyEssencePenalty(pnj) {
    if (!pnj || !pnj.attrs) return;
    // Essence naturelle d'un métahumain SR5 = 6 (p.53). Les souches à Essence
    // de départ < 6 (cyborg) ne sont jamais Éveillées → référence 6 sûre.
    const essMax = 6;
    const essNow = pnj.attrs.ESS != null ? Actor.attr(pnj, "ESS") : essMax;
    const loss = Math.max(0, essMax - essNow);
    const magPenalty = Math.ceil(loss); // Magie : perte totale ⌈⌉ (p.280)
    const resPenalty = essMax - Math.floor(essNow); // Résonance : 6−⌊Ess⌋ (p.252)
    const apply = (key, penalty) => {
      const raw = pnj.attrs[key];
      if (raw == null) return; // attribut absent : PNJ non concerné
      const t = Actor.trait(raw);
      // Idempotence : recalc est rejoué à chaque édition — on retire notre mod
      // précédent avant d'en reposer un (sinon il s'empilerait).
      t.mods = t.mods.filter((m) => !(m && m.source === "essence"));
      const eff = Math.min(Math.max(0, penalty), t.base); // total ≥ 0
      if (eff > 0)
        t.mods.push({ value: -eff, source: "essence", type: "essence" });
      Actor._recompute(t);
      pnj.attrs[key] = t;
    };
    apply(this.magicAttr, magPenalty);
    apply(this.resonanceAttr, resPenalty);
  },

  /* ---- POUVOIRS PERMANENTS au bilan de round ------------------------------
     Un pouvoir n'est PAS un état : `Statuses.roundReport` ne parcourt que
     `Statuses.active`. Ce contrat est le second collecteur, lu par
     `Encounter._bilanDeRound`. Pur : il décrit, il n'applique rien — le
     panneau propose, le MJ tranche, comme pour les dégâts périodiques. ---- */
  creaturePowers: {
    /** Régénération — SR5 p. 402. « À la fin de chaque round de combat, si la
        créature a subi des dommages, elle effectue un test de Magie +
        Constitution, ajoute sa Constitution aux succès obtenus et récupère
        d'autant de cases » — Surplus, puis physique, puis étourdissant.
        Ne régénèrent PAS : cerveau (attaque ciblée à la tête), focus d'arme,
        Vulnérabilité, Drain. L'Allergie se soigne, mais aucun test tant que la
        créature touche l'allergène — d'où le rappel porté par la ligne. */
    /** Drain d'Essence — SR5 p. 401. Test ÉTENDU Charisme + Magie, seuil
        (10 − Essence de la cible), intervalle 1 minute ; interrompu, aucun
        point n'est drainé. La cible doit être physique, consciente de nature,
        et consentante ou maîtrisée — l'app ne vérifie pas ces conditions de
        fiction, elle les RAPPELLE. Une cible tombée à 0 meurt. Le draineur ne
        dépasse jamais le DOUBLE de son Essence naturelle ; au-delà, le point
        est perdu. */
    essenceDrain: {
      action: "Complexe",
      pool: ["CHA", "MAG"],
      threshold: (cible) => 10 - (Actor.attr(cible, "ESS") || 0),
      interval: "1 minute",
      fatigue: false,
      rappel: "cible physique, consciente de nature, consentante ou maîtrisée ; lien émotionnel focalisé sur le draineur",
      page: "SR5 p. 401",
    },
    roundLines(pnj, when) {
      if (when !== "endOfRound") return [];
      if (!Actor.hasPower(pnj, /r[ée]g[ée]n[ée]ration/i)) return [];
      if (!((pnj.physFilled || 0) > 0 || (pnj.stunFilled || 0) > 0)) return [];
      return [{
        kind: "pouvoir",
        name: "Régénération",
        pool: ["MAG", "CON"],
        effet: "soigne Constitution + succès — surplus, puis physique, puis étourdissant",
        rappel: "ni cerveau, ni focus d'arme, ni Vulnérabilité, ni Drain ; aucun test au contact d'un allergène",
      }];
    },
  },

  /* ============================================================
     ZOOCANTHROPES — basculement de forme en jeu (Run Faster p.73-75,
     pouvoir Transformation : action gratuite, « sous sa nouvelle forme, la
     créature bénéficie de toutes les capacités innées non-paranormales de
     cette race […] conserve toutes ses capacités paranormales propres »).
     Un geste de table : il écrit sur l'ENTITÉ (attributs de base, dés
     d'initiative, déplacement, traits raciaux), jamais sur la fiche de
     création. Les cases de moniteur cochées restent : la blessure ne
     change pas de corps.
     ⚠ Les attributs sont des Trait {base, mods, total} : on change la BASE
     et les mods (augmentations, effets) suivent ; c'est `recalc` qui refait
     les dérivés. Les implants qui seraient rejetés à la transformation
     (RF p.75) ne sont pas modélisés.
     ============================================================ */
  ZOO_ATTRS: ["CON", "AGI", "REA", "FOR", "VOL", "LOG", "INT", "CHA"],

  /** Ce qu'une entité peut prendre comme forme, ou null si elle n'est pas
      un zoocanthrope. `shape` : « animale » (défaut) ou « metahumaine ». */
  shapeOptions(pnj) {
    if (!pnj || pnj.metaFamily !== "zoocanthrope" || !pnj.metavariant) return null;
    const forme = pnj.zooForm || pnj.meta || "Humain";
    const shape = pnj.zooShape || "animale";
    const regle = (Metavariants.zooTraitsCommuns.find((t) => /^Transformation/.test(t.name)) || {}).desc || "";
    return {
      shape,
      animal: pnj.metavariant,
      forme,
      label: shape === "animale" ? `Forme animale · ${pnj.metavariant}` : `Forme ${forme}`,
      next: shape === "animale" ? `Prendre la forme ${forme}` : `Reprendre la forme animale (${pnj.metavariant})`,
      regle,
    };
  },

  /** Les bases de la forme métahumaine : celles enregistrées à la création
      (`zooFormAttrs`), sinon calculées — base de la forme + les points placés
      sur l'animal, sans dépasser le maximum de la forme (RF p.73). */
  _zooFormBase(pnj, animalBase) {
    if (pnj.zooFormAttrs) return pnj.zooFormAttrs;
    const forme = pnj.zooForm || pnj.meta || "Humain";
    const mv = Metavariants.use("sr5").resolve(pnj.metavariant);
    const fr = this.attrRange[forme] || Metavariants.use("sr5").resolve(forme)?.ranges || this.attrRange.Humain;
    const out = {};
    for (const k of this.ZOO_ATTRS) {
      const [aMin] = (mv && mv.ranges[k]) || [1, 6];
      const [fMin, fMax] = fr[k] || [1, 6];
      out[k] = Math.min(fMax, fMin + Math.max(0, (animalBase[k] ?? aMin) - aMin));
    }
    return out;
  },

  /* ---- Implants et transformation (RF p.75) ----
     « Les implants deltaware purement internes sont conservés sous sa
     nouvelle forme ; les autres implants sont automatiquement rejetés lors
     de la transformation causant des dommages de VD (coût en Essence total
     × 10)P (arrondi à l'inférieur). Le personnage ne regagne pas l'Essence
     des implants perdus de cette façon. »
     ⚠ L'app ne modélise pas le GRADE des implants : est conservé ce dont la
     ligne dit « deltaware », ou ce que le meneur a marqué
     (`pnj.zooImplantsConserves`). L'Essence se lit sur la ligne du livre
     (« [Essence 0.5, … ] ») ; inconnue → comptée « ? », pas 0. */
  transformationImplants(pnj) {
    const items = ItemResolver.augItems(pnj, this.AUGS_KEYS);
    const gardes = new Set(pnj.zooImplantsConserves || []);
    const rejetes = [];
    const conserves = [];
    for (const item of items) {
      const s = ItemResolver.itemStr(item);
      if (!s) continue;
      const nom = s.split(" [")[0].trim();
      // L'objet porte sa gamme et son Essence effective quand il vient de la
      // création (1.196.0) ; sinon on lit la ligne.
      const m = s.match(/Essence\s*:?\s*(\d+(?:[.,]\d+)?)/i);
      const essence = item && typeof item === "object" && item.essence != null ? item.essence : m ? Number(m[1].replace(",", ".")) : null;
      const garde = (item && typeof item === "object" && item.grade === "deltaware") || /deltaware/i.test(s) || gardes.has(s) || gardes.has(nom);
      (garde ? conserves : rejetes).push({ item, nom, essence });
    }
    const essence = Math.round(rejetes.reduce((n, x) => n + (x.essence || 0), 0) * 100) / 100;
    return {
      rejetes,
      conserves,
      essence,
      inconnus: rejetes.filter((x) => x.essence == null).length,
      degats: Math.floor(essence * 10),
    };
  },

  /** Rejette ces implants : hors de l'équipement, leurs bonus retirés, la
      trace gardée sur l'entité. L'Essence n'est PAS regagnée — `attrs.ESS`
      reste où il est, c'est la règle. Rend l'entité recalculée. */
  rejectImplants(pnj, rejetes) {
    if (!rejetes || !rejetes.length) return pnj;
    const items = rejetes.map((x) => x.item);
    const strs = new Set(items.map((i) => ItemResolver.itemStr(i)));
    BonusEngine.stripItems(pnj, "sr5", items);
    pnj.equip = (pnj.equip || []).filter((i) => !strs.has(ItemResolver.itemStr(i)));
    if (Array.isArray(pnj.augs)) pnj.augs = pnj.augs.filter((i) => !strs.has(ItemResolver.itemStr(i)));
    /* Un PJ à `gear` (assistant) : `equip` en est la projection, filtrer la
       ligne ne suffit pas — l'implant reviendrait au prochain `applyGear`.
       On retire l'objet lui-même, par son nom, puis on reprojette. */
    if (Array.isArray(pnj.gear) && this.creation && this.creation.applyGear) {
      const noms = new Set(rejetes.map((x) => x.nom));
      pnj.gear = pnj.gear.filter((g) => !noms.has(g.name));
      this.creation.applyGear(pnj);
    }
    pnj.zooImplantsRejetes = [...(pnj.zooImplantsRejetes || []), ...rejetes.map((x) => x.nom)];
    return this.recalc(pnj);
  },

  /** Bascule la forme et rend l'entité recalculée. Idempotent par paire :
      deux bascules rendent exactement les bases de départ. */
  shapeShift(pnj) {
    const o = this.shapeOptions(pnj);
    if (!o) return pnj;
    const mv = Metavariants.use("sr5").resolve(pnj.metavariant);
    if (!mv) return pnj;
    // Les bases animales sont mémorisées AVANT la première bascule : c'est la
    // seule source pour y revenir sans perte.
    if (!pnj.zooAnimalBase) {
      pnj.zooAnimalBase = {};
      for (const k of this.ZOO_ATTRS) pnj.zooAnimalBase[k] = Actor.base(pnj, k);
    }
    const versMeta = o.shape === "animale";
    const cible = versMeta ? this._zooFormBase(pnj, pnj.zooAnimalBase) : pnj.zooAnimalBase;
    for (const k of this.ZOO_ATTRS) {
      if (pnj.attrs && pnj.attrs[k] != null && cible[k] != null) Actor.setBase(pnj, k, cible[k]);
    }
    pnj.zooShape = versMeta ? "metahumaine" : "animale";
    // Dés d'initiative de l'animal (p.77) ; 1D6 en forme métahumaine.
    pnj.initDice = versMeta ? 1 : parseInt(mv.init, 10) || 1;
    // Déplacement : celui de l'animal en forme animale (`Movement` lit
    // `pnj.move` en premier), celui de la souche sinon.
    if (versMeta) delete pnj.move;
    else if (mv.move) pnj.move = mv.move;
    // Traits : les capacités innées de la forme prise ; les pouvoirs propres
    // du zoocanthrope (Régénération, Nature duale, argent…) restent.
    if (versMeta) {
      const formeMv = Metavariants.use("sr5").resolve(o.forme);
      const absent = (pnj.zooFormAbsent || "").toLowerCase();
      const innes = formeMv ? (formeMv.traits || []).filter((t) => !absent || !String(t.name || t).toLowerCase().startsWith(absent.split(" (")[0])) : [];
      pnj.metaTraits = [...Metavariants.zooTraitsCommuns, ...innes];
    } else {
      pnj.metaTraits = mv.traits || [];
    }
    return this.recalc(pnj);
  },

  /* ---- Cybermembres et moniteur physique (Livre de Règles p.458) ----
     « Chacun augmente la taille du moniteur de condition physique d'une
     case (les mains et pieds sont ignorés et les membres partiels ne
     comptent que pour un demi). » Lu sur l'équipement, par la table du
     relevé (catégorie Cybermembres) ; deux demi-membres font une case, un
     demi seul n'en fait pas. Rejoué à chaque `recalc`, comme les Limites. */
  _implantIdx: null,
  cyberlimbMonitorBonus(pnj) {
    if (!this._implantIdx) this._implantIdx = Implants.index(ImplantsSR5);
    let n = 0;
    for (const it of ItemResolver.augItems(pnj, this.AUGS_KEYS)) {
      const nom = ItemResolver.itemStr(it).split(" [")[0].split(" · ")[0].trim();
      const hit = Implants.lookup(this._implantIdx, nom);
      if (!hit || !hit.ref || hit.ref.categorie !== "Cybermembres") continue;
      const k = Implants.normName(hit.ref.nom);
      if (/main|pied/.test(k)) continue;
      n += /avant bras|mollet/.test(k) ? 0.5 : 1;
    }
    return Math.floor(n);
  },


  /* ---- Attributs de membre aux jets (Livre de Règles p.458) ----
     « Quand un membre en particulier est utilisé pour un test (tel que porter une attaque avec un bras cybernétique), les attributs de ce membre sont utilisés ; dans les autres cas la moyenne des attributs des membres utilisés pour ce test est utilisée. Si une tâche requiert une coordination fine entre plusieurs membres, alors l'attribut du membre le plus faible est utilisé. »
     Le meneur désigne ce qui agit — `pnj.membreActif` : rien (le corps), un
     membre (son index dans l'équipement), « moyenne », « faible » — et
     `WeaponRoll.resolvePool` lit l'attribut par `limbAttr`. État de table,
     sur l'entité, réversible. */
  LIMB_BASE: 3,
  cyberlimbsOf(pnj) {
    if (!this._implantIdx) this._implantIdx = Implants.index(ImplantsSR5);
    const out = [];
    (pnj.equip || []).forEach((it, idx) => {
      const s = ItemResolver.itemStr(it);
      if (!s) return;
      const nom = s.split(" [")[0].split(" · ")[0].trim();
      const hit = Implants.lookup(this._implantIdx, nom);
      if (!hit || !hit.ref || !/^cybermembres$/i.test(hit.ref.categorie || "")) return;
      // Le groupe SR5 est « Membres apparents » pour tous : le nom seul distingue le crâne.
      if (/cr[aâ]ne|torse/i.test(`${hit.ref.groupe || ""} ${hit.ref.nom || ""}`)) return;
      const m = it && typeof it === "object" && it.membre ? it.membre : {};
      // « Les attributs des membres partiels (mains et pieds compris) ne sont
      // utilisés que pour les tests qui utilisent uniquement ce membre » :
      // choisissables seuls, hors de la moyenne et du plus faible.
      const partiel = /avant bras|mollet|main|pied/.test(Implants.normName(hit.ref.nom));
      out.push({ idx, nom, partiel, FOR: Number(m.FOR) || this.LIMB_BASE, AGI: Number(m.AGI) || this.LIMB_BASE, armure: Number(m.armure) || 0 });
    });
    return out;
  },
  /** Les choix offerts au meneur, ou null si l'entité n'a pas de membre. */
  limbOptions(pnj) {
    const membres = this.cyberlimbsOf(pnj);
    if (!membres.length) return null;
    const cur = pnj.membreActif == null ? "" : String(pnj.membreActif);
    const opts = [{ value: "", label: "Corps", chosen: cur === "" }];
    for (const m of membres) opts.push({ value: String(m.idx), label: `${m.nom} — FOR ${m.FOR}, AGI ${m.AGI}`, chosen: cur === String(m.idx) });
    opts.push({ value: "moyenne", label: "Moyenne des membres", chosen: cur === "moyenne" });
    opts.push({ value: "faible", label: "Coordination fine (le plus faible)", chosen: cur === "faible" });
    return opts;
  },
  /** L'attribut (FOR ou AGI) tel qu'il compte pour un jet, selon ce qui agit :
      `{value, label}`, ou null quand c'est le corps qui joue. */
  limbAttr(pnj, key) {
    if (key !== "FOR" && key !== "AGI") return null;
    const mode = pnj.membreActif;
    if (mode == null || mode === "") return null;
    const membres = this.cyberlimbsOf(pnj);
    if (!membres.length) return null;
    const naturel = Actor.attr(pnj, key);
    const entiers = membres.filter((m) => !m.partiel);
    if (mode === "moyenne") {
      // « La moyenne des attributs des membres utilisés » — les membres
      // entiers et le corps ensemble, arrondie au supérieur (règle générale
      // SR5) ; un membre partiel ne compte que pour un test qui n'use que de lui.
      const vals = [naturel, ...entiers.map((m) => m[key])];
      return { value: Math.ceil(vals.reduce((a, b) => a + b, 0) / vals.length), label: `${key} (moyenne des membres)` };
    }
    if (mode === "faible") {
      return { value: Math.min(naturel, ...entiers.map((m) => m[key])), label: `${key} (le plus faible)` };
    }
    const m = membres.find((x) => String(x.idx) === String(mode));
    return m ? { value: m[key], label: `${key} (${m.nom})` } : null;
  },
  setActiveLimb(pnj, value) {
    pnj.membreActif = value == null || value === "" ? null : String(value);
    return pnj;
  },
  /** Ce que l'avis du PNJ (`Avis.CRANS`) change à la réserve du JOUEUR qui lui
      parle : `avisMod(cran)` → nombre de dés, 0 quand le livre n'en dit rien.
      SR5, « Modificateurs sociaux », p.142, attitude du PNJ : Amicale +2,
      Neutre 0, Suspicieuse −1, Hostile −3, Ennemie −4. (La ligne Négative, −2,
      n'a pas de cran.) */
  avisMod(cran) {
    return { ennemi: -4, hostile: -3, mefiant: -1, neutre: 0, amical: 2 }[cran] || 0;
  },
  /** Ce que ce personnage LANCE dans une scène sociale — contrat commun aux
      quatre éditions, lu par la console de scène en registre « social » :
      `{ pools, skills, limit }`.
        - `pools`  : tests d'attributs seuls, `{key, label, value, title}` ;
        - `skills` : NOMS des compétences sociales du livre (la fiche garde
                     ses valeurs ; la surface les met en tête) ;
        - `limit`  : `{label, value}` quand le livre plafonne ces tests, sinon
                     null.
      SR5 : Sang-froid (Charisme + Volonté) et Jauger les intentions (Charisme
      + Intuition), p.154 ; les sept « Compétences sociales » p.140-143, plus
      leurs deux groupes (Influence, Comédie) ; tous ces tests sont bornés par
      la limite Sociale (table p.143). */
  socialBlock(pnj) {
    return {
      pools: [
        { key: "composure", label: "Sang-froid", value: pnj.composure, title: "Sang-froid : Charisme + Volonté" },
        {
          key: "judgeIntentions",
          label: "Jauger les intentions",
          value: pnj.judgeIntentions,
          title: "Jauger les intentions : Charisme + Intuition",
        },
      ],
      skills: [
        "Escroquerie", "Étiquette", "Imposture", "Intimidation", "Leadership", "Négociation", "Représentation",
        "Influence", "Comédie",
      ],
      limit: pnj.limSoc != null ? { label: "Limite Sociale", value: pnj.limSoc } : null,
    };
  },
  /** L'attribut qui entre dans la réserve d'une compétence active — « le
      rang de la compétence plus l'attribut lié » (p.44) : `{key, label,
      value}`, ou null quand aucun attribut unique ne s'impose (groupe aux
      attributs mêlés comme Athlétisme, compétence inconnue). Si un
      cybermembre agit (`membreActif`), la Force ou l'Agilité est la sienne,
      comme pour les armes (limbAttr) — le meneur a choisi sur la carte, la
      puce de compétence le suit. */
  skillAttr(pnj, skill) {
    const name = String((skill && skill.name) || skill || "").trim();
    if (!name) return null;
    const key = (skill && skill.attr) || SkillCatalog.attrFor("sr5", name) || this._skillGroupAttr(name);
    if (!key) return null;
    const membre = this.limbAttr(pnj, key);
    if (membre) return { key, label: membre.label, value: membre.value };
    return { key, label: key, value: Actor.attr(pnj, key) };
  },
  /** Un groupe « Armes à feu (GC) » roule avec l'attribut de ses membres —
      s'ils le partagent tous ; Athlétisme (Course FOR, Gymnastique AGI) n'a
      pas d'attribut unique et rend null. */
  _skillGroupAttr(name) {
    const base = name.replace(/\s*\(GC\)\s*$/i, "").trim();
    const membres = SkillCatalog.sr5Groups[base];
    if (!membres || !membres.length) return null;
    const attrs = new Set(membres.map((m) => SkillCatalog.sr5[m]).filter(Boolean));
    return attrs.size === 1 ? [...attrs][0] : null;
  },
  /** La VD d'une arme écrite en Force, résolue avec la Force de ce qui agit :
      « (FOR+2)P » → 8P. Mains nues avec un cybermembre désigné : « leur
      Valeur de Dommages à mains nues est (FOR)P » (p.458) — physique, la
      Force du membre ; la moyenne ou le plus faible ne frappent pas d'un
      membre précis et gardent l'Étourdissant. Rend null si la VD n'est pas
      en Force (« 8P ») — la ligne reste telle quelle. */
  damageFor(pnj, weaponStr) {
    const s = String(weaponStr || "");
    const m = s.match(/VD\s*\(\s*FOR\s*([+-]\s*\d+)?\s*\)\s*([EPS])/i);
    if (!m) return null;
    const membre = this.limbAttr(pnj, "FOR");
    const FOR = membre ? membre.value : Actor.attr(pnj, "FOR");
    const mod = m[1] ? parseInt(m[1].replace(/\s/g, ""), 10) : 0;
    let type = m[2].toUpperCase();
    const unarmed = WeaponRoll.isUnarmed(WeaponRoll.parse(s).name);
    const frappeDuMembre = !!membre && pnj.membreActif !== "moyenne" && pnj.membreActif !== "faible";
    if (unarmed && frappeDuMembre) type = "P";
    return {
      value: FOR + mod,
      type,
      formula: m[0].replace(/^VD\s*/i, ""),
      // « Bras entier cybernétique », « moyenne des membres » — sans le FOR
      // que la formule dit déjà.
      label: membre ? membre.label.replace(/^FOR\s*\((.*)\)$/, "$1") : null,
      cyber: unarmed && frappeDuMembre,
    };
  },
  /** L'amélioration d'Armure d'un cybermembre : « un bonus d'Armure égal à
      leur indice, cumulatif avec les autres armures et ne causant pas
      d'encombrement » (p.460). Lu par BonusEngine item par item, qui l'ajoute
      à `pnj.armure` comme l'Armure dermique — et le retire avec le membre. */
  cyberlimbArmorBonus(item) {
    const a = item && typeof item === "object" && item.membre ? Number(item.membre.armure) : 0;
    return a > 0 ? { armor: a } : null;
  },

  recalc(pnj) {
    const { proRating } = pnj;
    // Chance : init douce pour les PNJ sauvegardés avant l'ajout du champ
    // (plancher racial d'attrRange, pas de migration versionnée).
    if (pnj.attrs && pnj.attrs.CHC == null)
      pnj.attrs.CHC = this.attrRange[pnj.meta]?.CHC?.[0] ?? 3;
    Actor.refreshAttrs(pnj); // Trait : total = base + Σ mods, avant les dérivées
    // Invariant Essence↔MAG/RES appliqué APRÈS le refresh (ESS à jour) et
    // AVANT les dérivées qui lisent RES (technoDrainResist plus bas).
    this._applyEssencePenalty(pnj);
    const A = (k) => Actor.attr(pnj, k);
    // Seau de mods de Limite (BonusEngine : Phéromones→soc, Amélioration
    // mnémonique→ment, traits→phys…). Ré-ajouté APRÈS la formule de base à
    // chaque recalc pour survivre à la recomputation (fix tranche 4) —
    // miroir de Actor.addMod/refreshAttrs pour les attributs.
    const lm = pnj._limitMods || {};
    pnj.limPhys =
      Math.ceil((A("FOR") * 2 + A("CON") + A("REA")) / 3) + (lm.phys || 0);
    pnj.limMent =
      Math.ceil((A("LOG") * 2 + A("INT") + A("VOL")) / 3) + (lm.ment || 0);
    pnj.limSoc =
      Math.ceil((A("CHA") * 2 + A("VOL") + (proRating || 0)) / 3) +
      (lm.soc || 0);
    pnj.physMon = 8 + Math.ceil(A("CON") / 2) + this.cyberlimbMonitorBonus(pnj);
    pnj.stunMon = 8 + Math.ceil(A("VOL") / 2);
    pnj.init = A("REA") + A("INT") + (pnj._initMod || 0);
    pnj.drainResist = pnj.traditionDrainAttr
      ? A("VOL") + A(pnj.traditionDrainAttr)
      : ["Mage hermétique", "Chaman"].includes(pnj.special)
        ? A("VOL") + A("LOG") // fallback anciens PNJ sans tradition
        : null;
    // Résistance au Technodrain (T2) : Résonance + Volonté (p.252), même
    // patron que drainResist ci-dessus — RES n'existe que sur un
    // Technomancien (attrs.RES posé en génération, cf. ligne ~2634).
    pnj.technoDrainResist =
      pnj.special === "Technomancien" ? A("RES") + A("VOL") : null;
    const armure = pnj.armure || 0;
    pnj.defense = A("REA") + A("INT");
    pnj.damageResist = A("CON") + armure;
    pnj.composure = A("VOL") + A("CHA");
    pnj.judgeIntentions = A("INT") + A("CHA");
    pnj.memory = A("LOG") + A("VOL");
    // Soulever / porter : la Force de ce qui agit — un cybermembre désigné
    // par le meneur (`membreActif`, p.458) prête la sienne, le corps sinon.
    const forAgit = this.limbAttr(pnj, "FOR");
    pnj.liftCarry = (forAgit ? forAgit.value : A("FOR")) + A("CON");
    pnj.surprise = A("REA") + A("INT");
    return pnj;
  },
};

// Pont couche 3 (migration modules ES) — retiré en fin de migration.
window.EditionSR5 = EditionSR5;
