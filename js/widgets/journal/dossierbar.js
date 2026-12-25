"use strict";

/* ============================================================
   DOSSIER BAR — barre de dossiers partagée (sélection courante)
   ------------------------------------------------------------
   Widget d'interface monté sur plusieurs panneaux (hub + écrans
   de génération). Il détient LA sélection de dossier courante,
   partagée par tous : c'est à la fois le filtre du hub et le
   DOSSIER DE DESTINATION des écrans de génération.

   Rendu de l'arbre de la TIMELINE (campagne › run › scène) dans chaque
   conteneur monté, CRUD de dossiers, et synchronisation du registre Dossiers.

   A4-bis.3b (§4.1) : la barre ne pilote PLUS aucune appartenance de collection
   (`Collection.groups` retiré). Le casting d'un nœud se lit par CONVOCATION
   (`convenedIds` sur `node.convokes` + Factions) ; le Monde se range par tags.
   Les comptes de l'arbre = entités convoquées (`_entityCount`).

   Dépendances descendantes : Dossiers, FactionStore, les collections
   (lecture de `data.all` pour le compte « Tout »), CardRenderer._esc.
   ============================================================ */
import { CardRenderer } from "../card/cardrenderer.js";
import { Dialog } from "../kit/dialog.js";
import { DiceLog } from "../dice/dicelog.js";
import { ChronicleStore } from "../../core/chroniclestore.js";
import { ProjetStore } from "../../core/projetstore.js";
import { EncounterStore } from "../../core/encounterstore.js";
import { RelationsStore } from "../../core/relationsstore.js";
import { Dossiers } from "./dossiers.js";

export const DossierBar = {
  current: "all", // id de dossier, ou "all"
  _mounts: [], // ids de conteneurs où rendre l'arbre
  _listeners: [], // rappelés à chaque changement (hub, grilles de génération)
  _wired: false,

  // Plafond dur : 4 niveaux (racine = profondeur 0 → petit-petit-enfant = 3).
  // Au-delà, l'indentation et la charge cognitive débordent la sidebar mobile
  // (cf. mémoire project_responsive_target). Le modèle Dossiers reste illimité ;
  // c'est une limite d'UI, appliquée au rendu du bouton « + » et à la création.
  MAX_DEPTH: 3,

  /** Profondeur d'un nœud (racine = 0), en remontant les parents. Le garde-fou
      à 50 est purement défensif — move() interdit déjà les cycles. */
  _depthOf(id) {
    let depth = 0;
    let node = Dossiers.get(id);
    while (node && node.parentId != null && depth < 50) {
      depth++;
      node = Dossiers.get(node.parentId);
    }
    return depth;
  },

  _cols() {
    return [Shadows, ContactsBook, Servers, Characters];
  },

  /** À appeler une fois les collections chargées. Réconcilie le registre,
      applique la destination courante, câble la délégation, et route les
      mutations des collections vers refresh() (comptes de l'arbre + abonnés). */
  init() {
    Dossiers.load();
    this.syncDossiers();
    this._applyCurrent();
    for (const col of this._cols()) col._cfg.onChange = () => this.refresh();
    this._wire();
  },

  /** Re-rend l'arbre (comptes à jour) et notifie les vues abonnées (hub,
      grilles de génération). Appelé sur toute mutation de collection. */
  refresh() {
    this.render();
    this._notify();
  },

  mount(containerId) {
    if (!this._mounts.includes(containerId)) this._mounts.push(containerId);
  },

  subscribe(fn) {
    if (!this._listeners.includes(fn)) this._listeners.push(fn);
  },
  _notify() {
    for (const fn of this._listeners) fn();
  },

  /** Historiquement : tout groupe nommé d'une collection devenait un dossier
      (jointure par nom). Depuis VIS-16 1-bis l'appartenance est keyée par ID de
      dossier — les clés de groupe SONT des ids de nœuds (ou des orphelins
      inertes). La réconciliation par nom n'a plus lieu d'être ; l'import de
      données legacy keyées par nom est re-keyé à l'import (`backup.js`). No-op
      conservé pour ne pas toucher ses appelants. */
  syncDossiers() {},

  /* ---- Sélection & destination ---- */

  // A4-bis.3b (§4.1) : l'appartenance entité→dossier (`Collection.groups`) est
  // retirée. Les lecteurs de groupe (`_keysUnder`/`currentKeys`/`_idsForKeys`/
  // `memberIds`) ont disparu ; le casting se lit désormais par CONVOCATION
  // (`convenedIds` ci-dessous, sur `node.convokes` + Factions).

  // Clé de collection → type de nœud (PnjLookup.locate) : le pont pour filtrer
  // `convenedIds` par type sans coupler l'appelant aux instances de collection.
  _COL_TYPE: { shadows: "pnj", characters: "pj", contacts: "contact", servers: "server" },

  /** L'accesseur UNIQUE « entités convoquées » : tous les ids rattachés au
      sous-arbre d'un dossier, TOUTES collections confondues (ou filtrées par
      `types`), dédupliqués. `includeAncestors` remonte la lignée — une entité
      rangée au niveau campagne compte pour un run dessous (ce que `debrief`
      faisait à la main). Dérivé de la vérité d'appartenance (Dossiers + groups) ;
      aucun store neuf. Consommé par le graphe scopé campagne (VIS-15 B4), le
      débrief, et à terme VIS-12. */
  convenedIds(dossierId, { types = null, includeAncestors = false } = {}) {
    const cols = this._cols().filter((c) => !types || types.includes(this._COL_TYPE[c.key]));
    const ids = new Set();
    const gather = (nodeId) => {
      // Casting par RÉFÉRENCE (A4 · §3.4) : `node.convokes` résout les refs
      // d'entité directes ET le roster vivant des Factions convoquées. Seule
      // vérité depuis A4-bis.3b (l'appartenance de groupe est retirée).
      for (const c of Dossiers.convokesOf(nodeId)) {
        if (!c) continue;
        if (c.ref === "entity") ids.add(c.id);
        else if (c.ref === "faction" && typeof FactionStore !== "undefined") {
          const f = FactionStore.get(c.id);
          if (f && Array.isArray(f.members)) for (const m of f.members) ids.add(m);
        }
      }
    };
    gather(dossierId);
    if (includeAncestors) {
      let node = Dossiers.get(dossierId);
      node = node && node.parentId ? Dossiers.get(node.parentId) : null;
      for (let i = 0; node && i < 50; i++) {
        gather(node.id);
        node = node.parentId ? Dossiers.get(node.parentId) : null;
      }
    }
    // Les refs `convokes` ne sont pas cloisonnées par collection : quand un
    // `types` est demandé, on ne garde que les ids qui vivent dans les
    // collections voulues (l'appartenance de groupe était déjà type-correcte).
    if (types) {
      const allowed = new Set();
      for (const col of cols) for (const e of col.data.all || []) allowed.add(e.id);
      return [...ids].filter((id) => allowed.has(id));
    }
    return [...ids];
  },

  /** Compte affiché dans l'arbre : nombre d'entités CONVOQUÉES par un nœud
      (A4-bis.3b — remplace le comptage par appartenance de groupe). Pour la
      racine « Tout », la taille de la bibliothèque (toutes collections). */
  _entityCount(nodeId) {
    if (nodeId === "all")
      return this._cols().reduce((n, col) => n + ((col.data && col.data.all.length) || 0), 0);
    return this.convenedIds(nodeId).length;
  },

  /** VIS-9 — miroir « Convoqué dans » : nœuds Dossiers qui CONVOQUENT l'entité
      `id`, directement (ref entité) ou via une Faction dont elle est membre.
      Lecture seule, dérivé de `node.convokes` + `FactionStore` (A4-bis.3b : plus
      d'appartenance de groupe). */
  dossiersOf(id) {
    const factionIds =
      typeof FactionStore !== "undefined"
        ? new Set(FactionStore.factionsOf(id).map((f) => f.id))
        : new Set();
    return Dossiers.list().filter((d) =>
      (d.convokes || []).some(
        (c) =>
          c &&
          ((c.ref === "entity" && c.id === id) ||
            (c.ref === "faction" && factionIds.has(c.id))),
      ),
    );
  },

  /** Nœud dossier sélectionné, ou null pour « Tout ». */
  currentNode() {
    return this.current === "all" ? null : Dossiers.get(this.current);
  },

  /** A4-bis.3b : NO-OP. Posait jadis le dossier courant comme destination de
      rangement (`col.currentGroup`) pour la génération. L'appartenance de
      dossier étant retirée (§4.1), il n'y a plus de destination à propager — le
      Monde ne se range plus, le casting se convoque. Conservé en stub inoffensif
      pour ne pas disperser la suppression sur ses cinq sites d'appel. */
  _applyCurrent() {},

  select(id) {
    this.current = id;
    this._applyCurrent();
    // Miroir vers la vérité unique `App.context` (persistée). Réentrée
    // inoffensive au boot (App.context.load → select → setDossier garde sur
    // l'égalité). Adaptateur progressif : `current` reste la source lue par le
    // code en place, `App.context` s'ajoute au-dessus.
    if (typeof App !== "undefined" && App.context) App.context.setDossier(id);
    this.render();
    this._notify();
  },

  /* ---- Rendu ---- */
  render() {
    this.syncDossiers();
    for (const id of this._mounts) this._renderInto(id);
    // Garde le fil d'Ariane en phase avec tout changement de la barre
    // (renommage, suppression, comptes) — App.context détient le focus, la
    // barre en est un miroir d'affichage.
    if (typeof App !== "undefined" && App.context) App.context.render();
  },

  _renderInto(containerId) {
    const box = document.getElementById(containerId);
    if (!box) return;
    const allActive = this.current === "all" ? "active" : "";
    let html = `<div class="cluster group-item ${allActive}" data-dossier-bar data-action="switch-dossier" data-dossier="all">
      <span class="group-item-icon">◈</span>
      <span class="group-item-name">Tout</span>
      <span class="group-item-count">${this._entityCount("all")}</span>
    </div>`;
    // A2b — plus de nœud « ★ Favoris » réservé : l'épingle est un tag de
    // l'entité (`Tags.PINNED`), plus un dossier. La barre ne liste que les
    // vrais dossiers.
    for (const d of Dossiers.roots()) {
      html += this._nodeTreeHtml(d, 0);
    }
    box.innerHTML = html;
  },

  /** Un nœud puis tous ses descendants, en profondeur (DFS), indentés par
      `depth`. La hiérarchie de données est illimitée ; seul le rendu du
      bouton « + » est plafonné (cf. MAX_DEPTH), pas le parcours. */
  _nodeTreeHtml(node, depth) {
    let html = this._nodeHtml(node, depth);
    for (const child of Dossiers.children(node.id)) {
      html += this._nodeTreeHtml(child, depth + 1);
    }
    return html;
  },

  /** Ligne de l'arbre : dossier (racine) ou sous-groupe (isSub). */
  _nodeHtml(node, depth) {
    const active = this.current === node.id ? "active" : "";
    const nameEsc = CardRenderer._esc(node.name);
    const isSub = depth > 0;
    const sub = isSub ? " group-subitem" : "";
    // Indent piloté par --depth (clampé au plafond visuel), pas un handler.
    const style = isSub ? ` style="--depth:${Math.min(depth, this.MAX_DEPTH)}"` : "";
    // « + » masqué au dernier niveau : un enfant dépasserait MAX_DEPTH.
    const addBtn = depth < this.MAX_DEPTH
      ? `<button class="btn-icon-tiny" data-dossier-bar data-action="add-subgroup" data-parent="${node.id}" title="Nouveau sous-groupe">+</button>`
      : "";
    // Pastille de type (hiérarchie de campagne) : le glyphe du slot d'icône
    // signale campagne/run ; un dossier non typé garde son glyphe de position
    // (▸/↳). Réutilise le slot existant — aucun CSS neuf.
    const posIcon = isSub ? "↳" : "▸";
    const icon =
      node.kind === "campaign" ? "❖"
        : node.kind === "run" ? "◆"
          : node.kind === "scene" ? "▷"
            : posIcon;
    const kindTitle =
      node.kind === "campaign" ? "Campagne"
        : node.kind === "run" ? "Run"
          : node.kind === "scene" ? "Scène"
            : "";
    // Typage a posteriori (menu ⋯) — réutilise le popover .card-menu déjà câblé
    // (CardMenu.bindDelegation) : aucun CSS ni handler neuf, juste des items
    // data-action="set-kind" pris par la délégation de cette barre.
    const kindItem = (k, label) =>
      `<button type="button" role="menuitem" class="card-menu-item" data-dossier-bar data-action="set-kind" data-kind="${k}" data-dossier="${node.id}">${node.kind === k ? "✓ " : ""}${label}</button>`;
    // R4 : geste « rencontre » (ouvrir/fermer), seul concept d'UI neuf de ce
    // chantier — un seul item, réutilise le même popover ⋯ que le typage
    // (aucun CSS/handler neuf). Visible seulement sur un dossier « run ».
    // Cible unique `Encounter.sceneTarget` (partagée avec Jouer et la carte
    // de topos) : un run dont une scène tourne propose « Fermer », pas « Ouvrir ».
    const cible = node.kind === "run" ? Encounter.sceneTarget(node.id) : null;
    const rencontreItem =
      cible
        ? cible.status === "live"
          ? `<button type="button" role="menuitem" class="card-menu-item" data-dossier-bar data-action="close-rencontre" data-dossier="${node.id}">⏹ Fermer la scène</button>`
          : `<button type="button" role="menuitem" class="card-menu-item" data-dossier-bar data-action="open-rencontre" data-dossier="${cible.id}">▶ ${cible.status === "stashed" ? "Rouvrir" : "Ouvrir"} la scène</button>`
        : "";
    // VIS-16 étape 1 : créer une scène (cellule de jeu) sous un run. Réutilise
    // le popover ⋯ et la délégation existants — aucun CSS ni handler neuf.
    const sceneItem =
      node.kind === "run"
        ? `<button type="button" role="menuitem" class="card-menu-item" data-dossier-bar data-action="add-scene" data-dossier="${node.id}">▷ Nouvelle scène</button>`
        : "";
    // VIS-16 étape 5 : dupliquer une campagne pour la mener avec une autre équipe
    // (copie de la prépa, état de jeu vierge). Réservé aux campagnes.
    const duplicateItem =
      node.kind === "campaign"
        ? `<button type="button" role="menuitem" class="card-menu-item" data-dossier-bar data-action="duplicate-dossier" data-dossier="${node.id}">⎘ Dupliquer (autre équipe)</button>`
        : "";
    const typeMenu = `<button type="button" class="card-kebab btn-icon-tiny" data-card-menu-toggle aria-haspopup="true" aria-expanded="false" title="Type de dossier" aria-label="Type de dossier">⋯</button>
        <div class="stack card-menu" role="menu" hidden>
          ${kindItem("campaign", "Campagne")}
          ${kindItem("run", "Run")}
          ${node.kind ? `<button type="button" role="menuitem" class="card-menu-item" data-dossier-bar data-action="set-kind" data-kind="" data-dossier="${node.id}">Retirer le type</button>` : ""}
          ${sceneItem}
          ${duplicateItem}
          ${rencontreItem}
        </div>`;
    return `<div class="cluster group-item${sub} ${active}"${style} data-dossier-bar data-action="switch-dossier" data-dossier="${node.id}">
      <span class="group-item-icon"${kindTitle ? ` title="${kindTitle}"` : ""}>${icon}</span>
      <span class="group-item-name">${nameEsc}</span>
      <span class="group-item-count">${this._entityCount(node.id)}</span>
      <span class="cluster group-item-actions">
        ${addBtn}
        <button class="btn-icon-tiny" data-dossier-bar data-action="rename-dossier" data-dossier="${node.id}" title="Renommer">✎</button>
        <button class="btn-icon-tiny danger" data-dossier-bar data-action="remove-dossier" data-dossier="${node.id}" title="Supprimer">✕</button>
        ${typeMenu}
      </span>
    </div>`;
  },

  /* ---- CRUD (cascade sur les collections, jointure par nom) ---- */
  addDossier() {
    // 1b : le « + » demande d'abord le TYPE — la structure Campagne › Run ›
    // Scène veut du typé par défaut — puis le nom, et crée le dossier DÉJÀ
    // typé (au lieu de « créer neutre puis typer via ⋯ »). La création reste
    // côté Dossiers (propriétaire de l'arbre) ; « Jouer » n'y touche pas.
    Dialog.choose({
      title: "Nouveau dossier",
      message: "Quel type ?",
      options: [
        { value: "run", label: "◆ Nouveau run", primary: true },
        { value: "campaign", label: "❖ Nouvelle campagne" },
        { value: "plain", label: "Dossier simple" },
      ],
    }).then((choice) => {
      if (!choice) return;
      this._createDossier(choice === "plain" ? null : choice);
    });
  },

  /** Prompte le nom puis crée un dossier, optionnellement typé run/campaign
      (jointure par nom inchangée). Appelé par le choix de type du « + ». */
  _createDossier(kind) {
    Dialog.prompt({
      title:
        kind === "campaign"
          ? "Nouvelle campagne"
          : kind === "run"
            ? "Nouveau run"
            : "Nouveau dossier",
      label: `Nom ${kind === "campaign" ? "de la campagne" : kind === "run" ? "du run" : "du dossier"}`,
      placeholder:
        kind === "run"
          ? "ex. Extraction Aztechnology…"
          : kind === "campaign"
            ? "ex. Chronique de Seattle…"
            : "ex. Équipe A…",
      confirmLabel: "Créer",
    }).then((name) => {
      if (!name || !name.trim()) return;
      const clean = name.trim();
      if (Dossiers.list().some((d) => d.name === clean)) {
        toast("Ce dossier existe déjà.", "warning");
        return;
      }
      const d = Dossiers.add(clean, null, kind);
      if (d) this.select(d.id);
      toast(
        `« ${clean} » créé${kind === "campaign" ? "e" : ""}${kind === "run" ? " (run ◆)" : kind === "campaign" ? " (campagne ❖)" : ""}.`,
      );
    });
  },

  addSubgroup(parentId) {
    if (this._depthOf(parentId) >= this.MAX_DEPTH) {
      toast("Profondeur maximale atteinte (4 niveaux).", "warning");
      return;
    }
    Dialog.prompt({
      title: "Nouveau sous-groupe",
      label: "Nom du sous-groupe",
      confirmLabel: "Créer",
    }).then((name) => {
      if (!name || !name.trim()) return;
      const clean = name.trim();
      if (Dossiers.list().some((x) => x.name === clean)) {
        toast("Ce nom existe déjà.", "warning");
        return;
      }
      const d = Dossiers.add(clean, parentId);
      if (d) this.select(d.id);
      toast(`Sous-groupe « ${clean} » créé.`);
    });
  },

  /** VIS-16 étape 1 : crée une scène (nœud typé `scene`) sous un run. La scène
      est la cellule de jeu — son cast et ses outils s'y rattacheront par
      référence (étapes 2-3). Réutilise l'unicité de nom (l'appartenance des
      collections se joint par nom de dossier). */
  addScene(runId) {
    const run = Dossiers.get(runId);
    if (!run || run.kind !== "run") return;
    if (this._depthOf(runId) >= this.MAX_DEPTH) {
      toast("Profondeur maximale atteinte (4 niveaux).", "warning");
      return;
    }
    Dialog.prompt({
      title: "Nouvelle scène",
      label: "Nom de la scène",
      placeholder: "ex. La rencontre au marché…",
      confirmLabel: "Créer",
    }).then((name) => {
      if (!name || !name.trim()) return;
      const clean = name.trim();
      // Noms de scène NON uniques (appartenance par id, VIS-16 1-bis) : deux
      // runs peuvent avoir chacun « La rencontre ».
      const d = Dossiers.add(clean, runId, "scene");
      if (d) this.select(d.id);
      toast(`Scène « ${clean} » créée (▷).`);
    });
  },

  renameDossier(id) {
    const d = Dossiers.get(id);
    if (!d) return;
    const oldName = d.name;
    Dialog.prompt({
      title: "Renommer",
      label: "Nouveau nom",
      value: oldName,
      confirmLabel: "Renommer",
    }).then((input) => {
      if (!input || !input.trim() || input.trim() === oldName) return;
      const newName = input.trim();
      if (Dossiers.list().some((x) => x.name === newName)) {
        toast("Ce nom existe déjà.", "warning");
        return;
      }
      Dossiers.rename(id, newName);
      // VIS-16 1-bis : l'appartenance est keyée par ID → renommer ne change
      // qu'un libellé, aucune migration de clé de groupe (fin de la casse
      // silencieuse au renommage, cf. mémoire identités-SIN).
      this._applyCurrent();
      this.render();
      this._notify();
    });
  },

  /** Type (ou dé-type) un dossier dans la hiérarchie de campagne. Additif —
      n'affecte ni les membres ni les groupes des collections, seulement la
      structure Dossiers. */
  setDossierKind(id, kind) {
    const d = Dossiers.get(id);
    if (!d) return;
    Dossiers.setKind(id, kind);
    this.render();
    this._notify();
    toast(
      kind === "campaign"
        ? `« ${d.name} » est une campagne.`
        : kind === "run"
          ? `« ${d.name} » est un run.`
          : `Type retiré de « ${d.name} ».`,
    );
  },

  removeDossier(id) {
    const d = Dossiers.get(id);
    if (!d) return;
    const isParent = Dossiers.children(id).length > 0;
    // VIS-16 Failsafe (CODIR 2026-07-31, décision 3) : la suppression emporte
    // les rencontres RANGÉES du sous-arbre. On les compte AVANT pour que la
    // confirmation dise ce qui part — supprimer un run cascade sur ses scènes,
    // et le MJ ne doit pas l'apprendre après coup.
    const doomed = Dossiers.descendantIds(id);
    const stashed = EncounterStore.countIn(doomed);
    const evts = ChronicleStore.compter(doomed);
    const msg =
      (isParent
        ? `Supprimer « ${d.name} » et ses sous-groupes ? (Le contenu reste dans la bibliothèque.)`
        : `Supprimer « ${d.name} » ? (Le contenu reste dans la bibliothèque.)`) +
      (stashed
        ? stashed > 1
          ? `\n\n⚠ ${stashed} scènes rangées seront également supprimées.`
          : `\n\n⚠ 1 scène rangée sera également supprimée.`
        : "") +
      (evts
        ? evts > 1
          ? `\n\n⚠ ${evts} événements de la chronologie seront également supprimés.`
          : `\n\n⚠ 1 événement de la chronologie sera également supprimé.`
        : "");
    Dialog.confirm({
      title: "Supprimer le dossier",
      message: msg,
      confirmLabel: "Supprimer",
      danger: true,
    }).then((ok) => {
      if (!ok) return;
      // A4-bis.3b : supprimer un dossier ne touche plus aucune appartenance de
      // collection (retirée) — seul le nœud Dossiers part ; ses `convokes`
      // s'en vont avec lui. Le contenu du Monde reste intact.
      // La purge du stash, elle, est SILENCIEUSE (le MJ vient de la confirmer).
      EncounterStore.purge(doomed);
      const evenements = ChronicleStore.purger(doomed);
      ProjetStore.purger(doomed);
      // Contacts grillés et faveurs partent d'une campagne ; un événement a ses liens.
      RelationsStore.purgeEntities(new Set([...doomed, ...evenements]));
      Dossiers.remove(id);
      if (!Dossiers.has(this.current)) this.current = "all";
      this._applyCurrent();
      this.render();
      this._notify();
    });
  },

  /** VIS-16 étape 5 — duplique une campagne pour une autre équipe : copie la
      structure (Dossiers.duplicateSubtree). Le casting PAR RÉFÉRENCE (`convokes`)
      est recopié sur les nouveaux nœuds par `duplicateSubtree` (A4/§5.4) — les
      Factions ne bougent pas, les acteurs non plus. A4-bis.3b : plus aucune
      appartenance de groupe à re-pointer. Aucun état de jeu (Encounter) copié :
      la partie repart vierge. */
  duplicateDossier(id) {
    const node = Dossiers.get(id);
    if (!node || node.kind !== "campaign") return;
    const res = Dossiers.duplicateSubtree(id);
    if (!res) return;
    this.render();
    this._notify();
    toast(`« ${node.name} » dupliqué — nouvelle partie, prépa copiée.`);
  },

  _wire() {
    if (this._wired) return;
    this._wired = true;
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-dossier-bar][data-action]");
      if (!el) return;
      switch (el.dataset.action) {
        case "switch-dossier":
          this.select(el.dataset.dossier);
          break;
        case "add-dossier":
          this.addDossier();
          break;
        case "add-subgroup":
          this.addSubgroup(el.dataset.parent);
          break;
        case "add-scene":
          this.addScene(el.dataset.dossier);
          break;
        case "rename-dossier":
          this.renameDossier(el.dataset.dossier);
          break;
        case "remove-dossier":
          this.removeDossier(el.dataset.dossier);
          break;
        case "duplicate-dossier":
          this.duplicateDossier(el.dataset.dossier);
          break;
        case "set-kind":
          this.setDossierKind(el.dataset.dossier, el.dataset.kind || null);
          break;
        case "open-rencontre":
          Passage.lancer(el.dataset.dossier);
          break;
        case "close-rencontre":
          this.closeRencontre(el.dataset.dossier);
          break;
      }
    });
  },

  /** R4 : geste unifiant « ouvrir la rencontre » — restaure la scène (init +
      serveur lié, R1), pose le contexte (filtre journal des jets R3, dossier
      courant → carnet R2 qui s'ouvre dessus), ouvre le tracker. Aucune
      nouvelle entrée de nav : le tracker est l'overlay déjà existant. */
  async openRencontre(dossierId) {
    if (!dossierId) return false;
    // `restore` est un passage idempotent et peut être refusé (scène sans
    // run à écraser) : on n'ouvre et ne pose le contexte qu'après son accord.
    const ok = await Encounter.restore(dossierId);
    if (!ok) return false;
    this.select(dossierId); // dossier courant = carnet courant (R2)
    Encounter.open();
    toast(`Scène « ${Dossiers.nameOf(dossierId) || "?"} » ouverte.`);
    return true;
  },

  /** Fermer la rencontre : snapshot (R1) + retrait du contexte actif. Sur un
      run, offre la suite de la trame, sinon le débrief (VIS-7) — proposés, jamais
      imposés (toastAction, socle VIS-2 ; Passage et Debrief lu en global pour éviter un cycle
      d'import dossierbar ↔ debrief). */
  closeRencontre(dossierId) {
    if (!dossierId) return;
    const rangee = Encounter.sceneStatus(dossierId) === "live" ? Encounter.activeDossierId : dossierId;
    Encounter.stash(dossierId);
    if (DiceLog._filter === DiceLog._ENCOUNTER_FILTER) DiceLog._filter = "all";
    Encounter.close();
    this.render();
    const runId = Dossiers.runOf(dossierId);
    // La scène rangée, pas le run : c'est elle que le MJ vient de quitter.
    const name = Dossiers.nameOf(rangee) || "?";
    if (runId && typeof Passage !== "undefined" && Passage.apresRangement(runId, name)) return;
    if (Dossiers.kindOf(dossierId) === "run" && typeof Debrief !== "undefined") {
      toastAction(`Scène « ${name} » rangée.`, "Débriefer", () =>
        Debrief.open(dossierId),
      );
    } else {
      toast(`Scène « ${name} » rangée.`);
    }
  },
};

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.DossierBar = DossierBar;
