"use strict";

/* ============================================================
   APP — Bootstrap, routing, sélecteur d'édition
   ============================================================ */
import { DiceLog } from "./widgets/dice/dicelog.js";
import { DicePanel } from "./widgets/dice/dicepanel.js";
import { CardPeek } from "./widgets/card/cardpeek.js";
import { CardRenderer } from "./widgets/card/cardrenderer.js";
import { ContextSelector } from "./widgets/journal/contextselector.js";
import { ConvokePicker } from "./widgets/kit/convokepicker.js";
import { Dialog } from "./widgets/kit/dialog.js";
import { DossierBar } from "./widgets/journal/dossierbar.js";
import { Dossiers } from "./widgets/journal/dossiers.js";
import { Encounter } from "./controllers/encounter.js";
import { FocusTrap } from "./widgets/kit/focustrap.js";
import { ListSheet } from "./widgets/kit/listsheet.js";
import { Nudge } from "./widgets/tour/nudge.js";
import { Install } from "./controllers/install.js";
import { Offline } from "./controllers/offline.js";
import { Onglets } from "./controllers/onglets.js";
import { Storage } from "./core/storage.js";

export const App = {
  /** Version applicative (semver) — axe distinct du `schemaVersion` de
      Storage (qui versionne les données) : celui-ci versionne la RELEASE.
      Lisible en console pour le support ; future base de la révision « Quoi
      de neuf » (chantier V9). Voir CONTRIBUTING.md § Versionner les schémas. */
  VERSION: "1.255.0",

  edition: "none",
  editionModule: null,

  /* ============================================================
     CONTEXT — vérité unique « où suis-je ? » (doctrine
     Campagne › Run › Scène). Pointeur édition-scopé PERSISTÉ :
     { dossier, scene }. Les trois échelles (campagne/run/scène) se
     DÉRIVENT à la demande de la chaîne de parents Dossiers + du
     `kind` (trail()) ; jamais stockées séparément → aucune
     divergence possible.

     Adaptateur progressif : cette source unique s'ajoute
     AU-DESSUS des pointeurs existants (`DossierBar.current`,
     `Encounter.activeDossierId`), qui restent lus tels quels par le
     code en place ; seules les surfaces neuves (fil d'Ariane,
     sélecteur, perche « Reprendre ») liront ici. Rien à
     migrer dans `storage.js` : clé neuve « context », pas de
     `SCHEMA_VERSION`. */
  context: {
    _KEY: "context",
    dossier: null, // id du dossier en focus (null = « Tout »)
    scene: null, // id du dossier `run` dont la scène est vivante (null hors scène)

    /** Boot : relit le contexte persisté de l'édition courante, purge les
        ids devenus orphelins (dossier supprimé, ou id d'une autre édition —
        le contexte est édition-scopé comme Dossiers/Encounter/Notebooks),
        aligne le dossier en focus sur `DossierBar`, et RÉHYDRATE le pointeur
        volatil `Encounter.activeDossierId` depuis `scene`. C'est cette
        réhydratation qui fait « survivre la scène au rechargement » (la
        scène elle-même vit déjà dans `encounter_current`).
        Appelé après Dossiers + Encounter chargés. */
    load() {
      const saved = Storage.get(this._KEY, {}) || {};
      this.dossier = Dossiers.has(saved.dossier) ? saved.dossier : null;
      // La scène « vit » tant que son dossier run existe encore ; sa fermeture
      // (stash) a déjà remis `scene` à null via setScene, donc un id présent
      // signifie une rencontre effectivement ouverte au moment du reload.
      this.scene = Dossiers.has(saved.scene) ? saved.scene : null;
      // Aligne SYSTÉMATIQUEMENT les pointeurs historiques sur cette vérité
      // unique — y compris pour EFFACER un reliquat d'une autre édition (le
      // contexte est édition-scopé, ces pointeurs sont mémoire de module et
      // collants d'une édition à l'autre). `activeDossierId` réhydraté ici fait
      // survivre la scène au reload ; on écrit `current` + on
      // ré-applique la destination sans `notify()` (le panneau sera rendu frais
      // par `showPanel`, éviter la propagation à mi-bascule d'édition).
      Encounter.activeDossierId = this.scene;
      DossierBar.current = this.dossier || "all";
      DossierBar._applyCurrent();
      this._save();
    },
    _save() {
      Storage.set(this._KEY, { dossier: this.dossier, scene: this.scene });
      this.render(); // le fil d'Ariane reflète tout changement de contexte
    },

    /** Pose le dossier en focus (appelé par `DossierBar.select`). `"all"` → null. */
    setDossier(id) {
      const next = id && id !== "all" ? id : null;
      if (next === this.dossier) return;
      this.dossier = next;
      this._save();
    },

    /** Pose (ou retire, `null`) la scène vivante (appelé par
        `Encounter.restore`/`stash`, en miroir de `activeDossierId`). */
    setScene(id) {
      const next = id || null;
      if (next === this.scene) return;
      this.scene = next;
      this._save();
      // Rouvre le budget « 1 conseil neuf par scène ». L'écran des joueurs n'en
      // est plus un : il recouvrait la scène, il vit dans son menu ⋯.
      if (next) Nudge.enterScene();
    },

    /** Un autre onglet a changé de scène : elle est commune, le dossier en focus
        ne l'est pas. N'écrit rien (cf. `Onglets`). */
    suivreScene() {
      const id = (Storage.get(this._KEY, {}) || {}).scene;
      this.scene = Dossiers.has(id) ? id : null;
      Encounter.activeDossierId = this.scene;
      this.render();
    },

    /** Fil d'Ariane : chaîne d'échelles de la racine au dossier en focus,
        taguée par `kind`, suivie de la scène vivante si présente. Dérivé à la
        demande, jamais stocké. Consommé par le fil d'Ariane (locator) et le sélecteur
        (sélecteur). Renvoie `[{ scale, id, name, live? }]`,
        `scale ∈ campaign|run|folder|scene`. */
    trail() {
      const out = [];
      const chain = [];
      let node = this.dossier ? Dossiers.get(this.dossier) : null;
      let guard = 0;
      while (node && guard++ < 50) {
        chain.unshift(node);
        node = node.parentId != null ? Dossiers.get(node.parentId) : null;
      }
      for (const d of chain) {
        // A2b — seul le TYPÉ est de la timeline : un dossier non typé dans la
        // chaîne (rangement du Monde) ne produit aucun segment de fil d'Ariane.
        const scale = d.kind === "campaign" ? "campaign" : d.kind === "run" ? "run" : null;
        if (scale) out.push({ scale, id: d.id, name: d.name });
      }
      // Scène affichée seulement si son run existe encore (un run supprimé
      // sans rangement laisserait un id de scène orphelin — pas de chip
      // « En cours » fantôme ; la persistance se purge au prochain load()).
      const s = this.scene ? Dossiers.get(this.scene) : null;
      if (s) out.push({ scale: "scene", id: this.scene, name: s.name, live: true });
      return out;
    },

    /** Fil d'Ariane : rend `trail()` dans la topbar (`#topbar-locator`).
        Chips cliquables : une échelle dossier remet le focus dessus (hub) ; la
        scène vivante rouvre le tracker (`● En cours`). Vide → innerHTML vide,
        masqué par CSS (`:empty`). Appelé à chaque changement de contexte
        (_save) et à chaque re-rendu de la barre de dossiers (renames/removes). */
    render() {
      const el = document.getElementById("topbar-locator");
      if (!el) return;
      const trail = this.trail();
      // La rangée s'affiche dès qu'un contexte est en focus OU qu'un dossier
      // existe (le sélecteur a alors une cible) ; sinon masquée (:empty).
      const hasDossiers =
        typeof Dossiers !== "undefined" &&
        Dossiers.list().some((d) => ["campaign", "run", "scene"].includes(d.kind));
      if (!trail.length && !hasDossiers) {
        el.innerHTML = "";
        return;
      }
      const esc = CardRenderer._esc;
      const ICON = { campaign: "❖", run: "◆", folder: "▸" };
      // Le dernier dossier du fil = où l'on EST : il se comprime en dernier.
      const here = trail.filter((s) => s.scale !== "scene").pop();
      const crumbHtml = (seg) =>
        seg.scale === "scene"
          ? `<button type="button" class="tb-crumb tb-crumb-scene is-live" data-action="crumb-scene" title="Reprendre la scène en cours : ${esc(seg.name)}"><span class="tb-crumb-live" aria-hidden="true"></span>En cours</button>`
          : `<button type="button" class="tb-crumb${seg === here ? " is-here" : ""}" data-action="crumb-open" data-id="${seg.id}" title="Aller à « ${esc(seg.name)} »"><span class="tb-crumb-icon" aria-hidden="true">${ICON[seg.scale] || "▸"}</span><span class="tb-crumb-name">${esc(seg.name)}</span></button>`;
      // Loi 5 : un fil d'Ariane qui se coupe en silence ment sur sa seule
      // fonction. Au-delà de LOCATOR_MAX maillons (donnée : profondeur du
      // chemin, jamais la largeur d'écran), on replie les intermédiaires
      // derrière un `…` visible plutôt que de les laisser défiler hors champ —
      // racine (orientation) + les 2 derniers (parent immédiat + position
      // courante) restent toujours affichés. Le `…` réutilise `ctx-open`
      // (même sélecteur que le déclencheur « Contexte », qui liste tout) :
      // aucun 2e mécanisme de navigation.
      const LOCATOR_MAX = 3;
      let segs = trail;
      let collapsedCount = 0;
      if (trail.length > LOCATOR_MAX) {
        collapsedCount = trail.length - 3;
        segs = [trail[0], null, trail[trail.length - 2], trail[trail.length - 1]];
      }
      // Entrée GLOBALE du sélecteur de contexte en tête du fil d'Ariane :
      // « où suis-je » (chips) + « aller ailleurs » (sélecteur) dans la même
      // rangée, comme la doctrine les veut indissociables.
      const parts = [ContextSelector.triggerHtml("Contexte")];
      for (const seg of segs) {
        parts.push(
          seg
            ? crumbHtml(seg)
            : `<button type="button" class="tb-crumb" data-action="ctx-open" title="${collapsedCount} étape${collapsedCount > 1 ? "s" : ""} intermédiaire${collapsedCount > 1 ? "s" : ""} masquée${collapsedCount > 1 ? "s" : ""} — voir tout">…</button>`,
        );
      }
      const sep = '<span class="tb-crumb-sep" aria-hidden="true">›</span>';
      // Séparateur après le déclencheur seulement s'il y a un chemin à afficher.
      el.innerHTML = parts[0] + (trail.length ? sep + parts.slice(1).join(sep) : "");
    },
  },

  /** Contenu des panels d'accueil par édition */
  welcomeContent: {
    sr5: {
      title: "Shadowrun 5e édition",
      body: `
        <h2>Shadow Herds — Shadowrun 5e</h2>
        <p>Gestionnaire de PNJ pour <strong>Shadowrun 5e édition</strong>, calibré sur le LdB SR5 (p.68–396).</p>
        <ul>
          <li><strong>Ombres portées</strong> — Bibliothèque de PNJ sauvegardés, organisés en groupes. Sidebar de navigation à gauche.</li>
          <li><strong>Générateur PNJ</strong> — 48 professions, 5 métatypes, 8 attributs, Limites (Physique / Mental / Social), compétences tirées dans un pool, équipement authentique du livre.</li>
          <li><strong>Contacts</strong> — 24 types de contacts avec Influence (1–12) et Loyauté (1–6), lieux, traits de personnalité, champ Notes et groupes.</li>
          <li><strong>Matrice</strong> — Serveurs (indice 1–12, attributs ASDF), 14 types de CI (p.248–251), tracker d'intrusion avec Score de Surveillance (+2D6/15 min, convergence à 40) et marks, spider lié.</li>
          <li><strong>Run</strong> — Ébauche de scénario : type de mission, client, lieu, complication, objectif secondaire, paiement.</li>
        </ul>
        <p>Les PNJ SR5 incluent les <strong>huit attributs</strong>, les <strong>trois Limites naturelles</strong>, l'Essence, deux moniteurs séparés (physique et étourdissement), initiative et résistance au Drain pour les Éveillés. Profils calibrés sur les six niveaux de Professionnalisme.</p>`,
    },
    sr6: {
      title: "Shadowrun 6e édition",
      body: `
        <h2>Shadow Herds — Shadowrun 6e</h2>
        <p>Gestionnaire de PNJ pour <strong>Shadowrun 6e édition</strong>, calibré sur le LdB SR6, Feu Nourri et le Compagnon du Sixième Monde (BBE).</p>
        <ul>
          <li><strong>Ombres portées</strong> — Bibliothèque de PNJ sauvegardés, organisés en groupes. Sidebar de navigation à gauche.</li>
          <li><strong>Générateur PNJ</strong> — 50+ professions, 5 métatypes + 19 métavariantes (Compagnon), Score Défensif, Potentiel d'Actions, Moniteur d'état unique, compétences SR6 regroupées, weapons avec Scores Offensifs (Feu Nourri).</li>
          <li><strong>Contacts</strong> — 24 types de contacts avec Influence et Loyauté, lieux, traits, champ Notes et groupes.</li>
          <li><strong>Matrice</strong> — Serveurs (indice 1–12, attributs ASDF), 13 types de CI (p.188–189), tracker d'intrusion avec Score de Surveillance (accès illégaux maintenus +1/+3 par round, convergence à 40), spider lié.</li>
          <li><strong>Run</strong> — Ébauche de scénario orientée SR6 : factions, lieux nommés de Seattle, complications.</li>
        </ul>
        <p>Les PNJ SR6 utilisent le <strong>Score Défensif (SD)</strong>, le <strong>Potentiel d'Actions (PA)</strong> et un <strong>Moniteur d'état unique</strong>. Professionnalisme 0–10 calé sur les 20 PNJ de référence du livre (p.212–220). Les métavariantes couvrent Hobgobelin, Oni, Ogre, Satyre, Cyclope, Fomori, Géant, Minotaure, Nocturna, Wakyambi, Dalakitnon, Dryade, Xapiri thëpë, Nartaki, Valkyrie, Duende, Gnome, Hanuman, Koborokuru et Menehune.</p>`,
    },
    anarchy2: {
      title: "Shadowrun Anarchy 2e édition",
      body: `
        <h2>Shadow Herds — Anarchy 2e</h2>
        <p>Gestionnaire de PNJ pour <strong>Shadowrun : Anarchy 2e édition</strong>, calibré sur le LdB SRA 2.0 (p.244–257).</p>
        <ul>
          <li><strong>Ombres portées</strong> — Bibliothèque de PNJ sauvegardés, organisés en groupes. Sidebar de navigation à gauche.</li>
          <li><strong>Générateur PNJ</strong> — 25 statBlocks officiels du livre : Ganger, Ganger d'élite, Ganger éveillé, Ganger adepte, Ganger decker, Go-ganger, Agent de sécurité, Officier de sécurité, Mage / Decker / Adepte / Rigger de sécurité, versions élite, Médecin de combat, Militaire, Commando, Johnson, Employé corpo, Enquêteur, Cadre corpo, Coyote. Cinq attributs (FOR / AGI / VOL / LOG / CHA), compétences avec réserve de dès et RR, armes avec VD par métatype, atouts fixes et au choix, seuils de blessures.</li>
          <li><strong>Contacts</strong> — 30 types de contacts, avec level (0–6), domaine de Réseau, coût en ¥, champ Notes et groupes.</li>
          <li><strong>Matrice</strong> — Serveurs (indice 2–7, +1 sécurité physique, p.222), 7 types de glaces à succès fixes (p.223), tracker d'intrusion (une glace par tour, moniteurs 2L/1G/1I), surveillance du DIEU (complications, p.218), spider lié.</li>
          <li><strong>Run</strong> — Ébauche de scénario : types de missions courts, clients, lieux.</li>
        </ul>
        <p>Les PNJ Anarchy incluent les <strong>variantes métatype</strong> sur chaque attribut, arme et threshold de blessure, les <strong>edges au choix</strong>, et la distinction <strong>Éveillé / Adepte</strong> et les spells.</p>`,
    },
    anarchy1: {
      title: "Shadowrun Anarchy 1re édition",
      body: `
        <h2>Shadow Herds — Anarchy 1re</h2>
        <p>Gestionnaire de PNJ pour <strong>Shadowrun : Anarchy (1re édition)</strong>, calibré sur le livre de base (<em>sran_01</em>) et Anarchistes (<em>sran_03</em>).</p>
        <ul>
          <li><strong>Ombres portées</strong> — Bibliothèque de PNJ sauvegardés, organisés en groupes. Sidebar de navigation à gauche.</li>
          <li><strong>Générateur PNJ</strong> — 21 archétypes officiels du livre (gangers typique / troll / éveillé / decker / rigger, go-ganger, employés et cadres corpo, agents et officiers de sécurité ou police, versions Forces d'élite, soldats, M. Johnson). Six attributs (FOR / AGI / VOL / LOG / CHA / Chance), deux moniteurs Physique/Étourdissement, score de Défense, compétences en pool indice + attribut, VD imprimées, Atouts fixes et au choix, sorts pour les Éveillés, esprits mentors, métavariantes (Anarchistes).</li>
          <li><strong>Contacts</strong> — Contacts avec Influence et Loyauté, métatype, lieux, traits, champ Notes et groupes.</li>
          <li><strong>Matrice</strong> — Serveurs à pool de défense (4–12 dés, +2 en sécurité physique), 9 types de GLACE à jets de dés (cybercombat Hacking + LOG vs LOG + Firewall, dégâts (LOG/2)E), tracker d'intrusion, spider lié.</li>
          <li><strong>Run</strong> — Ébauche de scénario : factions, lieux, complications.</li>
        </ul>
        <p>Les PNJ Anarchy 1re incluent les <strong>variantes métatype</strong>, la <strong>Chance</strong> (seconde chance sur les échecs), les <strong>esprits</strong> (6 types × 3 puissances) et les créatures du bestiaire (combat narratif, sans initiative chiffrée).</p>`,
    },
  },

  /** Registre des modules d'édition.

      ⚠ `typeof` obligatoire : les assets d'édition sont chargés À LA DEMANDE
      (`_loadEditionAssets`), donc seule l'édition COURANTE est en mémoire.
      Une référence nue à `EditionSR5` depuis une session SR6 ne rendait pas
      `null` — elle levait une `ReferenceError` brute, qui remontait jusqu'à
      l'appelant sous une pile illisible. Un module non chargé se lit
      désormais comme un module inconnu : `null`. */
  _modules: {
    sr5: () => (typeof EditionSR5 !== "undefined" ? EditionSR5 : null),
    sr6: () => (typeof EditionSR6 !== "undefined" ? EditionSR6 : null),
    anarchy2: () => (typeof EditionAnarchy2 !== "undefined" ? EditionAnarchy2 : null),
    anarchy1: () => (typeof EditionAnarchy1 !== "undefined" ? EditionAnarchy1 : null),
  },

  getEditionModule(ed) {
    return this._modules[ed] ? this._modules[ed]() : null;
  },

  /** Ce module est-il utilisable MAINTENANT ? Sert aux surfaces qui affichent
      des fiches persistées : une fiche d'une autre édition ne se rend pas. */
  isEditionLoaded(ed) {
    return !!this.getEditionModule(ed);
  },

  /* ---- Chargement conditionnel des assets d'édition ----
     L'écran de choix n'a besoin d'aucun module d'édition ni du gros catalogue
     de créatures : on les charge à la sélection, avant selectEdition (qui
     appelle buildForms → Creatures). Retire ~280 Ko d'éditions + 238 Ko de
     créatures + 3 thèmes inutiles du chargement initial. */
  _loadedAssets: new Set(),
  _EDITION_CSS: {
    sr5: "css/theme-sr5.css",
    sr6: "css/theme-sr6.css",
    anarchy2: "css/theme-anarchy.css",
    anarchy1: "css/theme-anarchy1.css",
  },
  _EDITION_JS: {
    sr5: [
      "js/editions/sr5.js",
      "js/editions/sr5.creation.js",
      "js/editions/sr5.lifemodules.js",
      "js/editions/sr5.foundry.js",
      "js/editions/sr5.print.js",
    ],
    sr6: [
      "js/editions/sr6.js",
      "js/editions/sr6.creation.js",
      "js/editions/sr6.lifemodules.js",
      "js/editions/sr6.foundry.js",
      "js/editions/sr6.print.js",
    ],
    anarchy2: [
      "js/editions/anarchy2.js",
      "js/editions/anarchy2.creation.js",
      "js/editions/anarchy2.foundry.js",
      "js/editions/anarchy2.print.js",
    ],
    anarchy1: [
      "js/editions/anarchy1.js",
      "js/editions/anarchy1.creation.js",
      "js/editions/anarchy1.print.js",
    ],
  },
  // Commun à toutes les éditions (catalogue de créatures, lu dès buildForms).
  _COMMON_JS: ["js/catalogs/creatures.js"],
  _loadCss(href) {
    if (!href || this._loadedAssets.has(href)) return;
    this._loadedAssets.add(href);
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    document.head.appendChild(l);
  },

  /** Thème d'ÉDITION : un seul actif à la fois, contrairement au reste des
      feuilles qui s'empilent sans se gêner.

      Sans ce retrait, changer d'édition laissait la feuille précédente en
      place, et les règles d'une édition continuaient de s'appliquer à la
      suivante. Le cas nuisible est Anarchy : `theme-anarchy.css` cible
      `[data-edition^="anarchy"]` — un PRÉFIXE, qui matche donc aussi
      `anarchy1` — sur ses 51 règles. À spécificité égale (0,1,0) c'est
      l'ORDRE DE SOURCE qui tranche, donc l'ordre des clics du meneur :
      choisir Anarchy 1, aller voir Anarchy 2, puis revenir suffisait à
      repeindre Anarchy 1 avec la palette d'Anarchy 2 jusqu'au rechargement.
      Un style qui dépend de l'historique de navigation n'est pas un style.

      Le préfixe n'est PAS corrigé ici : 16 règles d'`theme-anarchy.css`
      (`.nav-btn`, `.narco-dot`, les badges de rang…) n'ont pas d'équivalent
      dans `theme-anarchy1.css`, et les rendre exactes changerait l'aspect
      d'Anarchy 1. Le retrait suffit et rend le rendu DÉTERMINISTE : il vaut
      exactement ce qu'une session fraîche affiche déjà, c'est-à-dire ce que la
      table `_EDITION_CSS` dit — une édition, une feuille. */
  _loadEditionCss(href) {
    for (const l of document.querySelectorAll("link[data-edition-theme]")) {
      if (l.getAttribute("href") === href) continue;
      this._loadedAssets.delete(l.getAttribute("href")); // rechargeable au retour
      l.remove();
    }
    if (!href) return;
    if (document.querySelector(`link[data-edition-theme][href="${href}"]`)) return;
    this._loadedAssets.add(href);
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    l.setAttribute("data-edition-theme", "");
    document.head.appendChild(l);
  },
  /** Injecte un module ES. `type="module"` est obligatoire : les fichiers
      chargés ici (éditions + créatures) ont des `import`/`export`, illégaux
      dans un script classique. Les modules sont dédupliqués par URL côté
      navigateur, `_loadedAssets` évite juste de recréer la balise. */
  _loadScript(src) {
    return new Promise((resolve, reject) => {
      if (this._loadedAssets.has(src)) return resolve();
      const s = document.createElement("script");
      s.type = "module";
      s.src = src;
      s.onload = () => {
        this._loadedAssets.add(src);
        resolve();
      };
      s.onerror = () => reject(new Error("Échec de chargement : " + src));
      document.head.appendChild(s);
    });
  },
  /** Charge (une seule fois) le thème + les scripts de l'édition. L'ordre des
      compagnons (.foundry/.print/.creation, qui greffent sur l'objet
      d'édition) n'est plus une question de séquence : chacun `import`e son
      édition, le graphe de modules garantit qu'elle existe. */
  async _loadEditionAssets(ed) {
    // Thème d'édition : chargé PAR REMPLACEMENT (cf. _loadEditionCss). Les
    // modules JS, eux, restent en place — un module ne cascade pas, en garder
    // deux ne peint rien de travers.
    this._loadEditionCss(this._EDITION_CSS[ed]);
    for (const src of [...this._COMMON_JS, ...(this._EDITION_JS[ed] || [])]) {
      await this._loadScript(src);
    }
  },

  /** Garantit que le module d'une édition (et ses compagnons .foundry/
      .creation) est chargé, sans changer l'édition active. Utilisé par
      FoundryImport pour détecter l'édition d'un fichier importé alors que
      seule l'édition active est en mémoire (chargement à la demande). */
  ensureEditionLoaded(ed) {
    return this._loadEditionAssets(ed);
  },

  /* ---- Sélection d'édition ---- */
  async selectEdition(ed) {
    await this._loadEditionAssets(ed);
    this.edition = ed;
    this.editionModule = this.getEditionModule(ed);

    Storage.init(ed);
    document.documentElement.setAttribute("data-edition", ed);
    document.getElementById("edition-screen").classList.add("hidden");
    document.getElementById("app").classList.add("visible");

    const badgeLabels = { sr5: "SR5", sr6: "SR6", anarchy2: "ANARCHY 2E", anarchy1: "ANARCHY 1RE" };
    document.getElementById("edition-badge").textContent =
      badgeLabels[ed] || ed;
    this._renderHelpLegend();

    Shadows.load();
    Characters.load();
    ContactsBook.load();
    RelationsStore.load(); // arêtes entité↔entité (liens contact…) de l'édition
    FactionStore.load(); // rosters transverses (factions) de l'édition
    ScenarioStore.load(); // trames scénaristiques (graphe de scènes…) de l'édition
    Servers.initPanel(); // charge + migre + câble la délégation serveur (#app)
    DossierBar.init(); // Dossiers chargés/synchronisés + destination courante
    Encounter.load();
    this.context.load(); // réhydrate { dossier, scene } + Encounter.activeDossierId
    DiceRoller.loadThreat();
    Gen.buildForms();
    Settings.render();

    // Récupère une éventuelle sauvegarde en ligne plus récente (silencieux,
    // non bloquant). Paquet multi-éditions : appelé une fois suffit, mais
    // ré-appeler à chaque changement d'édition est sans effet si rien n'a bougé.
    Sync.pullOnLoad();

    // Lire le panel depuis l'URL si disponible, sinon la maison « Jouer »
    // (VIS-8 étape 1 : le poste de séance devient l'atterrissage par défaut ;
    // le hash reste souverain, et le 1er lancement est piloté par la visite
    // d'orientation qui navigue elle-même — le défaut ne touche que les
    // revenants). État vide de Jouer pédagogique depuis VIS-3, pas un mur.
    const hashPanel = this._panelFromHash();
    this.showPanel(hashPanel || "play", { updateHash: !hashPanel });

    // Première présentation de la barre du haut : une
    // seule fois, jamais répétée (Onboarding.dismiss pose le flag global).
    // Premier lancement (V9/G2) : orientation guidée qui mène au générateur ;
    // « Passer » définitif via tour_seen. Sinon, le coachmark topbar habituel.
    // Écran spectateur (#59) : kiosque lecture seule sur un 2e onglet/appareil.
    // La visite d'orientation NAVIGUE (1er pas panel:"shadows") et écraserait
    // le panneau + le hash — on saute tout l'onboarding MJ dans ce mode.
    // VIS-1 : maître on/off du co-MJ (réglage « Astuces du co-MJ »), coupé dans
    // le kiosque spectateur (aucun chrome MJ à commenter).
    Nudge.init({ enabled: hashPanel !== "spectateur" && Settings.getCoachTips() });
    if (hashPanel !== "spectateur") {
      if (Storage.getGlobal("tour_seen", false)) {
        Onboarding.maybeShow();
      } else {
        Tour.start("orientation", {
          onEnd: () => {
            Storage.setGlobal("tour_seen", true);
            Storage.setGlobal("tour_seen_version", App.VERSION); // base « Quoi de neuf »
            Tour.refreshBadge();
          },
        });
      }
    }
    Tour.refreshBadge(); // badge « Quoi de neuf » (+ migration douce de la base)
  },

  /* ---- D1 : sheet mobile « Plus » (Contacts/Serveurs/Run/Paramètres) ---- */
  _moreReleaseTrap: null,
  openMore() {
    const overlay = document.getElementById("more-sheet-overlay");
    if (!overlay) return;
    overlay.classList.add("open");
    // D7 : déjà aria-modal="true" (même famille que #dice-sheet-overlay,
    // gabarit CSS partagé) — piégé juste après .open, puis focus sur le
    // premier bouton de panneau (aucune croix de fermeture dans ce gabarit,
    // même choix que dicepanel.js).
    this._moreReleaseTrap = FocusTrap.activate(overlay);
    overlay.querySelector("#more-sheet .bnav-btn")?.focus();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => overlay.classList.add("show")),
    );
  },
  closeMore() {
    const overlay = document.getElementById("more-sheet-overlay");
    if (!overlay || !overlay.classList.contains("open")) return;
    overlay.classList.remove("show");
    setTimeout(() => overlay.classList.remove("open"), 220);
    if (this._moreReleaseTrap) {
      this._moreReleaseTrap();
      this._moreReleaseTrap = null;
    }
  },

  /* ---- Navigation entre panels ---- */
  showPanel(name, { updateHash = true } = {}) {
    // L'accueil a été retiré : compat des anciens hash.
    if (name === "welcome") name = "shadows";

    document
      .querySelectorAll(".panel")
      .forEach((p) => p.classList.remove("active"));
    document
      .querySelectorAll(".nav-btn, .bnav-btn")
      .forEach((b) => b.classList.remove("active"));
    this.closeMore();
    ListSheet.close();
    // Un popover ancré à un panneau ne lui survit pas (D4, CODIR 2026-09-04) —
    // même réflexe que son `resize`.
    ConvokePicker.close();
    Offline.recheck(); // annonce de version retenue pendant une scène

    const panel = document.getElementById(`panel-${name}`);
    if (panel) panel.classList.add("active");
    document
      .querySelectorAll(
        `.nav-btn[data-panel="${name}"], .bnav-btn[data-panel="${name}"]`,
      )
      .forEach((b) => b.classList.add("active"));

    // Écran spectateur (#59) : masque le chrome MJ (topbar/sidebar/bottom-nav,
    // cf. foundation.css [data-mode="spectateur"]) — jamais pour les autres panels.
    if (name === "spectateur") document.documentElement.setAttribute("data-mode", "spectateur");
    else {
      document.documentElement.removeAttribute("data-mode");
      if (typeof SpectatorView !== "undefined") SpectatorView.leave();
    }

    // Sur mobile, chaque panel repart du haut (un seul contexte de scroll)
    const content = document.getElementById("content");
    if (content) content.scrollTop = 0;

    // Mise à jour du hash URL
    if (updateHash && this.edition !== "none") {
      history.replaceState(null, "", `#${this.edition}/${name}`);
    }

    switch (name) {
      case "shadows":
        Hub.initPanel();
        break;
      case "characters":
        Characters.initPanel();
        break;
      case "generator":
        // A4-bis.3a (§4.1) : plus de barre « Dossier cible » — le PNJ généré
        // rejoint le Monde (bibliothèque), sans rangement de dossier.
        Gen.initPanel(); // un tirage a pu entrer depuis un topos ou une scène
        break;
      case "contacts":
        ContactsBook.initGenPanel();
        break;
      case "matrix":
        Servers.initGenPanel();
        break;
      case "run":
        // P2 : plus de colonne de dossiers sur cet écran (elle ne filtrait rien
        // et doublait celle de Personnages) — donc plus rien à monter ni à rendre.
        RunGen.initPanel();
        break;
      case "play":
        Play.initPanel(); // colonne Campagne › Run › Scène
        break;
      case "trames":
        ScenarioGraph.initPanel(); // atelier de trame (promu de modale en panneau)
        break;
      case "settings":
        Settings.render();
        break;
      case "spectateur":
        SpectatorView.initPanel();
        break;
    }
  },

  /* ---- Lit le panel depuis le hash courant ---- */
  _panelFromHash() {
    const hash = window.location.hash.slice(1); // retire le #
    const panels = [
      "welcome",
      "shadows",
      "characters",
      "generator",
      "contacts",
      "matrix",
      "run",
      "play",
      "trames",
      "settings",
      "spectateur",
    ];
    const parts = hash.split("/");
    if (parts.length === 2 && parts[1] && panels.includes(parts[1]))
      return parts[1];
    return null;
  },

  /* ---- Lit l'édition depuis le hash courant ---- */
  _editionFromHash() {
    const hash = window.location.hash.slice(1);
    const parts = hash.split("/");
    const editions = ["sr5", "sr6", "anarchy2", "anarchy1"];
    if (parts.length >= 1 && editions.includes(parts[0])) return parts[0];
    return null;
  },

  /* ---- Ouvrir le présent : « Scène » REPREND ce qui existe, elle n'ATTACHE jamais ----
     Sans scène ouverte mais avec un run en focus (ou une scène / un sous-dossier
     d'un run) dont la rencontre est RANGÉE, cette porte la rouvre : c'est une
     reprise, le MJ retrouve son round et son effectif.

     ⚠ Elle ne fait rien d'autre. La version d'origine redirigeait dès qu'un run
     était en focus, y compris quand ce run n'avait AUCUNE scène rangée : le MJ
     qui garde un run en contexte d'une séance à l'autre — le cas normal — et qui
     voulait juste lancer une baston, une poursuite ou une intrusion sans rapport
     se retrouvait attaché à ce run sans l'avoir demandé. Le garde de `restore`
     protège la donnée (il demande avant d'écraser une scène peuplée) mais pas
     l'INTENTION : sur un tracker vide, l'attachement était silencieux.

     La scène LIBRE (`activeDossierId === null`) est un mode de jeu de plein droit,
     pas un régime à résorber — cf. `encounter.js` § « Rencontre persistante ».
     ATTACHER reste le verbe de Jouer (« ▶ Lancer la scène », le menu ⋯ d'un
     dossier, la carte de topos) : c'est le passage avant → présent, à sa place.

     Une seule porte pour la nav, la topbar, la sidebar, le hub, la bottom-nav
     et la touche c. */
  openCombat() {
    const focus = this.context.dossier;
    const run = !Encounter.activeDossierId && focus ? Dossiers.runOf(focus) : null;
    if (!run) return void Encounter.open();
    // La scène en contexte si elle est rangée, sinon celle que vise son run.
    const cible =
      Encounter.sceneStatus(focus) === "stashed"
        ? { id: focus, status: "stashed" }
        : Encounter.sceneTarget(run);
    if (cible.status !== "stashed") return void Encounter.open();
    DossierBar.openRencontre(cible.id).then((ok) => {
      if (!ok) Encounter.open();
    });
  },

  /* ---- Retour à la maison « Jouer » (tap sur le logo, surtout mobile) ---- */
  goHome() {
    if (this.edition !== "none") this.showPanel("play"); // VIS-8 étape 1
  },

  /* ---- Aide raccourcis clavier ---- */
  toggleCheatsheet(force) {
    const el = document.getElementById("shortcuts-overlay");
    if (!el) return;
    const show = force !== undefined ? force : !el.classList.contains("open");
    el.classList.toggle("open", show);
    // #50 : la ligne « Réserve de Menace » n'a de sens que là où le raccourci
    // agit (Anarchy 1re — AUD-8 : pas Anarchy 2.0) — gardée par le flag
    // d'API, pas de branche d'édition.
    if (show) {
      const mrow = document.getElementById("cheat-menace");
      if (mrow) mrow.hidden = !(this.editionModule && this.editionModule.usesThreatReserve);
    }
  },

  /** Légende des symboles de l'Aide (?), sensible à l'édition : la légende
      était figée « (SR5) » quelle que soit
      l'édition active — trompeur, pas juste démodé (« PA » change de sens
      entre SR5 et SR6, cf. js/editions/sr6.js). Lit editionModule.helpLegend
      (données déclarées dans js/editions/*), aucune branche d'édition ici. */
  _renderHelpLegend() {
    const label = document.getElementById("help-legend-label");
    const list = document.getElementById("help-legend-list");
    if (!label || !list) return;
    const entries = (this.editionModule && this.editionModule.helpLegend) || [];
    label.textContent = `Légende des symboles${this.editionModule ? " — " + this.editionModule.label : ""}`;
    const row = (e) => `<div class="cluster shortcut-row"><span class="cluster shortcut-keys">${e.keys}</span><span>${e.html}</span></div>`;
    // Section commune trans-édition des glyphes du cockpit de combat, à la
    // suite de la légende d'édition. Possédée par le cockpit (EncounterRenderer,
    // couche 4 — appel descendant direct), pas dupliquée dans les 4 helpLegend.
    const cockpit = EncounterRenderer.cockpitLegend();
    list.innerHTML =
      entries.map(row).join("") +
      (cockpit.length ? `<div class="shortcut-subhead">Cockpit de combat</div>` + cockpit.map(row).join("") : "");
  },

  /* ---- Changer d'édition ---- */
  changeEdition() {
    // Rassure au moment précis du changement : le
    // cloisonnement des données par édition (storage.js) surprend sans
    // annonce — deux paniques et une perte de données réelles dans l'étude
    // terrain venaient de là, pas d'un bug.
    const badgeLabels = { sr5: "SR5", sr6: "SR6", anarchy2: "Anarchy 2", anarchy1: "Anarchy 1" };
    const label = badgeLabels[this.edition] || this.edition;
    toast(`Chaque édition a sa propre bibliothèque — vos fiches ${label} vous attendent séparément.`, "info");

    Encounter.close();

    // Reset UI
    document.getElementById("app").classList.remove("visible");
    document.getElementById("edition-screen").classList.remove("hidden");
    document.documentElement.setAttribute("data-edition", "none");

    // Reset état
    this.edition = "none";
    this.editionModule = null;

    Gen.vider();
  },
};

/* ---- P2 : registre d'actions clavier — 1 touche = 1 data-action déjà
   nommé, aucune logique métier dupliquée ici. ---- */
const SHORTCUT_PANELS = {
  1: "shadows",
  2: "characters",
  3: "generator",
  4: "contacts",
  5: "matrix",
  6: "run", // Topos : plus d'entrée de nav (P1), mais la porte reste ouverte
  7: "settings",
  8: "play", // Jouer (8 pour ne pas décaler la mémoire des touches 1-7)
};

/* ============================================================
   INIT au chargement du DOM
   ============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  Storage.runMigrations();
  Onglets.init(); // un autre onglet a écrit : relire ici
  Sync.init(); // branche l'écoute des écritures (push auto si activé)
  // Utils (couche 1) ne référence jamais App directement — c'est App
  // qui lui injecte le résolveur, une seule fois au démarrage.
  Utils.init({ resolveEditionModule: (ed) => App.getEditionModule(ed) });
  // Persiste + re-rend une fiche modifiée par un jet (dés, Drain…). Partagé
  // par DiceRoller et MagicAction pour ne pas diverger.
  const onPnjChanged = (pnj) => {
    if (Shadows.data.all.some((p) => p.id === pnj.id)) Shadows.save();
    if (Servers.ownsPnj(pnj.id)) Servers.save();
    CardRenderer.refresh(pnj);
    // Vague D : un jet/Drain qui remplit un moniteur peut mettre un combattant
    // hors de combat ou déclencher son moral — rafraîchir le tracker s'il y est.
    if (typeof Encounter !== "undefined") Encounter.notifyPnjChanged(pnj);
  };
  DiceRoller.init({
    resolve: (id) => PnjLookup.find(id),
    getPrefs: () => Settings.getDicePrefs(),
    onPnjChanged,
    isZoneOpen: (pnj, zoneKey) => CardRenderer._zoneIsOpen(pnj, zoneKey),
    isAnarchy: () => !!(App.editionModule && App.editionModule.usesRiskPanel),
    // J3 (journal des jets) : round de la scène en cours, pour grouper le
    // journal par tour — seule App (couche 6) connaît Encounter (couche 5).
    currentTurn: () => (typeof Encounter !== "undefined" ? Encounter.currentTurn() : null),
    // F5c — le panneau pré-jet devient le PARCOURS D'ATTAQUE : taper une arme
    // ouvre un seul écran qui montre le mode de tir, les balles, le recul,
    // l'Atout et les greffons, et qui débite tout d'un coup. Seule App
    // (couche 6) connaît Encounter (couche 5), d'où ces deux ponts.
    attackContext: (pnj, weapon) =>
      typeof Encounter !== "undefined" ? Encounter.attackContext(pnj.id, weapon) : null,
    onAttack: (pnj, weapon, modeKey, graftKey) =>
      typeof Encounter !== "undefined"
        ? Encounter.resolveAttack(pnj.id, weapon, modeKey, graftKey)
        : "",
    // Recharger revient par un HOOK et non par `data-action="ammo-reload"` :
    // ce dispatch est délégué sur l'overlay du suivi de combat, alors que
    // `#preroll-panel` vit sur `document.body` — l'événement n'y remonterait
    // jamais. Jumeau d'`onAttack`, même raison de couche.
    reloadLabel: (pnj, arme) =>
      typeof Encounter !== "undefined" ? Encounter.reloadLabel(pnj.id, arme) : "",
    onReload: (pnj, arme) => {
      if (typeof Encounter !== "undefined") Encounter.reloadWeapon(pnj.id, arme.key);
    },
    // La RÉSERVE d'Atout de la scène, quand la scène la tient (SR6). Sans ces
    // deux ponts, le panneau dépensait l'ATTRIBUT du PNJ pendant que les
    // actions d'Atout dépensaient la réserve du combattant : deux comptes pour
    // une seule ressource. `null` → le PNJ n'est pas en scène (ou l'édition
    // range sa ressource sur la fiche) et l'attribut redevient la source.
    // Recul : la crosse pliable et la remise à zéro manuelle. Deux gestes que
    // le livre laisse au MJ et qui avaient perdu leur surface avec la rangée
    // de munitions ; le panneau est le seul endroit où le badge ↯ se lit.
    onRecoilStock: (pnj) => {
      if (typeof Encounter !== "undefined") Encounter.toggleRecoilStock(pnj.id);
    },
    onRecoilReset: (pnj) => {
      if (typeof Encounter !== "undefined") Encounter.resetRecoil(pnj.id);
    },
    // Cumul d'Ajuster (+dés, +Précision) : un fait de scène, comme l'Atout.
    aimBonus: (pnj) => (typeof Encounter !== "undefined" ? Encounter.aimBonus(pnj.id) : null),
    sceneEdge: (pnj) => (typeof Encounter !== "undefined" ? Encounter.sceneEdge(pnj.id) : null),
    adjustSceneEdge: (pnj, delta) => {
      if (typeof Encounter !== "undefined") Encounter.adjustEdge(pnj.id, delta);
    },
    // Jumelle Anarchy 2.0 de la paire ci-dessus : les Points d'Anarchy sont
    // une ressource DE SCÈNE (c.anarchyPoints), comme l'Atout SR6. Même pont
    // de couche, seule App connaissant DiceRoller et Encounter à la fois.
    sceneAnarchy: (pnjId) => (typeof Encounter !== "undefined" ? Encounter.sceneAnarchy(pnjId) : null),
    adjustSceneAnarchy: (pnjId, delta) => {
      if (typeof Encounter !== "undefined") Encounter.adjustAnarchyPoints(pnjId, delta);
    },
    // Les 45 actions d'Atout SANS HÔTE (§ plan d'exécution, item 3) : leur
    // place est le panneau pré-jet, à côté de « Prendre un risque ». Même
    // pont de couche que les greffons d'attaque ci-dessus — seule App
    // connaît à la fois DiceRoller et Encounter.
    edgeActionsFor: (pnj) =>
      typeof Encounter !== "undefined" ? Encounter.edgeActionsWithoutHost(pnj.id) : [],
    onEdgeAction: (pnj, key) => {
      if (typeof Encounter !== "undefined") Encounter.useEdgeAction(pnj.id, key);
    },
  });
  MagicAction.init({ onPnjChanged });
  ContentModal.bindDelegation();
  CardDelegation.bindDelegation();
  CardMenu.bindDelegation();
  Breakdown.init({ resolve: (id) => PnjLookup.find(id) });
  ContactCreate.bindDelegation();
  ContactEdit.bindDelegation();
  SelectionMode.bindDelegation();
  RosterView.init();
  RosterView.bindDelegation();
  ReorderMode.bindDelegation();
  SidebarToggle.bindDelegation();
  CharGen.bindDelegation();
  Portrait.bindDelegation();
  Tour.init({ navigate: (p) => App.showPanel(p), version: App.VERSION });
  Install.init({ onChange: () => Settings.refreshInstall() });
  Offline.init({ version: App.VERSION, onChange: () => Settings.refreshOffline() });
  Mentions.wireAuto();

  // D6 : un `[data-action]` porté par un non-bouton (div/span) ne reçoit ni
  // focus ni Entrée/Espace — la délégation `click` juste en dessous ne le voit
  // jamais au clavier. Mesuré : 5 sites dans ce cas sur 96 `[data-action]`,
  // dont les 4 `.edition-card` de l'écran d'accueil — qui n'offrait AUCUN
  // élément focusable, donc aucune entrée clavier dans l'app. Ces 5 portent
  // maintenant `role="button" tabindex="0"` ; ce relais convertit Entrée/
  // Espace en clic. Borné à `role="button"` sur un élément NON nativement
  // focusable : un vrai `<button>` déclenche déjà `click` tout seul, le
  // relayer le doublerait.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest('[data-action][role="button"]');
    if (!el || /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
    e.preventDefault();
    el.click();
  });

  document.addEventListener("click", (e) => {
    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;
    switch (actionEl.dataset.action) {
      case "select-edition":
        App.selectEdition(actionEl.dataset.ed);
        break;
      case "go-home":
        App.goHome();
        break;
      case "change-edition":
        App.changeEdition();
        break;
      case "show-panel":
        App.showPanel(actionEl.dataset.panel);
        break;
      case "backup-export":
        Backup.export();
        break;
      case "print-sheets":
        PrintSheet.print();
        break;
      case "foundry-dossier":
        FoundryExport.exportDossier();
        break;
      case "foundry-import":
        FoundryImport.openImportDialog();
        break;
      case "backup-import":
        Backup.openImportDialog();
        break;
      case "contact-generate":
        ContactsBook.generate();
        break;
      case "encounter-open":
        App.openCombat();
        break;
      case "open-trames": // compat : atelier de trame — désormais un panneau
        this.showPanel("trames");
        break;
      case "chargen-open":
        CharGen.open();
        break;
      case "pj-quick-add":
        Characters.promptAddLight();
        break;
      case "set-active-team":
        Characters.toggleActiveTeam();
        break;
      case "chargen-close":
        CharGen.close();
        break;
      case "sidebar-next-turn":
        Encounter.nextTurn();
        break;
      case "toggle-shortcuts":
        App.closeMore(); // ouvert aussi depuis la feuille « Plus » au téléphone
        App.toggleCheatsheet();
        break;
      case "open-opposed":
        // Barre du haut (≥641) et feuille des dés (téléphone) : une action,
        // deux portes. La feuille se referme comme pour le journal.
        DicePanel.close();
        OpposedRoll.open();
        break;
      case "des-ouvrir":
        DicePanel.open();
        break;
      case "journal-ouvrir":
        DiceLog.open();
        break;
      case "ecran-joueurs":
        Settings.openSpectator();
        break;
      case "open-palette":
        Palette.open();
        break;
      case "open-more":
        App.openMore();
        break;
      case "shortcuts-close":
        App.toggleCheatsheet(false);
        break;
      case "tour-full":
        App.toggleCheatsheet(false);
        Tour.start("full");
        break;
      case "tour-whatsnew":
        App.toggleCheatsheet(false);
        Tour.openWhatsNew();
        break;
      case "crumb-open":
        // Une échelle du fil d'Ariane remet le focus sur son dossier
        // (le hub s'y filtre). `DossierBar.select` miroite vers App.context.
        DossierBar.select(actionEl.dataset.id);
        App.showPanel("shadows");
        break;
      case "crumb-scene":
        Encounter.open(); // rouvre la scène vivante depuis le fil d'Ariane
        break;
      case "ctx-open":
        // Entrée globale du sélecteur de contexte. Choisir → focus global
        // (DossierBar.select, posé par le widget) + aller au hub s'y filtrer.
        ContextSelector.open(actionEl, () => App.showPanel("shadows"));
        break;
      case "mention-open":
        Palette.reveal(actionEl.dataset.id);
        break;
      case "tag-open":
        Palette.openTag(actionEl.dataset.tag);
        break;
    }
  });

  document.getElementById("edit-modal").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) EditModal.close();
  });

  document.getElementById("encounter-overlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) Encounter.close();
  });

  /* Pas de fermeture de l'assistant de création au clic sur l'overlay : un
     clic à côté du modal (mesuré pendant l'audit du 2026-09-17, en visant
     un bouton du pied) fermait un brouillon d'Équipement sans un mot. C'est
     un formulaire de l'avant, il se ferme par la croix ou Échap. */

  document.getElementById("shortcuts-overlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) App.toggleCheatsheet(false);
  });

  document.getElementById("more-sheet-overlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) App.closeMore();
  });

  // Les panneaux de jet s'ouvrent au-dessus de la scène et se ferment seuls à
  // Échap. Relevé en CAPTURE, avant leur propre écouteur : sinon, déjà
  // refermés, ils laisseraient la même touche fermer la scène dessous.
  let jetOuvert = false;
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape")
        jetOuvert = !!document.querySelector(".risk-panel-overlay:not([hidden])");
    },
    true,
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (jetOuvert) return;
      // Échap EN COUCHES — une touche ferme UNE couche, la plus haute (ordre du
      // z-index : menu ⋯ > coup d'œil > modale légère / dialogue > éditeur >
      // assistant > palette > feuilles > suivi de combat). Avant, tout se
      // fermait d'un coup : ouvrir le menu ⋯ d'une ligne du tracker puis Échap
      // fermait le menu ET le tracker, en plein round (CODIR 2026-09-03, D5).
      // Chaque état est MESURÉ sur le DOM (pas un drapeau), et c'est la seule
      // source d'Échap pour CardMenu et ContentModal ; Dialog garde la sienne
      // (annuler = résoudre sa Promise), on s'efface tant qu'il est ouvert.
      if (e.defaultPrevented) return; // une couche s'est déjà servie (palette)
      if (CardMenu.closeAll()) return;
      if (DiceLog.isOpen()) return void DiceLog.close();
      if (DicePanel.isOpen()) return void DicePanel.close();
      if (CardPeek.isOpen()) return void CardPeek.hide();
      if (ContentModal.isOpen()) return void ContentModal.hide();
      if (Dialog.isOpen()) return;
      if (document.getElementById("edit-modal")?.classList.contains("open")) return void EditModal.close();
      if (document.getElementById("evolution-overlay")?.classList.contains("open")) return void Evolution.close();
      if (document.getElementById("chargen-overlay")?.classList.contains("open")) return void CharGen.close();
      if (document.getElementById("palette-overlay")?.classList.contains("open")) return void Palette.close();
      if (document.getElementById("shortcuts-overlay")?.classList.contains("open")) return void App.toggleCheatsheet(false);
      if (document.getElementById("more-sheet-overlay")?.classList.contains("open")) return void App.closeMore();
      if (ListSheet.isOpen()) return void ListSheet.close();
      if (SceneMarge.echap()) return;
      Encounter.close();
      return;
    }

    // Palette de commandes : Ctrl/Cmd+K, capté AVANT les garde-fous
    // (doit fonctionner même depuis un champ de saisie).
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (App.edition !== "none") Palette.toggle();
      return;
    }

    // Garde-fou : jamais de raccourci pendant une saisie, ni avec un
    // modificateur (Ctrl/Cmd/Alt), ni avant d'avoir choisi une édition.
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (App.edition === "none") return;

    if (SHORTCUT_PANELS[e.key]) {
      App.showPanel(SHORTCUT_PANELS[e.key]);
      return;
    }
    switch (e.key.toLowerCase()) {
      case "g":
        Gen.generateActive();
        break;
      case "r":
        document.getElementById("dice-roll-btn")?.click();
        break;
      case "c":
        App.openCombat();
        break;
      case "j":
        DiceLog.toggle();
        break;
      case "m":
        // #50 : monter/baisser la Réserve de menace au clavier (m = +1,
        // Maj+M = −1). Gardé par le flag d'API d'édition (Anarchy 1re
        // seulement, AUD-8), pas de branche App.edition ; inactif en
        // SR5/SR6/Anarchy 2.0. Source unique = DiceRoller (badge topbar +
        // miroir tracker se rafraîchissent seuls).
        if (App.editionModule && App.editionModule.usesThreatReserve) {
          DiceRoller.stepThreat(e.shiftKey ? -1 : 1);
        }
        break;
      case "/":
        e.preventDefault();
        document
          .querySelector(
            '.panel.active input[data-action="filter"], .panel.active input[data-hub-filter]',
          )
          ?.focus();
        break;
      case "?":
        App.toggleCheatsheet();
        break;
    }
  });

  // Restauration depuis le hash URL (F5 / partage de lien)
  const edFromHash = App._editionFromHash();
  if (edFromHash) {
    App.selectEdition(edFromHash);
  }
});

/* Pont volontairement CONSERVÉ : `App` est le point d'entrée et le
   namespace de l'app. ~50 modules le référencent en global nu ; l'importer
   partout créerait autant de cycles app ↔ contrôleurs pour zéro gain de
   lisibilité. Un seul global assumé, comme `Debug` pour la console. */
window.App = App;
