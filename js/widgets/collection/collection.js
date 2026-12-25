"use strict";

/* ============================================================
   COLLECTION — socle des collections persistées avec groupes
   ------------------------------------------------------------
   Brique commune à Shadows (PNJ), ContactsBook (contacts) et
   Servers (serveurs). Chaque contrôleur de domaine crée UNE
   instance via Collection.create(config) et lui délègue :
   persistance, CRUD de groupes, filtre, rendu sidebar + grille
   et délégation d'événements (data-*).

   La brique ne connaît AUCUN contrôleur : toutes les différences
   (clés Storage, ids DOM, libellés, champs de filtre, rendu de
   carte, entités liées) arrivent par configuration. Sa dépendance
   sortante principale est Storage (persistance), descendante.

   NB (A4-bis, §4.1) : le rangement du Monde par appartenance de dossier
   (`data.groups` + GroupPicker + FileRail + rail/CRUD de groupe) a été RETIRÉ.
   Le Monde se range par TAGS et Factions ; le casting d'un run se convoque
   (`Dossiers.convoke`). La collection ne persiste plus que `data.all`.
   ============================================================ */
import { BulkBar } from "./bulkbar.js";
import { CardRenderer } from "../card/cardrenderer.js";
import { Dialog } from "../kit/dialog.js";
import { Storage } from "../../core/storage.js";
import { Utils } from "../../core/utils.js";

export const Collection = {
  // A2b — l'épingle « Favoris » n'est plus un nœud Dossiers réservé mais le tag
  // réservé `Tags.PINNED` (écrit via `UI.togglePin`, lu via `UI.isPinned`). Plus
  // de `FAV_GROUP`/`favId`/`ensureFavId` : l'épingle voyage sur l'entité.

  /**
   * @param {object} config
   *   key           identifiant court, porté par data-collection="..."
   *   storageKeys   { all, groups } — clés brutes possédées par Storage
   *   dom           { grid, sidebar, label } — ids des conteneurs
   *   labels        libellés FR (voir _defaults ci-dessous)
   *   searchFields  (entity) => string[] — champs indexés par le filtre
   *   renderCard    (entity, ctx) => HTMLElement — corps de carte (domaine)
   *   linked        { isChild, ownerOf, renderChild } | null — entités liées
   *                 sœurs dans data.all (ex : véhicules d'un PNJ)
   *   renderTrailing (entity) => HTMLElement | null — entité liée unique
   *                 imbriquée dans l'entité, pas sœur (ex : spider d'un serveur)
   *   footerSelector sélecteur CSS du footer de carte où ancrer le
   *                 déclencheur de groupes (défaut : ".pnj-card-footer")
   *   combatEligible true si ces entités peuvent rejoindre le
   *                 suivi de combat — affiche le bouton dédié de la
   *                 barre de sélection multiple (Shadows/Characters).
   */
  create(config) {
    const labels = Object.assign({}, this._defaults, config.labels || {});

    const col = {
      key: config.key,
      _cfg: config,
      _labels: labels,
      _wired: false,

      data: { all: [] },
      filterText: "",
      _selected: new Set(), // ids sélectionnés, éphémère (pas de Storage)

      /* ---- Persistance (A4-bis.3b : plus de `data.groups` ni de clé
         `<col>_groups` — l'appartenance de dossier est retirée, §4.1). ---- */
      load() {
        this.data.all = Storage.get(config.storageKeys.all, []);
      },
      save() {
        return Storage.set(config.storageKeys.all, this.data.all);
      },

      /* ---- Suppression générique (cascade sur les entités liées) ---- */
      remove(id) {
        const entity = this.data.all.find((e) => e.id === id);
        const doomed = new Set([id]);
        const linked = config.linked;
        if (linked) {
          for (const e of this.data.all) {
            if (linked.isChild(e) && linked.ownerOf(e) === id) doomed.add(e.id);
          }
        }
        // Instantané pour l'annulation, capturé AVANT filtrage : chaque entité
        // retirée avec sa position d'origine dans data.all (le maître et ses
        // entités liées partent ensemble).
        const snapshot = [];
        this.data.all.forEach((e, i) => {
          if (doomed.has(e.id)) snapshot.push({ entity: e, index: i });
        });

        this.data.all = this.data.all.filter((e) => !doomed.has(e.id));
        this.save();
        // Intégrité : les arêtes incidentes (liens contact…) partent avec
        // l'entité, mais sont capturées pour être rendues à l'annulation.
        const purgedEdges =
          typeof RelationsStore !== "undefined" ? RelationsStore.purgeEntities(doomed) : [];
        const purgedFactions =
          typeof FactionStore !== "undefined" ? FactionStore.purgeEntities(doomed) : [];
        // S2b — le cast d'une étape de trame laisse une ref d'entité pendante :
        // on la purge (rendue à l'annulation, comme rosters/convokes).
        const purgedCast =
          typeof ScenarioStore !== "undefined" ? ScenarioStore.purgeEntities(doomed) : [];
        // A4/§3.1 — une entité convoquée sur un run laisse une ref pendante :
        // on la purge (rendue à l'annulation, comme les arêtes/rosters).
        const purgedConvokes =
          typeof Dossiers !== "undefined" ? Dossiers.purgeConvokedEntities(doomed) : [];
        this.render();
        if (!entity) return;

        const restore = () => {
          // Ré-insertion aux index d'origine, en ordre croissant : chaque
          // splice replace l'entité dans son créneau exact.
          snapshot
            .slice()
            .sort((a, b) => a.index - b.index)
            .forEach(({ entity, index }) => {
              this.data.all.splice(
                Math.min(index, this.data.all.length),
                0,
                entity,
              );
            });
          this.save();
          if (typeof RelationsStore !== "undefined") RelationsStore.addEdges(purgedEdges);
          if (typeof FactionStore !== "undefined") FactionStore.addMemberships(purgedFactions);
          if (typeof ScenarioStore !== "undefined") ScenarioStore.addMemberships(purgedCast);
          if (typeof Dossiers !== "undefined") Dossiers.addConvokes(purgedConvokes);
          this.render();
        };
        toastUndo(labels.removed(entity), restore);
      },

      /** Suppression en masse : même mécanique que remove() mais
          un seul snapshot fusionné + un seul toastUndo pour N entités
          (au lieu de N appels empilés qui s'écraseraient l'un l'autre). */
      /** Retire sans message ni annulation : celui qui a créé ces fiches
          défait son propre geste (`RunGen.retirerRun`). */
      retirerSansBruit(ids) {
        if (!ids.size) return;
        this.data.all = this.data.all.filter((e) => !ids.has(e.id));
        this.save();
        RelationsStore.purgeEntities(ids);
        FactionStore.purgeEntities(ids);
        ScenarioStore.purgeEntities(ids);
        Dossiers.purgeConvokedEntities(ids);
        this.render();
      },
      removeMany(ids) {
        const doomed = new Set(ids);
        const linked = config.linked;
        if (linked) {
          for (const e of this.data.all) {
            if (linked.isChild(e) && doomed.has(linked.ownerOf(e))) doomed.add(e.id);
          }
        }
        const snapshot = [];
        this.data.all.forEach((e, i) => {
          if (doomed.has(e.id)) snapshot.push({ entity: e, index: i });
        });
        if (!snapshot.length) return;

        this.data.all = this.data.all.filter((e) => !doomed.has(e.id));
        this.save();
        const purgedEdges =
          typeof RelationsStore !== "undefined" ? RelationsStore.purgeEntities(doomed) : [];
        const purgedFactions =
          typeof FactionStore !== "undefined" ? FactionStore.purgeEntities(doomed) : [];
        const purgedCast =
          typeof ScenarioStore !== "undefined" ? ScenarioStore.purgeEntities(doomed) : [];
        const purgedConvokes =
          typeof Dossiers !== "undefined" ? Dossiers.purgeConvokedEntities(doomed) : [];
        this.render();

        const restore = () => {
          snapshot
            .slice()
            .sort((a, b) => a.index - b.index)
            .forEach(({ entity, index }) => {
              this.data.all.splice(Math.min(index, this.data.all.length), 0, entity);
            });
          this.save();
          if (typeof RelationsStore !== "undefined") RelationsStore.addEdges(purgedEdges);
          if (typeof FactionStore !== "undefined") FactionStore.addMemberships(purgedFactions);
          if (typeof ScenarioStore !== "undefined") ScenarioStore.addMemberships(purgedCast);
          if (typeof Dossiers !== "undefined") Dossiers.addConvokes(purgedConvokes);
          this.render();
        };
        const n = snapshot.length;
        toastUndo(
          n === 1 ? labels.removed(snapshot[0].entity) : `${n} entités supprimées.`,
          restore,
        );
      },

      /* ---- Sélection multiple ---- */
      toggleSelect(id, checked) {
        if (checked) this._selected.add(id);
        else this._selected.delete(id);
        const input = document.querySelector(
          `[data-collection="${this.key}"][data-action="toggle-select"][data-id="${id}"]`,
        );
        const card = input && input.closest(".bulk-selectable");
        if (card) card.classList.toggle("bulk-selected", checked);
        BulkBar.update(this);
      },
      selectedIds() {
        return [...this._selected];
      },
      clearSelection() {
        this._selected.clear();
        this.render();
        BulkBar.update(this);
      },

      /* ---- Groupes : RETIRÉS (A4-bis.3b, §4.1) ----
         Le CRUD de groupe (add/remove/rename/toggleGroup), l'accesseur
         `groupsOf`, `switchGroup` et le rail du socle (`_renderSidebar`) ont
         disparu avec `data.groups`. Le Monde se range par TAGS et Factions ; le
         casting d'un run se CONVOQUE (`Dossiers.convoke`). Le rangement en masse
         (`fileInto`/`addManyToGroup`, BulkBar « Déplacer vers », glisser-vers-rail
         FileRail) était déjà parti en A4-bis.2. */

      /* ---- Filtre de recherche ---- */
      setFilter(v) {
        this.filterText = v || "";
        this._renderGrid();
      },
      // `words` = requête déjà normalisée et découpée (calculée UNE fois par
      // _renderGrid, hors de la boucle de filtrage). Ne normalise plus ici que
      // le foin propre à l'entité.
      _matchesFilter(entity, words) {
        if (!words.length) return true;
        const hay = Utils.searchNorm(
          config.searchFields(entity).filter(Boolean).join(" "),
        );
        return words.every((word) => hay.includes(word));
      },

      /* ---- Rendu ---- */
      render() {
        // Toute mutation de data.all passe par save()+render() : on invalide
        // ici le cache childrenByOwner. La frappe du filtre passe par
        // setFilter → _renderGrid (jamais render()), donc le cache survit aux
        // frappes successives et data.all n'est plus rebalayé à chaque touche.
        this._childrenByOwner = null;
        this._wire();
        this._renderGrid();
        // Notifie un agrégateur éventuel (ex : Hub) qu'une mutation a eu
        // lieu, sans que le socle connaisse la couche haute : c'est elle
        // qui injecte le callback via config.onChange.
        if (config.onChange) config.onChange();
      },

      // A4-bis.3b : `_renderSidebar` (rail de groupe du socle) retiré — il était
      // déjà mort (aucun conteneur `config.dom.sidebar` en DOM). La navigation du
      // Monde se fait par tags (Hub) ; la timeline du Jeu par la DossierBar.

      _renderGrid() {
        const grid = document.getElementById(config.dom.grid);
        if (!grid) return;
        grid.innerHTML = "";

        // A4-bis.3b : toute la bibliothèque (plus de filtrage par `currentGroup`).
        let list = this.data.all;
        // Le plus récent en premier (data.all reste en ordre d'insertion).
        list = list.slice().reverse();
        const unfiltered = list.length;
        // Requête normalisée calculée une seule fois pour toute la liste.
        const q = Utils.searchNorm(this.filterText).trim();
        const words = q ? q.split(/\s+/) : [];
        list = list.filter((e) => this._matchesFilter(e, words));

        if (!list.length) {
          grid.innerHTML =
            unfiltered > 0 && this.filterText.trim()
              ? `<div class="empty-state">
                  <span class="empty-state-title">Aucun résultat</span>
                  ${labels.noMatch(CardRenderer._esc(this.filterText.trim()))}
                  <button type="button" class="btn-secondary btn-small empty-state-cta" data-action="clear-filter" data-collection="${this.key}">Effacer les filtres</button>
                </div>`
              : this.emptyHtml();
          return;
        }

        this._renderList(grid, list);
      },

      /** L'état « vide primo » de la collection (DESIGN-SYSTEM § 6.7) : titre,
          phrase, et l'action reine de l'écran (`labels.emptyCta`, câblée par la
          délégation du panneau — le même `data-action` que la barre). Partagé
          entre la grille propre (`_renderGrid`) et les écrans de génération
          (`ContactsBook`/`Servers._renderGenGrid`), qui n'avaient AUCUN état
          vide : un formulaire nu au-dessus d'une grille nue (CODIR 2026-09-03, D9). */
      emptyHtml() {
        const cta = labels.emptyCta
          ? `<button type="button" class="btn-primary btn-small empty-state-cta" data-action="${labels.emptyCta.action}">${labels.emptyCta.label}</button>`
          : "";
        return `<div class="empty-state">
          <span class="empty-state-title">${labels.emptyTitle}</span>
          ${labels.emptyBody}
          ${cta}
        </div>`;
      },

      /** Rend une liste d'entités (déjà filtrée/ordonnée) dans un conteneur,
          avec déclencheur de groupes, entités liées et entité imbriquée.
          Extrait de _renderGrid pour être réutilisable par un agrégateur
          externe (Hub) qui rend les membres d'un dossier hors de la grille
          propre à la collection. */
      _renderList(grid, list, context) {
        // Point d'entrée commun à _renderGrid ET renderMembers (Hub, écrans
        // de génération) : y poser _wire() garantit la délégation (dont le
        // glisser-déposer B1) même pour les collections qui n'appellent
        // jamais render() sur ce chemin (Characters évite l'appel exprès,
        // cf. son initPanel, pour ne pas boucler avec l'onChange DossierBar).
        this._wire();
        const linked = config.linked;
        // Les entités liées suivent la carte de leur maître. Table mémoïsée :
        // reconstruite seulement après une mutation (render() remet à null),
        // pas à chaque frappe du filtre.
        if (!this._childrenByOwner) {
          const map = {};
          if (linked) {
            for (const e of this.data.all) {
              if (linked.isChild(e)) (map[linked.ownerOf(e)] ||= []).push(e);
            }
          }
          this._childrenByOwner = map;
        }
        const childrenByOwner = this._childrenByOwner;

        for (const entity of list) {
          if (linked && linked.isChild(entity)) continue; // rendue sous son maître
          const card = config.renderCard(entity, {
            collection: this,
            context,
          });
          this._appendPinTrigger(card, entity.id);
          this._appendReorderHandle(card, entity.id);
          this._appendSelectCheckbox(card, entity.id);
          grid.appendChild(card);
          for (const child of childrenByOwner[entity.id] || []) {
            grid.appendChild(linked.renderChild(child));
          }
          // Entité liée unique, imbriquée dans l'entité (ex : spider
          // d'un serveur) plutôt que sœur dans data.all.
          if (config.renderTrailing) {
            const extra = config.renderTrailing(entity);
            if (extra) grid.appendChild(extra);
          }
        }
      },

      /** Rend, dans un conteneur fourni, les entités dont l'id est listé
          (les plus récentes d'abord, comme la grille propre). Utilisé par
          le Hub pour composer une section par type dans une vue de dossier.
          `context` (ex. "library") descend jusqu'au rendu de carte pour
          adapter la densité à l'usage (consultation vs génération). */
      renderMembers(grid, ids, context) {
        const set = new Set(ids);
        const list = this.data.all.filter((e) => set.has(e.id));
        this._renderList(grid, list.slice().reverse(), context);
      },

      /** Épingle rapide (A2b) dans le pied de carte : bascule le tag réservé
          `Tags.PINNED`, lu via `UI.isPinned` (l'épingle vit sur l'entité, plus de
          nœud « Favoris »). A4-bis.2 a retiré la puce « Groupes » (GroupPicker) qui
          l'accompagnait : le rangement du Monde se fait par TAGS/Factions, plus par
          appartenance de dossier. Réutilise la classe `group-picker-trigger`
          (géométrie du pied), aucun CSS neuf. */
      _appendPinTrigger(card, id) {
        const footer = card.querySelector(
          config.footerSelector || ".pnj-card-footer",
        );
        if (!footer) return;
        const pinned = typeof UI !== "undefined" && UI.isPinned(id);
        const pin = document.createElement("button");
        pin.type = "button";
        pin.className = "cluster group-picker-trigger" + (pinned ? " has-groups" : "");
        pin.title = pinned ? "Retirer des favoris" : "Épingler aux favoris";
        pin.dataset.collection = this.key;
        pin.dataset.action = "toggle-pin";
        pin.dataset.id = id;
        pin.innerHTML = `<span class="group-picker-trigger-icon">★</span>`;
        footer.prepend(pin);
      },

      /** Poignée de réorganisation (Vague B1), dans le pied-gauche à côté de
          ★ — jamais de contrôle au repos (doctrine « Chrome de carte »),
          révélée uniquement par la classe `reordering` sur <body> (posée
          par ReorderMode). Un vrai <button> focusable : les flèches ↑/↓ au
          clavier sont le canal d'accessibilité de base, le glisser au
          pointeur/doigt est l'enrichissement progressif par-dessus. */
      _appendReorderHandle(card, id) {
        const footer = card.querySelector(
          config.footerSelector || ".pnj-card-footer",
        );
        if (!footer) return;
        card.dataset.reorderId = id;
        const handle = document.createElement("button");
        handle.type = "button";
        handle.className = "reorder-handle";
        handle.title = "Glisser pour réordonner (ou flèches ↑/↓)";
        handle.setAttribute("aria-label", "Réordonner");
        handle.textContent = "⠿";
        footer.prepend(handle);
      },

      /** Case à cocher de sélection multiple, en coin de carte —
          la classe marqueur passe la carte en position:relative, générique
          quel que soit le renderer de carte utilisé par le domaine. */
      _appendSelectCheckbox(card, id) {
        card.classList.add("bulk-selectable");
        const checked = this._selected.has(id);
        if (checked) card.classList.add("bulk-selected");
        const label = document.createElement("label");
        label.className = "bulk-select-check";
        label.title = "Sélectionner";
        label.innerHTML = `<input type="checkbox" data-collection="${this.key}" data-action="toggle-select" data-id="${id}"${checked ? " checked" : ""}>`;
        card.prepend(label);
      },

      /* ---- Délégation d'événements (modèle ContentModal) ----
         Un seul écouteur par instance, filtré sur data-collection. */
      _wire() {
        if (this._wired) return;
        this._wired = true;
        const mine = `[data-action][data-collection="${this.key}"]`;

        document.addEventListener("click", (e) => {
          const el = e.target.closest(mine);
          if (!el) return;
          switch (el.dataset.action) {
            case "toggle-pin":
              // A2b — bascule le tag réservé `Tags.PINNED` sur l'entité (UI est
              // l'écrivain sanctionné, mute toutes les copies + persiste). Puis
              // re-render la grille pour rafraîchir l'étoile (décoration de pied
              // de carte propre à la collection, comme l'ancien toggleGroup).
              if (typeof UI !== "undefined") UI.togglePin(el.dataset.id);
              this.render();
              break;
            case "clear-filter": {
              // D8 : le seul recours d'un filtre à zéro résultat, jusqu'ici
              // absent (mesuré : 0 occurrence dans tout le projet). Vide le
              // champ visible ET l'état interne, sans toucher aux facettes
              // (cette collection n'en a pas — Hub gère les siennes à part).
              const input = document.querySelector(
                `[data-action="filter"][data-collection="${this.key}"]`,
              );
              if (input) input.value = "";
              this.setFilter("");
              break;
            }
          }
        });

        document.addEventListener("change", (e) => {
          const el = e.target.closest(
            `[data-action="toggle-select"][data-collection="${this.key}"]`,
          );
          if (!el) return;
          this.toggleSelect(el.dataset.id, el.checked);
        });

        document.addEventListener("input", (e) => {
          const el = e.target.closest(
            `[data-action="filter"][data-collection="${this.key}"]`,
          );
          if (!el) return;
          // Debounce : la grille est reconstruite au plus une fois par salve
          // de frappes (~130 ms), pas à chaque touche. La valeur est capturée
          // maintenant car l'input peut avoir changé au déclenchement.
          const value = el.value;
          clearTimeout(this._filterTimer);
          this._filterTimer = setTimeout(() => this.setFilter(value), 130);
        });

        this._initReorderDrag();
        this._wireReorderKeys();
      },

      /* ---- Réorganisation manuelle (Vague B1) ----
         Cousin de EncounterDrag (controllers/encounterdrag.js) : même
         plomberie Pointer Events, commit au relâcher seulement. Mais les
         deux moteurs DIVERGENT là où ça compte et ne doivent pas être
         réunis — ici le DOM est réordonné EN DIRECT (insertBefore), là-bas
         jamais (translation + trait d'insertion, sans quoi la base de
         translation saute). L'écoute est ici sur `document` (les cartes
         vivent dans des conteneurs pas toujours montés, cf. plus bas),
         là-bas sur l'overlay. Le pilotage clavier ↑/↓ n'existe qu'ici ;
         l'auto-défilement et l'haptique, que là-bas. Comparaison refaite
         le 2026-08-31 : rien à mutualiser au-delà d'une quinzaine de
         lignes, et pas au prix de coupler ce widget au combat.
         Simplification assumée : reorderByIds/moveUp/moveDown opèrent sur
         data.all en entier, y compris quand la vue affichée est filtrée par
         dossier (DossierBar) — le résultat reste toujours correct (aucune
         entité perdue, les ids hors du glisser sont préservés en fin de
         liste), simplement moins intuitif dans ce cas précis. Le cas
         d'usage principal (dossier « Tout ») n'est pas affecté. */
      moveUp(id) {
        // "Monter" à l'écran = plus récent = index plus grand dans data.all
        // (le rendu affiche data.all inversé, le plus récent en tête).
        const idx = this.data.all.findIndex((e) => e.id === id);
        if (idx === -1 || idx >= this.data.all.length - 1) return;
        this._reorderSwap(idx, idx + 1);
      },
      moveDown(id) {
        const idx = this.data.all.findIndex((e) => e.id === id);
        if (idx <= 0) return;
        this._reorderSwap(idx, idx - 1);
      },
      _reorderSwap(i, j) {
        const arr = this.data.all;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        this._afterReorder();
      },
      /** Réordonne data.all selon un ordre d'AFFICHAGE (plus récent en
          tête, comme rendu par _renderGrid) — même patron que
          Encounter.reorderByIds : reconstruction par Map, toute entité
          absente de displayIds (liée, filtrée hors vue) est conservée en
          fin, jamais perdue. */
      reorderByIds(displayIds) {
        const storageIds = displayIds.slice().reverse();
        const byId = new Map(this.data.all.map((e) => [e.id, e]));
        const next = [];
        for (const id of storageIds) {
          const e = byId.get(id);
          if (e) {
            next.push(e);
            byId.delete(id);
          }
        }
        for (const e of byId.values()) next.push(e);
        this.data.all = next;
        this._afterReorder();
      },
      /** Referme la boucle avec le rafraîchissement propre à chaque
          domaine : render() (générique, suffisant pour Characters dont la
          grille est le rendu natif) PUIS refreshGrid() si le contrôleur en
          expose un (Contacts/Servers, dont l'écran de génération est une
          vue externe à la grille native — cf. ContactsBook.refreshGrid). */
      _afterReorder() {
        this.save();
        this.render();
        if (typeof this.refreshGrid === "function") this.refreshGrid();
      },
      /** Cette carte appartient-elle à MA collection ? Chaque carte porte au
          moins un descendant `[data-collection]` (épingle ★ ou case de sélection,
          cf. _appendPinTrigger/_appendSelectCheckbox) : c'est l'ancre
          d'appartenance déjà utilisée par la délégation de _wire. */
      _ownsCard(card) {
        return (
          card.querySelector("[data-collection]")?.dataset.collection ===
          this.key
        );
      },
      /* Réorganisation déléguée sur `document`, comme les écouteurs de _wire
         (clic/change/input) : les cartes sont rendues dans des conteneurs qui
         ne sont pas toujours montés (Shadows n'a pas de grille propre, elle
         est composée par le Hub ; Contacts/Servers affichent hors de dom.grid)
         — se lier à un élément de grille précis laissait le glisser mort dans
         ces vues. La grille de travail (voisines à réordonner) est dérivée du
         parent réel de la carte saisie. */
      _initReorderDrag() {
        document.addEventListener("pointerdown", (e) => {
          const handle = e.target.closest(".reorder-handle");
          if (!handle) return;
          const card = handle.closest("[data-reorder-id]");
          if (!card || !this._ownsCard(card)) return;
          const grid = card.parentElement;
          if (!grid) return;
          e.preventDefault();
          this._rdrag = { card, grid };
          card.classList.add("dragging");
          try {
            handle.setPointerCapture(e.pointerId);
          } catch (_) {}
          const move = (ev) => this._reorderDragMove(ev);
          const up = (ev) => {
            try {
              handle.releasePointerCapture(ev.pointerId);
            } catch (_) {}
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", up);
            document.removeEventListener("pointercancel", up);
            this._reorderDragEnd();
          };
          document.addEventListener("pointermove", move);
          document.addEventListener("pointerup", up);
          document.addEventListener("pointercancel", up);
        });
      },
      /** Déplace la carte saisie parmi ses voisines selon la position Y du
          pointeur (comparée au milieu de chaque cible), DOM seul — l'état
          n'est réécrit qu'au relâcher (_reorderDragEnd). */
      _reorderDragMove(ev) {
        if (!this._rdrag) return;
        ev.preventDefault();
        const { card, grid } = this._rdrag;
        const targets = [
          ...grid.querySelectorAll("[data-reorder-id]:not(.dragging)"),
        ];
        let before = null;
        for (const t of targets) {
          const box = t.getBoundingClientRect();
          if (ev.clientY < box.top + box.height / 2) {
            before = t;
            break;
          }
        }
        if (before) grid.insertBefore(card, before);
        else grid.appendChild(card);
      },
      _reorderDragEnd() {
        if (!this._rdrag) return;
        const { card, grid } = this._rdrag;
        card.classList.remove("dragging");
        this._rdrag = null;
        const ids = [...grid.querySelectorAll("[data-reorder-id]")].map(
          (c) => c.dataset.reorderId,
        );
        this.reorderByIds(ids);
      },
      /** Flèches ↑/↓ sur la poignée focus (a11y — Vector) : canal de base,
          le glisser est l'enrichissement progressif par-dessus. */
      _wireReorderKeys() {
        document.addEventListener("keydown", (e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          const handle = e.target.closest(".reorder-handle");
          if (!handle) return;
          const card = handle.closest("[data-reorder-id]");
          if (!card || !this._ownsCard(card)) return;
          const id = card.dataset.reorderId;
          if (!id) return;
          e.preventDefault();
          if (e.key === "ArrowUp") this.moveUp(id);
          else this.moveDown(id);
          // _afterReorder() -> render() reconstruit tout le DOM de façon
          // SYNCHRONE (aucune des trois collections ne diffère son rendu) :
          // le focus est perdu sans ce recentrage, appelé ici sans délai
          // (pas de requestAnimationFrame — le nouveau nœud existe déjà).
          document
            .querySelector(`[data-reorder-id="${CSS.escape(id)}"] .reorder-handle`)
            ?.focus();
        });
      },

      // A4-bis.2 (§4.1) : le glisser-carte-vers-dossier (rail FileRail) est retiré
      // — le Monde ne se range plus par appartenance de dossier (tags/Factions), et
      // le casting se CONVOQUE (Dossiers.convoke). Cluster _initFileDrag/_fileDrag*
      // /ghost supprimé ; la réorganisation manuelle (poignée ⠿) reste intacte.
    };

    return col;
  },

  /* Libellés par défaut — chaque collection surcharge ce qui la concerne. */
  _defaults: {
    allIcon: "◈",
    allName: "Tous",
    allSummary: (n) => `Tous (${n})`,
    groupSummary: (name, n) => `${name} (${n})`,
    removeConfirm: (key) => `Supprimer le groupe "${key}" ?`,
    createdGroup: (key) => `Groupe "${key}" créé.`,
    emptyTitle: "Vide",
    emptyBody: "",
    noMatch: (q) => `Aucun résultat pour « ${q} ».`,
    removed: (e) => `${e.name} supprimé.`,
  },
};

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.Collection = Collection;
