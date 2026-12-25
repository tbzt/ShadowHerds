"use strict";

/* ============================================================
   RUN GENERATOR — contrôleur du panneau « Topos » (amorces de run),
   PAS de contacts. Il ne détient plus les tables : la donnée taggée
   et le moteur d'assemblage cohérent vivent dans `ToposCatalog`
   (couche rules). Ici : formulaire → assemblage → stockage → rendu.
   Rangé avec les générateurs (près de Generator), pas avec le trio
   contact, dont il ne partage ni la donnée ni la persistance.
   ============================================================ */
import { Dialog } from "../widgets/kit/dialog.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { RunRenderer } from "../widgets/play/runrenderer.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { FactionStore } from "../core/factionstore.js";
import { ScenarioTemplates } from "../widgets/graph/scenariotemplates.js";
import { MapGen } from "../rules/mapgen.js";
import { TrameGen } from "../rules/tramegen.js";
import { Storage } from "../core/storage.js";
import { Passage } from "./passage.js";
import { ToposCatalog } from "../rules/toposcatalog.js";
import { Affaire } from "../rules/affaire.js";
import { Leviers } from "../rules/leviers.js";
import { Savoir } from "../rules/savoir.js";
import { Notebooks } from "../rules/notebooks.js";
import { WorldState } from "../rules/worldstate.js";
import { Utils } from "../core/utils.js";

const VIERGE = { type: "", client: "", lieu: "", complication: "", objectif2: "", payment: "", difficulte: "" };

export const RunGen = {
  /** Génère un topos cohérent (assemblage par conflit — cf. ToposCatalog).
      Le contrôleur n'ajoute que l'identité persistante ; toute la donnée de
      jeu et la corrélation appartiennent au catalogue. VIS-12 : le contrôleur
      ORCHESTRE la mémoire du monde — il dérive les faits de la campagne courante
      (`WorldState.factsFor`, couche basse) et les PASSE au catalogue (injection
      descendante) ; le catalogue n'appelle jamais WorldState. */
  generate(scope = (typeof App !== "undefined" && App.context && App.context.dossier) || null, vues = this._vues(scope)) {
    const repTracks = (App && App.editionModule && App.editionModule.reputationTracks) || [];
    return this._doubler({ id: Utils.uid(), ...ToposCatalog.assemble(WorldState.factsFor(scope, { repTracks })) }, scope, vues);
  },

  /* ---- Les jobs proposés ---- */
  /** Trois jobs différents pour une campagne (`null` : pas encore créée). Rien
      n'est enregistré tant qu'aucun n'est choisi. */
  proposer(campId, n = 3) {
    const l = [];
    for (let i = 0; i < 40 && l.length < n; i++) {
      const t = this.generate(campId, [...this._vues(campId), ...l.map((x) => x.affaire.intrigue)]);
      if (t.affaire && !l.some((x) => x.objectif === t.objectif || x.affaire.intrigue === t.affaire.intrigue)) l.push(t);
    }
    return l;
  },
  /** Le nom d'un run ouvert sur une page blanche, jusqu'à ce que son job soit écrit. */
  SANS_NOM: "Nouveau run",
  /** Un job choisi devient un run entier : PNJ, indices, scènes, alerte. */
  runDepuis(topos, campId) {
    const dossier = Dossiers.add(topos.type, campId, "run");
    if (!dossier) return null;
    this._rattacher(structuredClone(topos), dossier.id);
    this.completer(dossier.id);
    return dossier;
  },
  /** Pose les PNJ, les indices et les scènes d'un run qui n'en a pas encore, et
      note sur le topos ce qui a été créé (`pose`) : c'est ce que « Changer de
      job » retire, et rien d'autre. Rend `false` si le job n'a pas d'intrigue. */
  completer(runId) {
    const topos = this.forDossier(runId)[0];
    if (!topos || !topos.affaire || ScenarioStore.byRun(runId)) return false;
    const pnj = new Set(Shadows.data.all.map((p) => p.id));
    const factions = new Set(FactionStore.all().map((f) => f.id));
    if (!this.generateTrameForRun(topos.id, { muet: true })) return false;
    const t = this.trouver(topos.id);
    t.pose = {
      pnj: Shadows.data.all.filter((p) => !pnj.has(p.id)).map((p) => p.id),
      factions: FactionStore.all().filter((f) => !factions.has(f.id)).map((f) => f.id),
    };
    t.pose.empreinte = this._empreinte(runId, t);
    this._save();
    return true;
  },
  /** Ce que le run contient, en une chaîne : différente, le MJ y a touché. */
  _empreinte(runId, topos) {
    const { pose, ...t } = topos;
    const pnj = Shadows.data.all.filter((p) => pose.pnj.includes(p.id));
    const brut = JSON.stringify([t, ScenarioStore.byRun(runId), pnj, Dossiers.convokesOf(runId), Notebooks.get(runId)]);
    let h = 0;
    for (let i = 0; i < brut.length; i++) h = (h * 31 + brut.charCodeAt(i)) | 0;
    return `${brut.length}:${h}`;
  },
  retouche(runId) {
    const t = this.forDossier(runId)[0];
    // Une page restée blanche n'a rien à perdre.
    if (!t) return !!(ScenarioStore.byRun(runId) || Notebooks.get(runId) || Dossiers.convokesOf(runId).length);
    return !t.pose || t.pose.empreinte !== this._empreinte(runId, t);
  },
  /** Le topos du run, créé vide au besoin : une page blanche se remplit. */
  assurerTopos(runId) {
    return this.forDossier(runId)[0] || this._rattacher({ id: Utils.uid(), ...VIERGE }, runId);
  },
  /** Écrit sans rien redessiner : le texte est déjà à l'écran. */
  ecrire(id, champs) {
    const t = this.trouver(id);
    if (!t) return;
    this._suivreContrat(t, champs);
    this._save();
  },

  /* ---- L'affaire à double fond ---- */
  /** Donne sa vérité à un topos neuf. Sans intrigue possible, il reste tel quel. */
  _doubler(topos, scope, vues = this._vues(scope)) {
    return { ...topos, ...Affaire.tirer(topos, { vues }) };
  },
  /** Les intrigues déjà tirées dans cette campagne, et par les topos sans run. */
  _vues(scope) {
    const racine = scope && Dossiers.rootOf(scope);
    return Storage.get(this._RUNS_KEY, [])
      .filter((t) => t.affaire && (!t.dossierId || Dossiers.rootOf(t.dossierId) === racine))
      .map((t) => t.affaire.intrigue);
  },
  /** La trame a reçu les textes de l'affaire : elle seule les montre. */
  trameDe(run) {
    return (run && run.dossierId && ScenarioStore.byRun(run.dossierId)) || null;
  },
  /** « Une autre vérité » : même lieu, même paie, mêmes gens. Annulable. */
  autreVerite(id) {
    const run = this.trouver(id);
    if (!run || this.trameDe(run)) return;
    const champs = Affaire.autre(run, this._vues(run.dossierId));
    if (!champs) return;
    const avant = structuredClone(Object.fromEntries(Object.keys(champs).map((k) => [k, run[k]])));
    this.updateTopos(id, champs);
    toastUndo(`Autre vérité : ${Savoir.minuscule(champs.affaire.titre)}.`, () => this.updateTopos(id, avant));
  },
  /** Les gens de l'affaire deviennent des PNJ, déjà nommés sur le topos : rôle
      → id. Une trame refaite retrouve les mêmes ; ce que le MJ a écrit sur eux
      reste, sauf si la vérité a changé. */
  _creerGens(run) {
    const ids = {};
    for (const g of run.affaire.gens) {
      let pnj = g.pnjId && Shadows.data.all.find((p) => p.id === g.pnjId);
      if (!pnj) {
        pnj = Gen.generateForRole(g.role === "A" || g.metier === "Runner" ? "combattant" : "social", { name: g.nom, gender: g.genre });
        if (!pnj) continue;
        if (g.role === "A") pnj.faction = run.opposition || null;
        Shadows.savePNJ(pnj.id, { muet: true });
        g.pnjId = pnj.id;
        delete g.pose;
      }
      if (g.pose !== run.affaire.intrigue) {
        pnj.archetype = g.metier;
        Leviers.poser(pnj, "veut", g.veut);
        Leviers.poser(pnj, "cede", g.cede);
        g.pose = run.affaire.intrigue;
        Shadows.save();
      }
      Dossiers.convoke(run.dossierId, "entity", pnj.id);
      ids[g.role] = pnj.id;
    }
    return ids;
  },

  /** Génère un topos et le RATTACHE d'emblée à un run — le verbe que VIS-8
      étape 3 avait dû différer (« il n'existe pas d'appel unique générer-dans-ce-
      dossier »), et qui manquait au Briefing : sans lui, préparer une amorce
      obligeait à quitter Jouer, générer ailleurs, puis « Faire un run » en
      retapant le nom. Rien de neuf côté moteur — `generate()` (donc
      `ToposCatalog` + `WorldState`) et le rattachement par `dossierId` existent
      déjà ; on les met bout à bout.

      ⚠ LIT STORAGE FRAIS, comme `forDossier`. `this._runs` n'est peuplé que par
      `_restore()`, à l'ouverture du panneau Topos : appelé depuis Jouer sans y
      être jamais passé, il vaut `[]`, et un `_save()` naïf ÉCRASERAIT tous les
      topos déjà enregistrés. On repart donc de la clé, on préfixe, on réécrit. */
  generateForRun(runId) {
    if (!runId || Dossiers.kindOf(runId) !== "run") return null;
    const topos = this._rattacher(this.generate(), runId);
    toastAction(
      `Topos généré pour « ${topos.dossierName} ».`,
      "Éditer",
      () => ToposEdit.open(topos.id),
    );
    return topos;
  },
  _rattacher(topos, runId) {
    topos.dossierId = runId;
    topos.dossierName = Dossiers.nameOf(runId);
    const stored = Storage.get(this._RUNS_KEY, []);
    stored.unshift(topos);
    Storage.set(this._RUNS_KEY, stored);
    this._runs = stored; // la mémoire du module rejoint la vérité de la clé
    // Le panneau Topos peut être monté derrière (rare, mais gratuit à tenir).
    if (document.getElementById("run-list")) this._renderCard(topos, true);
    return topos;
  },

  /** Un projet de faction abouti devient un run de la campagne : la faction en
      face, l'objectif qui répond au projet, et le projet rappelé au MJ
      (`topos.projet`, jamais dans le briefing). Une faction inventée n'a ni
      quartier ni sécurité au catalogue : `factionId` la désigne. Rend le
      dossier du run ; `retirerRun` défait tout. */
  lancerProjet(campaignId, { cle, nom, factionId, projet }) {
    const dossier = Dossiers.add(projet.but, campaignId, "run");
    if (!dossier) return null;
    const repTracks = (App.editionModule && App.editionModule.reputationTracks) || [];
    // Le catalogue contracte « à les », « de le » : il lit l'article en minuscule.
    const article = nom.replace(/^(Les |Le |La |L')/, (x) => x.toLowerCase());
    const topos = ToposCatalog.assemble(WorldState.factsFor(campaignId, { repTracks }), {
      cle, nom: article, objectif: projet.objectif,
    });
    this._rattacher(
      this._doubler(
        { id: Utils.uid(), ...topos, ...(topos.opposition ? {} : { factionId, factionNom: article }), projet: `${nom} : ${projet.but}` },
        campaignId,
      ),
      dossier.id,
    );
    this.completer(dossier.id);
    DossierBar.render();
    return dossier;
  },
  /** Retire un run et ce qui a été créé AVEC lui. Un PNJ ou une faction qui
      sert ailleurs reste. */
  retirerRun(id) {
    const { pose } = this.forDossier(id)[0] || {};
    const trame = ScenarioStore.byRun(id);
    if (pose) {
      const ailleurs = new Set(Dossiers.list().filter((d) => d.id !== id && d.parentId !== id).flatMap((d) => Dossiers.convokesOf(d.id)).filter(Boolean).map((c) => c.id));
      const pnj = new Set(pose.pnj.filter((x) => !ailleurs.has(x)));
      if (trame) ScenarioStore.remove(trame.id);
      Shadows.retirerSansBruit(pnj);
      for (const f of pose.factions) {
        const faction = FactionStore.get(f);
        if (faction && !(faction.members || []).length && !ailleurs.has(f)) FactionStore.remove(f);
      }
    }
    const reste = Storage.get(this._RUNS_KEY, []).filter((r) => r.dossierId !== id);
    this._remplacer(reste);
    Arbre.effacer(id);
    DossierBar.render();
  },

  /** Le run a disparu, pas le topos. Le nom part aussi : il suffirait à le
      rattacher à un autre run du même nom. Rend de quoi le relier. */
  delier(ids) {
    const l = Storage.get(this._RUNS_KEY, []);
    const pris = [];
    for (const t of l)
      if (ids.has(t.dossierId)) {
        pris.push({ id: t.id, dossierId: t.dossierId, dossierName: t.dossierName });
        delete t.dossierId;
        delete t.dossierName;
      }
    if (pris.length) this._remplacer(l);
    return pris;
  },
  relier(pris) {
    if (!pris.length) return;
    const l = Storage.get(this._RUNS_KEY, []);
    for (const { id, ...lien } of pris) {
      const t = l.find((x) => x.id === id);
      if (t && !t.dossierId) Object.assign(t, lien);
    }
    this._remplacer(l);
  },
  /** Copie les topos de runs copiés (`idMap` : ancien run → nouveau). */
  copier(idMap) {
    const l = Storage.get(this._RUNS_KEY, []);
    const neufs = l
      .filter((t) => idMap[t.dossierId])
      .map((t) => {
        const dossierId = idMap[t.dossierId];
        return { ...structuredClone(t), id: Utils.uid(), dossierId, dossierName: Dossiers.nameOf(dossierId) };
      });
    if (neufs.length) this._remplacer([...neufs, ...l]);
    return neufs.map((t) => t.id);
  },
  oublier(ids) {
    const l = Storage.get(this._RUNS_KEY, []);
    this._remplacer(l.filter((t) => !ids.includes(t.id)));
  },
  _remplacer(l) {
    Storage.set(this._RUNS_KEY, l);
    this.relister();
  },
  /** Le panneau Topos, s'il est monté, montre ce qui est enregistré. */
  relister() {
    this._runs = Storage.get(this._RUNS_KEY, []);
    const liste = document.getElementById("run-list");
    if (!liste) return;
    liste.innerHTML = "";
    this._ouverts.clear();
    for (const run of this._runs) this._renderCard(run, false);
  },

  initPanel() {
    this._bindDelegation();
    const zone = document.getElementById("run-panel-content");
    delete zone.dataset.init;
    zone.dataset.init = "1";
    zone.innerHTML = `
      <div class="cluster gen-actions panel-toolbar">
        <button class="btn-primary"   data-action="add-one">Générer un topos</button>
        <button class="btn-secondary" data-action="add-blank">Topos vierge</button>
        <button class="btn-secondary" data-action="clear-all">Effacer tout</button>
      </div>
      <p style="margin:.4rem 0 .2rem;color:var(--text-dim,#9fb0c0);font-size:var(--fs-sm);">Une amorce qui mérite une aventure structurée ? <button class="linklike" data-action="show-panel" data-panel="trames">La construire en trame ◈</button></p>
      <div style="display:flex;flex-wrap:wrap;gap:1rem;" id="run-list"></div>`;
    this._restore();
  },

  _delegated: false,
  _bindDelegation() {
    if (this._delegated) return;
    this._delegated = true;
    document.getElementById("panel-run").addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      switch (actionEl.dataset.action) {
        case "add-one":
          this.addOne();
          break;
        case "add-blank":
          this.addBlank();
          break;
        case "edit-run": {
          const card = actionEl.closest(".run-card");
          if (card) ToposEdit.open(card.dataset.id);
          break;
        }
        case "run-plan": {
          const card = actionEl.closest(".run-card");
          if (card) this.generatePlan(card.dataset.id, actionEl);
          break;
        }
        case "run-map": {
          const card = actionEl.closest(".run-card");
          if (card) this.showMap(card.dataset.id);
          break;
        }
        case "clear-all":
          this.clearAll();
          break;
        case "discard-run": {
          const card = actionEl.closest(".run-card");
          this._runs = this._runs.filter((r) => r.id !== card.dataset.id);
          this._save();
          card.remove();
          break;
        }
        case "run-to-dossier": {
          const card = actionEl.closest(".run-card");
          this.toDossier(card.dataset.id, actionEl.dataset.runName);
          break;
        }
        case "run-autre-verite":
          this.autreVerite(actionEl.closest(".run-card").dataset.id);
          break;
        case "run-verite": {
          const { id } = actionEl.closest(".run-card").dataset;
          this._ouverts.add(id);
          this._refreshCard(id);
          this._carte(id)?.querySelector(".pnj-card-footer button")?.focus({ preventScroll: true });
          break;
        }
        case "run-trame-ouvrir": {
          const trame = this.trameDe(this.trouver(actionEl.closest(".run-card").dataset.id));
          if (trame) ScenarioGraph.open(trame.id);
          break;
        }
        case "run-trame": {
          const card = actionEl.closest(".run-card");
          this.generateTrameForRun(card.dataset.id);
          break;
        }
        // R4 : miroir du geste « rencontre » de dossierbar sur la carte de
        // run (même dossierId, mêmes méthodes — aucune logique dupliquée).
        case "open-rencontre": {
          const cardId = actionEl.closest(".run-card")?.dataset.id;
          Passage.lancer(actionEl.dataset.dossier).then(() => this._refreshCard(cardId));
          break;
        }
        case "close-rencontre":
          DossierBar.closeRencontre(actionEl.dataset.dossier);
          this._refreshCard(actionEl.closest(".run-card")?.dataset.id);
          break;
      }
    });
  },

  /** « Faire un run » — promeut un topos (amorce générée) en RUN canon.
      Crée (ou réutilise) un dossier typé `run` où ranger PNJ, contacts et
      serveurs de la prep, et relie le topos au dossier (la carte l'affiche
      ensuite au lieu du bouton — le topos ne reste plus sans lien visible une
      fois promu). Le nom est proposé d'après le topos, éditable. */
  async toDossier(runId, suggested) {
    // PASSAGE — un run naît DANS son contexte, plus par jointure de nom à
    // l'aveugle : le run en focus (ou la scène / le sous-dossier d'un run) est
    // PROPOSÉ comme nom ; le garder rattache le topos à ce run ; en taper un
    // autre crée un run neuf SOUS la campagne en focus (ou celle du run en
    // focus), à la racine à défaut. Avant, tout run né d'un topos était orphelin
    // de campagne, et le message de Jouer « le rangera ici » mentait.
    const focus = (typeof App !== "undefined" && App.context && App.context.dossier) || null;
    const focusRun = focus ? Dossiers.runOf(focus) : null;
    const input = await Dialog.prompt({
      title: "Faire un run",
      label: focusRun ? "Nom du run (le run en cours de préparation est proposé)" : "Nom du run",
      value: (focusRun && Dossiers.nameOf(focusRun)) || suggested || "Run",
      confirmLabel: "Faire le run",
    });
    if (input === null || !input.trim()) return;
    const name = input.trim();
    // Le dossier créé est typé « run » (mission canon de la colonne
    // Campagne › Run › Scène) ; un run existant du même nom est réutilisé
    // (jamais de doublon silencieux), sans redéfinir sa structure.
    let dossier =
      focusRun && name === Dossiers.nameOf(focusRun)
        ? Dossiers.get(focusRun)
        : Dossiers.list().find((d) => d.name === name && d.kind === "run") || null;
    if (!dossier) {
      const parentId =
        focus && Dossiers.kindOf(focus) === "campaign"
          ? focus
          : focusRun
            ? (Dossiers.get(focusRun) || {}).parentId || null
            : null;
      dossier = Dossiers.add(name, parentId, "run");
    }
    const run = this.trouver(runId);
    if (run && dossier) {
      // R0 : jointure par id (stable au renommage) ; dossierName gardé en
      // secours d'affichage 1 release pour les topos pas encore migrés.
      run.dossierId = dossier.id;
      run.dossierName = name;
      this._save();
      this._refreshCard(runId);
    }
    // VIS-3 (annexe B a) : le run tout juste promu devient le contexte courant
    // (focus + destination de rangement + fil d'Ariane) — sinon il fallait
    // aller le focaliser à la main pour que « Jouer » l'affiche en tête.
    if (dossier) DossierBar.select(dossier.id);
    // VIS-3 (annexe B b) : la trame est PROPOSÉE, pas imposée (informer jamais
    // décider). Un topos porteur d'un profil de sécurité offre un bouton qui
    // pose une trame jouable (scènes, horloges, front, faction + casting) d'un
    // clic ; sinon, simple confirmation.
    if (run && run.dossierId && run.securityProfile) {
      toastAction(
        `Run « ${name} » créé — rangez-y votre prep.`,
        "Générer la trame",
        () => this.generateTrameForRun(runId),
        6000,
      );
    } else {
      toast(`Run « ${name} » créé — rangez-y votre prep.`);
    }
  },

  /* Casting du topos (Lot 3b) : catégorie de rôle du profil de sécurité →
     taxonomie Coherence consommée par Gen.generateForRole. `spirit` est
     volontairement absent (un esprit n'est pas un PNJ : invocation séparée),
     donc le slot est ignoré au casting. */
  _CAT_TO_ROLE: {
    grunt: "combattant",
    mage: "mage",
    decker: "decker",
    rigger: "rigger",
    leader: "social",
    runner_rival: "combattant",
  },

  /** Produit et RANGE les PNJ d'opposition d'un run (casting par référence),
      renvoie `[{id, role}]` (la trame les répartit sur les scènes selon leur rôle
      et les verse en membres de faction). Slots = profil de sécurité de la cible
      (+ un extra si district très surveillé) + le rôle injecté par la difficulté,
      traduits en rôles Coherence (`spirit` filtré car non-PNJ).
      A4/§5.2 — on génère DANS LE MONDE (bibliothèque) puis on CONVOQUE sur le run
      (`Dossiers.convoke`) ; le casting n'est plus une appartenance de dossier. */
  _generateCast(run) {
    const prof = ToposCatalog.securityProfiles[run.securityProfile];
    if (!prof) return [];
    const cats = prof.roles.map((r) => r.cat);
    const menace = ToposCatalog.districts.find((d) => d.key === run.district)?.menace || 3;
    if (menace >= 4) cats.push("grunt");
    if (run.injectedRole) cats.push(run.injectedRole);
    const roles = cats.map((c) => this._CAT_TO_ROLE[c]).filter(Boolean);
    const cast = [];
    for (const role of roles) {
      const pnj = Gen.generateForRole(role);
      if (!pnj) continue;
      // VIS-12 (P5) : tag la faction d'opposition pour la mémoire du monde —
      // « ce PNJ a été croisé chez Ares » deviendra dérivable (visage récurrent).
      pnj.faction = run.opposition || null;
      Shadows.savePNJ(pnj.id, { muet: true });
      Dossiers.convoke(run.dossierId, "entity", pnj.id);
      cast.push({ id: pnj.id, role });
    }
    return cast;
  },

  /* Classe de scène (repérage=tech / sociale=social / action=combat) où placer
     un rôle Coherence — miroir de `TrameGen._CAST_CLASS_BY_TYPE`. */
  _ROLE_CLASS: {
    combattant: "combat", mage: "combat", decker: "tech", rigger: "tech", social: "social",
  },

  /** « Générer la trame » — d'un topos promu en run, POSE une trame jouable
      COMPLÈTE et la lie au run (le cockpit « Jouer » la retrouve via
      `ScenarioStore.byRun(dossierId)`). Le contrôleur ORCHESTRE : il résout le
      contexte (opposition, mandant, sécurité, menace, **modèle tiré au sort**) et
      le passe au bâtisseur pur `TrameGen.fromTopos` (feuille), puis pose TOUTES
      les couches — factions en lice, scènes+beats dramatiques, arêtes, horloges,
      fronts, calque d'indices, casting distribué par rôle. Ne duplique pas : si
      une trame est déjà liée, propose de l'ouvrir. */
  generateTrameForRun(runId, { muet = false } = {}) {
    const run = this.trouver(runId);
    if (!run || !run.dossierId) {
      toast("Faites d'abord un run (dossier) pour y ancrer la trame.", "warning");
      return;
    }
    // Une faction du MJ n'a pas de sécurité au catalogue : pas de gardes d'office.
    const prof = ToposCatalog.securityProfiles[run.securityProfile] || (run.affaire && { label: "", roles: [] });
    if (!prof) {
      toast("Topos sans profil de sécurité — régénérez-le.", "warning");
      return;
    }
    const dossierName = Dossiers.nameOf(run.dossierId);
    if (!dossierName) {
      toast("Dossier du run introuvable.", "warning");
      return;
    }
    const openTrame = (id) => {
      if (typeof ScenarioGraph !== "undefined") ScenarioGraph.open(id);
    };
    // Une trame par run (convention `byRun`) : ne pas dupliquer.
    const existing = ScenarioStore.byRun(run.dossierId);
    if (existing) {
      toastAction(`« ${dossierName} » a déjà une trame.`, "Ouvrir la trame", () => openTrame(existing.id));
      return;
    }

    // Contexte résolu pour le bâtisseur pur (aucune connaissance du catalogue
    // ni des stores côté TrameGen). Modèle de scènes TIRÉ AU SORT parmi les
    // intégrés (les modèles user peuvent avoir des beats hors des 6 types).
    const oppKey = run.opposition || null;
    // Une faction du MJ, hors catalogue : son nom, et des textes sans nature supposée.
    const sienne = !oppKey && run.factionNom;
    const opposition = { key: oppKey, name: (ToposCatalog.factions[oppKey] || {}).nom || sienne || "Opposition", type: sienne ? "autre" : ToposCatalog.typeOf(oppKey) };
    const mandant = { key: run.mandant || null, name: (ToposCatalog.factions[run.mandant] || {}).nom || "le commanditaire", type: ToposCatalog.typeOf(run.mandant) };
    const menace = ToposCatalog.districts.find((d) => d.key === run.district)?.menace || 3;
    const builtins = ScenarioTemplates.all().filter((t) => !ScenarioTemplates.isUser(t));
    const affaire = run.affaire || null;
    const template = affaire ? Affaire.MODELE : Utils.rand(builtins.length ? builtins : ScenarioTemplates.all());
    const system = (typeof App !== "undefined" && App.edition) || null;
    const spec = TrameGen.fromTopos({
      topos: run, template, opposition, mandant,
      security: { label: prof.label, roles: prof.roles, key: run.securityProfile },
      ambiances: ToposCatalog.districtAmbiances[run.district] || [],
      menace, system,
    });
    if (!spec) {
      toast("Modèle de trame indisponible.", "warning");
      return;
    }

    if (affaire) Affaire.poser(spec, run, Utils.rand(ToposCatalog.districtAmbiances[run.district] || [""]));

    // Pose — factions d'abord (les fronts les référencent par RÔLE), puis la
    // trame liée au run.
    const factionIdByRole = {};
    for (const [role, f] of Object.entries(spec.factions)) {
      // La faction de la CAMPAGNE si elle existe déjà : ses visages s'y retrouvent.
      const created =
        (role === "opposition" && FactionStore.get(run.factionId)) ||
        WorldState.factionDe(run.dossierId, f.anchor) ||
        FactionStore.create({ name: f.name, anchor: f.anchor, campagne: Dossiers.rootOf(run.dossierId) });
      if (created) factionIdByRole[role] = created.id;
    }
    const oppFactionId = factionIdByRole.opposition || null;
    const sc = ScenarioStore.create(spec.scenario);
    if (!sc) {
      toast("Création de la trame impossible.", "warning");
      return;
    }
    ScenarioStore.setRunId(sc.id, run.dossierId);

    // Scènes (+ beat dramatique) puis arêtes. Les cibles du spec sont des INDEX ;
    // on les résout via ces tables index→id, comme `_seedFromTemplate`.
    const sceneIds = spec.scenes.map((s) => {
      const n = ScenarioStore.addSceneNode(sc.id, {
        type: s.type, title: s.title, body: s.body, templateBeat: s.beat, x: s.x, y: s.y,
      });
      if (n && (s.bang || s.arrow))
        ScenarioStore.updateSceneNode(sc.id, n.id, { bang: s.bang || "", arrow: s.arrow || null });
      return n ? n.id : null;
    });
    const edgeIds = spec.edges.map((e) => {
      const edge = ScenarioStore.addSceneEdge(sc.id, {
        from: sceneIds[e.from], to: sceneIds[e.to],
        kind: e.kind, gateway: e.gateway, isEscapeHatch: e.isEscapeHatch, label: e.label,
      });
      return edge ? edge.id : null;
    });

    // Horloges + effets (cible scène/arête par index → id).
    for (const c of spec.clocks) {
      const clock = ScenarioStore.addClock(sc.id, { type: c.type, title: c.title, segments: c.segments });
      if (!clock) continue;
      for (const eff of c.effects || []) {
        const targetId =
          eff.target.scene != null ? sceneIds[eff.target.scene]
          : eff.target.edge != null ? edgeIds[eff.target.edge]
          : null;
        if (targetId)
          ScenarioStore.addClockEffect(sc.id, clock.id, {
            atThreshold: eff.atThreshold, action: eff.action, targetId,
          });
      }
    }

    // Calque d'indices : faits cachés (index→id) puis indices ancrés sur les scènes.
    const gens = affaire ? this._creerGens(run) : {};
    if (affaire) this._save();
    const infoIds = spec.infoNodes.map((n) => {
      const info = ScenarioStore.addInfoNode(sc.id, { fact: n.fact, role: n.role, when: n.when });
      if (info && n.dit) ScenarioStore.updateInfoNode(sc.id, info.id, { dit: n.dit });
      return info ? info.id : null;
    });
    for (const cl of spec.clues) {
      const toInfo = infoIds[cl.toInfo];
      if (!toInfo) continue;
      ScenarioStore.addClue(sc.id, {
        toInfoNode: toInfo,
        anchorSceneNodes: (cl.anchorScenes || []).map((i) => sceneIds[i]).filter(Boolean),
        viaContactIds: [gens[cl.par]].filter(Boolean),
        description: cl.description, gated: cl.gated,
      });
    }
    // Ce que chacun cache, ou croit, se lit sur sa fiche et dans la marge.
    if (affaire)
      for (const g of affaire.gens)
        if (gens[g.role] && infoIds[0]) {
          Savoir.noter(gens[g.role], infoIds[0], g.cache ? "sait" : "croit");
          Savoir.nommer(gens[g.role], infoIds[0], g.cache || g.croit);
        }

    // Fronts (faction résolue par rôle) + danger + présages ordonnés.
    for (const fr of spec.fronts) {
      const front = ScenarioStore.addFront(sc.id, {
        title: fr.title, factionId: factionIdByRole[fr.factionRole] || null,
      });
      if (!front) continue;
      const dg = ScenarioStore.addDanger(sc.id, front.id, {
        impulse: fr.danger.impulse, impendingDoom: fr.danger.impendingDoom,
      });
      if (dg) for (const p of fr.danger.portents) ScenarioStore.addPortent(sc.id, front.id, dg.id, p);
    }

    // Casting (superset) → membres de la faction d'opposition + RÉPARTITION par
    // rôle sur les scènes (le fixer en sociale, le decker au repérage, le muscle
    // au climax) ; les surnuméraires atterrissent au climax.
    const cast = this._generateCast(run);
    if (oppFactionId) for (const id of [...cast.map((c) => c.id), gens.A].filter(Boolean)) FactionStore.addMember(oppFactionId, id);
    const pools = { combat: [], tech: [], social: [] };
    for (const c of cast) (pools[this._ROLE_CLASS[c.role] || "combat"]).push(c.id);
    const sceneCast = {};
    for (const [i, roles] of Object.entries(spec.gensParEtape || {}))
      sceneCast[sceneIds[i]] = roles.map((r) => gens[r]).filter(Boolean);
    spec.scenes.forEach((s, i) => {
      const id = s.cast && pools[s.cast] && pools[s.cast].shift();
      if (id && sceneIds[i]) (sceneCast[sceneIds[i]] ||= []).push(id);
    });
    const climaxId = sceneIds[spec.climaxIndex];
    const leftovers = [...pools.combat, ...pools.tech, ...pools.social];
    if (climaxId && leftovers.length) (sceneCast[climaxId] ||= []).push(...leftovers);
    for (const [sid, ids] of Object.entries(sceneCast))
      ScenarioStore.updateSceneNode(sc.id, sid, { castIds: ids });

    this._refreshCard(runId);
    if (muet) return true;

    // Un seul toast à la fois (socle utils). VIS-12 (P5) : si un visage déjà
    // croisé de l'opposition traîne dans la campagne, on PROPOSE de le ramener
    // (une némésis récurrente, ré-attachée par référence + versée en faction) ;
    // sinon, l'accès direct à la trame fraîche.
    const head = `Trame « ${sc.title} » générée — ${[[spec.scenes.length, "scène"], [spec.clocks.length, "horloge"], [spec.fronts.length, "front"]].map(([n, m]) => `${n} ${m}${n > 1 ? "s" : ""}`).join(", ")}, ${cast.length + Object.keys(gens).length} PNJ.`;
    const faces =
      typeof WorldState !== "undefined"
        ? WorldState.recurringFacesFor(run.dossierId, run.opposition, run.dossierId)
        : [];
    if (faces.length) {
      const face = Utils.rand(faces);
      const factionName = opposition.name || "";
      toastAction(
        `${head} ${face.name} — déjà croisé${factionName ? ` chez ${factionName}` : ""}. Le ramener ?`,
        "Ramener",
        () => {
          Dossiers.convoke(run.dossierId, "entity", face.id); // convoque par référence
          if (oppFactionId) FactionStore.addMember(oppFactionId, face.id);
          toast(`${face.name} rejoint « ${dossierName} ».`);
        },
        6000,
      );
    } else {
      toastAction(head, "Ouvrir la trame", () => openTrame(sc.id), 6000);
    }
  },

  /** Les affaires dont la vérité est montrée dans la liste : la plus récente
      d'office, les autres d'un geste. Vingt topos restent parcourables. */
  _ouverts: new Set(),
  _carte(id) {
    return [...document.querySelectorAll("#run-list .run-card")].find((c) => c.dataset.id === id) || null;
  },
  /** Ré-affiche une seule carte de run après mutation (évite un re-render
      complet de la liste). */
  _refreshCard(id) {
    const run = this._runs.find((r) => r.id === id);
    const old = this._carte(id);
    if (!run || !old) return;
    const el = RunRenderer.render(run, { ouvert: this._ouverts.has(id) });
    el.dataset.id = run.id;
    old.replaceWith(el);
  },

  /* ---- Persistance des runs générés (édition-scopée) ----
     Miroir du pattern gen_pool : les runs survivent au F5 et au changement de
     panel, restaurées par initPanel(). Storage = source de vérité. */
  _RUNS_KEY: "gen_runs",
  _PURGE_KEY: "gen_runs_blueprint_purged", // flag one-shot (blueprint→ambiance)
  _runs: [],
  _save() {
    Storage.set(this._RUNS_KEY, this._runs);
  },
  /** Le topos `id`, relu de Storage — la seule porte des gestes par id. `_runs`
      n'est peuplé qu'à l'ouverture du panneau Topos : s'y fier rendait muets
      « Éditer », « Plan tactique » et « Générer la trame » de Jouer après un
      rechargement. Toute mutation passe par `_save()` : la clé fait foi. */
  trouver(id) {
    this._runs = Storage.get(this._RUNS_KEY, []);
    return this._runs.find((r) => r.id === id) || null;
  },
  /** Runs rattachés à un dossier, par id (R0 — stable au renommage). Lit
      Storage frais — utilisable depuis n'importe quel panneau (le Hub
      notamment), sans dépendre de `_runs`, qui n'est restauré qu'à
      l'ouverture du panneau Run. Fallback `dossierName` pour un run pas
      encore migré (la migration storage.js v5 couvre le cas normal ; ce
      filet couvre une écriture concurrente entre le boot et la migration). */
  forDossier(id) {
    if (!id) return [];
    const name = Dossiers.nameOf(id);
    return Storage.get(this._RUNS_KEY, []).filter(
      (r) => r.dossierId === id || (!r.dossierId && r.dossierName === name),
    );
  },
  /** Rend une carte et la relie à son objet run par data-id (suppression +
      persistance). RunRenderer reste générique. */
  _renderCard(run, prepend) {
    const list = document.getElementById("run-list");
    if (prepend || !list.children.length) this._ouverts.add(run.id);
    const el = RunRenderer.render(run, { ouvert: this._ouverts.has(run.id) });
    el.dataset.id = run.id;
    prepend ? list.prepend(el) : list.append(el);
  },
  _restore() {
    this._runs = Storage.get(this._RUNS_KEY, []);
    // Purge unique (par édition) des anciennes images « plan » : c'étaient des
    // blueprints IA structurels, redondants avec le plan SVG, avant que
    // `planUrl` ne serve l'AMBIANCE. On les efface pour que le MJ régénère une
    // vraie ambiance ; garde-fou = flag scopé édition → ne s'exécute qu'une
    // fois et ne touche jamais une ambiance générée depuis.
    if (!Storage.get(this._PURGE_KEY, false)) {
      let touched = false;
      for (const run of this._runs)
        if (run.planUrl) {
          delete run.planUrl;
          touched = true;
        }
      if (touched) this._save();
      Storage.set(this._PURGE_KEY, true);
    }
    this._ouverts.clear();
    // _runs est du plus récent au plus ancien : append les rend haut → bas.
    for (const run of this._runs) this._renderCard(run, false);
  },
  addOne() {
    const run = this.generate();
    this._runs.unshift(run);
    this._save();
    this._renderCard(run, true);
  },

  /** Crée un topos VIERGE (champs plats vides) et ouvre l'éditeur dessus — pour
      le MJ qui écrit son amorce à la main plutôt que de la générer. Aucune clé
      structurée → pas de casting auto (le MJ compose tout). */
  addBlank() {
    const run = { id: Utils.uid(), ...VIERGE };
    this._runs.unshift(run);
    this._save();
    this._renderCard(run, true);
    ToposEdit.open(run.id);
  },

  /** Applique les champs édités (ToposEdit) à un topos et persiste. Ne touche
      qu'aux libellés plats ; les clés structurées de génération sont conservées. */
  updateTopos(id, fields) {
    const run = this.trouver(id);
    if (!run) return;
    this._suivreContrat(run, fields);
    this._save();
    this._refreshCard(id);
    Play.render(); // « Éditer » existe aussi dans la Commande de Jouer
  },

  /** Le contrat ouvre aussi la trame : il la suit, sauf si le MJ y a réécrit. */
  _suivreContrat(run, champs) {
    const { contrat } = run;
    Object.assign(run, champs);
    const trame = contrat && run.contrat !== contrat && this.trameDe(run);
    const accroche = trame && trame.sceneNodes.find((n) => n.body === contrat);
    if (accroche) ScenarioStore.updateSceneNode(trame.id, accroche.id, { body: run.contrat });
  },

  /** Réglages du briefing joueurs (forme : js/rules/briefing.js). */
  setBriefing(id, reglages) {
    const run = this.trouver(id);
    if (!run) return;
    run.briefing = reglages;
    this._save();
  },

  /** Graine du plan, posée au premier besoin : le MJ et les joueurs regardent
      le même bâtiment. */
  _graine(run) {
    if (!run.mapSeed) {
      run.mapSeed = Utils.uid();
      this._save();
    }
    return run.mapSeed;
  },
  planJoueurs(id) {
    const run = this.trouver(id);
    return run
      ? MapGen.buildJoueurs({ siteType: run.siteType, seed: this._graine(run), lieu: run.lieu || "" })
      : "";
  },

  /** « Ambiance du lieu » — génère une IMAGE D'AMBIANCE (plan large, ressenti :
      lumière, matière, atmosphère) du lieu du topos via Pollinations et la
      stocke sur le topos (`planUrl`, clé conservée — sémantique nouvelle). La
      STRUCTURE (plan tactique) reste au SVG MapGen (`showMap`) : l'IA ne
      redouble plus le plan, elle apporte ce que le SVG ne sait pas faire —
      l'ambiance. Opt-in Images IA (Settings) ; bouton dès qu'il y a un `lieu`
      (une scène a toujours une ambiance). RunGen ne connaît pas la plomberie :
      file d'attente + token gérés par Pollinations, token lu dans Settings. */
  generatePlan(runId, btn) {
    const run = this.trouver(runId);
    if (!run || !run.lieu) return;
    const prompt =
      `atmospheric establishing shot of ${run.lieu}, Shadowrun cyberpunk sixth world, ` +
      `moody neon lighting, cinematic wide angle, gritty rain-slicked atmosphere, ` +
      `concept art, highly detailed, no text`;
    Pollinations.generate({
      prompt,
      width: 768,
      height: 512,
      token: Settings.getPortraitSettings().token,
      btn,
      label: "Ambiance du lieu",
      onSuccess: (url) => {
        // Relu : la liste a pu être rechargée pendant l'attente du réseau.
        const frais = this.trouver(runId);
        if (!frais) return;
        frais.planUrl = url;
        this._save();
        this._refreshCard(runId);
        // Le bouton « ✨ Ambiance » existe AUSSI dans Jouer (VIS-8 étape 3,
        // moment « Avant »), où il n'y a pas de `#run-list` : `_refreshCard`
        // n'y trouve aucune carte et la vue n'apparaissait qu'au re-render
        // suivant. Même garde que `convokepicker`/`debrief` — Jouer est un
        // pont global, et re-dessiner un panneau masqué ne coûte rien.
        if (typeof Play !== "undefined") Play.render();
      },
    });
  },

  /** « Plan tactique » — plan de lieu CONSTRUIT par MapGen (procédural, gratuit,
      hors opt-in IA, à la différence de generatePlan/Pollinations). Déterministe :
      on ne persiste que `mapSeed` (le `siteType` est déjà sur le topos) ; le SVG se
      régénère à l'identique à chaque affichage — rien de lourd à stocker. Rendu
      dans la lightbox de Portrait (un data URL SVG dans le même <img>). L'accent
      DA est lu sur le module d'édition (jamais `if (App.edition === …)`). */
  showMap(runId) {
    const run = this.trouver(runId);
    if (!run) return;
    const accent =
      (App.editionModule && App.editionModule.mapAccent) || "#35e0e6";
    const svg = MapGen.build({
      siteType: run.siteType,
      seed: this._graine(run),
      accent,
      title: run.lieu || "Plan du lieu",
      subtitle: [run.type, run.client].filter(Boolean).join(" · "),
      lieu: run.lieu || "",
    });
    Portrait.showPreview(
      MapGen.dataUrl(svg),
      `Plan tactique — ${run.lieu || "lieu inconnu"}`,
    );
  },

  /** VIS-16 étape 2b — plan de lieu PROCÉDURAL d'une SCÈNE (nœud `Dossiers`).
      Lu/écrit SUR LE NŒUD (`lieu`/`mapSeed`), pas dans `gen_runs` (verrou B :
      les refs de scène vivent sur le nœud ; `gen_runs` reste le topos du run).
      Réutilise MapGen + Portrait comme `showMap`. Demande le lieu la 1ʳᵉ fois,
      puis le mémorise (régénération déterministe ensuite). Aucune dépendance au
      topos : `MapGen` défaute à « corpo » et lit les mots-clés du lieu. */
  showSceneMap(sceneId) {
    const node = typeof Dossiers !== "undefined" ? Dossiers.get(sceneId) : null;
    if (!node) return;
    const render = (lieu) => {
      node.lieu = lieu;
      if (!node.mapSeed) node.mapSeed = Utils.uid();
      Dossiers.save();
      const accent =
        (App.editionModule && App.editionModule.mapAccent) || "#35e0e6";
      const svg = MapGen.build({
        siteType: node.siteType,
        seed: node.mapSeed,
        accent,
        title: lieu,
        subtitle: node.name,
        lieu,
      });
      Portrait.showPreview(MapGen.dataUrl(svg), `Plan — ${lieu}`);
    };
    if (node.lieu) return render(node.lieu);
    Dialog.prompt({
      title: "Lieu de la scène",
      label: "Où se passe cette scène ?",
      placeholder: "ex. entrepôt d'Ares, boîte de nuit, host de Renraku…",
      confirmLabel: "Générer le plan",
    }).then((v) => {
      if (v && v.trim()) render(v.trim());
    });
  },
  clearAll() {
    if (!this._runs.length) return;
    // FILET — la seule suppression de masse sans annulation de l'app, alors
    // que « Virer » unitaire vit en rouge derrière ⋯ : même patron que
    // `Collection.removeMany` (instantané + toastUndo).
    const snapshot = this._runs;
    this._runs = [];
    this._save();
    document.getElementById("run-list").innerHTML = "";
    toastUndo(`${snapshot.length} topos effacé${snapshot.length > 1 ? "s" : ""}.`, () => {
      this._runs = snapshot;
      this._save();
      const list = document.getElementById("run-list");
      if (!list) return;
      list.innerHTML = "";
      for (const run of this._runs) this._renderCard(run, false);
    });
  },
};

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.RunGen = RunGen;
