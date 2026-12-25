"use strict";

/* ============================================================
   GENERATOR — formulaire + génération PNJ individuel / groupe

   Filtres en multi-sélection (« ajouter / enlever des données ») :
   chaque champ accepte plusieurs valeurs. Lors de la génération,
   on tire au hasard parmi les valeurs cochées (sélection vide =
   « Aléatoire / tout »). Pour un groupe, chaque PNJ re-tire dans
   les ensembles cochés, ce qui donne une bande variée mais cadrée.

   La Profession utilise un multi-select à double niveau (catégorie
   → professions) via ProfCategories.
   ============================================================ */
/* `Creatures` n'est VOLONTAIREMENT pas importé : creatures.js (238 Ko) est
   chargé à la demande à la sélection d'édition (App._COMMON_JS), pas au boot.
   Un import statique ici le ramènerait dans le chargement initial et annulerait
   ce gain. Il est donc lu en global (pont window.Creatures posé par le module
   quand il arrive) — toujours après coup, jamais à l'évaluation de ce fichier. */
import { CardRenderer } from "../widgets/card/cardrenderer.js";
import { Coherence } from "../rules/coherence.js";
import { Debug } from "../core/debug.js";
import { Encounter } from "./encounter.js";
import { Infected } from "../rules/infected.js";
import { Metavariants } from "../rules/metavariants.js";
import { ListSheet } from "../widgets/kit/listsheet.js";
import { MultiSelect } from "../widgets/kit/multiselect.js";
import { Shadows } from "./shadows.js";
import { ProfCategories } from "../widgets/kit/profcategories.js";
import { SingleSelect } from "../widgets/kit/singleselect.js";
import { Spirits } from "../catalogs/spirits.js";
import { Storage } from "../core/storage.js";
import { Utils, toast } from "../core/utils.js";

export const Gen = {
  /** PNJ générés non encore sauvegardés (zone de génération) */
  pool: [],

  /** Type d'entité du formulaire individuel :
      "meta" (métahumain) | "spirit" (esprit libre) | "creature" */
  entityType: "meta",

  /** correspondance label Origine -> valeur interne (rempli au build) */
  _originPoolLabelToValue: {},
  /** correspondance label Rôle/Milieu -> clé Coherence (rempli au build) */
  _roleLabelToValue: {},
  _milieuLabelToValue: {},

  /** Retourne le module d'édition actif */
  get edition() {
    return App.editionModule;
  },

  /* ---- Construction du formulaire ---- */
  buildForms() {
    const ed = this.edition;
    if (!ed) return;

    MultiSelect.init();
    SingleSelect.init();
    this._buildSingleForm(ed);
    MultiSelect.refresh(document.getElementById("panel-generator"));
    this.restorePool();
  },

  /* ---- Persistance du pool de génération (édition-scopée) ----
     Les PNJ générés mais pas encore sauvegardés survivent au F5 ; on ne
     mémorise pas de quel onglet (individuel/groupe) ils viennent, donc la
     restauration les remet tous dans l'onglet individuel. */
  _POOL_KEY: "gen_pool",

  /** Une fiche rangée dans Ombres portées n'est écrite que là-bas : deux
      copies stockées finiraient par se contredire. */
  _savePool() {
    Storage.set(this._POOL_KEY, this.pool.filter((p) => !this._estRange(p)));
  },
  /** Avant 1.253, une fiche rangée restait AUSSI ici, et la modifier après un
      rechargement ne changeait que cette copie-ci. Celle-ci l'emporte donc ;
      si elles diffèrent, l'autre est gardée à côté : rien ne dit laquelle le
      meneur veut. */
  _reunir(doubles) {
    let gardees = 0;
    for (const p of doubles) {
      const i = Shadows.data.all.findIndex((x) => x.id === p.id);
      const la = Shadows.data.all[i];
      const cles = new Set([...Object.keys(p), ...Object.keys(la)].filter((k) => !k.startsWith("_")));
      if (![...cles].some((k) => JSON.stringify(p[k]) !== JSON.stringify(la[k]))) continue;
      Shadows.data.all[i] = p;
      Shadows.data.all.push({ ...la, id: Utils.uid(), name: `${la.name} (autre version)` });
      gardees++;
    }
    if (!gardees) return;
    Shadows.save();
    toast(`${gardees > 1 ? `${gardees} PNJ existaient` : "Un PNJ existait"} en deux versions : les deux sont dans Ombres portées.`, null, 8000);
  },
  /** Après une relecture d'Ombres portées : le tirage reprend SES objets, pas
      ceux d'avant. Une personne = un objet, où qu'on la regarde. */
  raccorder() {
    const par = new Map(Shadows.data.all.map((p) => [p.id, p]));
    this.pool = this.pool.map((p) => par.get(p.id) || p);
  },

  /** Recharge le pool de l'édition COURANTE, et lui seul.

      ⚠ Deux défauts corrigés ici, tous deux prouvés en navigateur — ils
      formaient la chaîne qui produisait `ReferenceError: EditionSR5 is not
      defined` au changement d'édition :

      1. **Le retour anticipé fuyait.** `if (!saved.length) return` laissait
         `this.pool` — et les cartes du DOM — sur le contenu de l'édition
         PRÉCÉDENTE. Basculer vers une édition au pool vide conservait donc les
         fiches de l'autre ; le premier `_savePool()` suivant les écrivait dans
         la clé de la nouvelle édition (mesuré : 2 fiches SR5 persistées dans
         `sr_pnj_v2_sr6_gen_pool`). On remet donc TOUJOURS pool et zone à zéro.
      2. **Aucun filtre d'édition au rendu.** Les assets sont chargés à la
         demande : rendre une fiche SR5 depuis une session SR6 appelle un
         module absent. On écarte ce qui n'est pas de l'édition courante — ce
         qui RÉPARE au passage un stockage déjà contaminé, sans migration ni
         perte silencieuse (les fiches écartées sont retirées de la clé, et
         `Debug` le dit). */
  restorePool() {
    this._courant = [];
    const saved = Storage.get(this._POOL_KEY, []);

    const ed = App.edition;
    const propres = saved.filter((p) => !p.edition || p.edition === ed);
    const etrangeres = saved.length - propres.length;
    if (etrangeres) {
      Debug.warn("storage", "pool : fiches d'une autre édition écartées", {
        edition: ed,
        ecartees: etrangeres,
      });
    }

    this._reunir(propres.filter((p) => this._estRange(p)));
    this.pool = propres.filter((p) => !this._estRange(p));
    if (this.pool.length !== saved.length) this._savePool(); // solde la clé
    this._afficher();
  },

  /* ---- L'atelier (lot 8) : ce qu'on vient de tirer au centre, le reste en marge ----
     `_courant` = ids des maîtres affichés : un seul PNJ, ou la bande du dernier
     tirage. Rien d'autre que `pool` n'est persisté : au rechargement, le dernier
     tirage revient au centre. */
  _courant: [],
  _TIRAGES_VUS: 5,
  _tousTirages: false,

  /** Vide le tirage en mémoire et à l'écran (l'appelant s'occupe du stockage). */
  vider() {
    this.pool = [];
    this._courant = [];
    this._afficher();
  },

  /** À chaque affichage du panneau. Le centre n'est rendu à nouveau que s'il est
      vide ou périmé : une fiche dépliée le reste. */
  initPanel() {
    const zone = document.getElementById("gen-zone-single");
    const intact = this._courant.length && this._courant.every((id) => this.findInPool(id) && zone?.querySelector(`.pnj-card[data-id="${id}"]`));
    if (intact) this._renderTirages();
    else this._afficher();
  },

  /** Un maître : tout ce qui n'est pas lié à un autre membre du tirage. Un lié
      dont le maître a disparu compte comme maître, sinon il serait introuvable. */
  _maitres() {
    const ids = new Set(this.pool.map((p) => p.id));
    return this.pool.filter((p) => !p.ownerId || !ids.has(p.ownerId));
  },

  _estRange(pnj) {
    return (Shadows.data?.all || []).some((p) => p.id === pnj.id);
  },

  /** Rend le centre, la barre de relance et la marge depuis `pool`. */
  _afficher() {
    const zone = document.getElementById("gen-zone-single");
    if (!zone) return;
    const maitres = this._maitres();
    const connus = new Set(maitres.map((p) => p.id));
    this._courant = this._courant.filter((id) => connus.has(id));
    if (!this._courant.length && maitres.length) this._courant = [maitres.at(-1).id];

    zone.innerHTML = "";
    zone.classList.toggle("is-solo", this._courant.length === 1);
    for (const id of this._courant) {
      const pnj = this.findInPool(id);
      const carte = CardRenderer.render(pnj, this._estRange(pnj) ? ["saved", "edit"] : ["save", "discard", "edit"]);
      if (pnj.type === "spirit") carte.classList.add("spirit-card");
      zone.append(carte);
      for (const lie of this.pool) {
        if (lie.ownerId !== id || lie.deployed === false) continue;
        const c = CardRenderer.render(lie, ["discard"]);
        c.classList.add("vehicle-card");
        zone.append(c);
      }
    }
    this._renderEmptyHint(zone);
    this._renderRelance();
    this._renderTirages(maitres);
  },

  _renderTirages(maitres = this._maitres()) {
    const box = document.getElementById("gen-tirages");
    if (!box) return;
    const autres = maitres.filter((p) => !this._courant.includes(p.id)).reverse();
    box.hidden = !autres.length;
    // Au doigt, un bouton de la barre remplace la marge ; il ouvre la liste.
    const btn = document.getElementById("gen-tirages-btn");
    btn.hidden = !autres.length;
    btn.textContent = `Tirages (${autres.length}) ▾`;
    const vus = this._tousTirages ? autres : autres.slice(0, this._TIRAGES_VUS);
    const plus = autres.length > this._TIRAGES_VUS
      ? `<button type="button" class="btn-quiet btn-small" data-action="tirages-tous" aria-expanded="${this._tousTirages}">${this._tousTirages ? "Réduire" : `Voir tout (${autres.length})`}</button>`
      : "";
    box.innerHTML = autres.length
      ? `<span class="gen-tirages-titre">Derniers tirages</span><div class="stack gen-tirages-liste">${this._lignesTirages(vus)}${plus}</div>`
      : "";
  },

  _lignesTirages(tirages) {
    const esc = CardRenderer._esc;
    const lignes = tirages.map((p) => {
      const quoi = [p.metavariant || p.meta, p.archetype !== p.name ? p.archetype : ""].filter(Boolean).join(" · ");
      return `<button type="button" class="stack gen-tirage" data-action="tirage" data-id="${esc(p.id)}">
        <span class="gen-tirage-nom">${esc(p.name)}${this._estRange(p) ? ` <span class="gen-tirage-range" title="Rangé dans Ombres portées">✓</span>` : ""}</span>
        <span class="gen-tirage-quoi">${esc(quoi)}</span>
      </button>`;
    });
    return lignes.join("");
  },

  /** Tous les tirages sauf celui du centre, en feuille (mobile, tablette). */
  ouvrirTirages() {
    const autres = this._maitres().filter((p) => !this._courant.includes(p.id)).reverse();
    if (autres.length) ListSheet.open(document.getElementById("panel-generator"), "Derniers tirages", { html: this._lignesTirages(autres) });
  },

  /** Remet un tirage au centre. */
  montrer(id) {
    if (!this.findInPool(id)) return;
    this._courant = [id];
    this._afficher();
    document.querySelector("#gen-zone-single .pnj-card")?.scrollIntoView({ block: "nearest" });
  },

  /* ---- Relancer en gardant des champs ---- */
  _verrous: new Set(),

  /** Champs verrouillables : `lire` rend la valeur d'une fiche telle que
      `edition.generate` l'attend, ou null si la fiche n'a pas ce champ. */
  _champsVerrou() {
    const rang = this.edition.ratingBadge?.field;
    return [
      { cle: "name", label: "Nom", lire: (p) => p.name },
      { cle: "meta", label: "Métatype", lire: (p) => p.infected || p.metavariant || p.meta },
      { cle: "gender", label: "Genre", lire: (p) => p.gender },
      { cle: "archetype", label: "Profession", lire: (p) => p.statBlockKey || p.archetype },
      { cle: rang, label: rang === "proRating" ? "Niveau pro" : "Rang", lire: (p) => p[rang] },
      { cle: "flavor", label: "Portrait", lire: (p) => p.flavor },
    ];
  },

  /** Seul un métahumain seul au centre se relance : esprits et créatures n'ont
      rien à garder d'un tirage à l'autre. */
  _relancable() {
    if (this._courant.length !== 1) return null;
    const p = this.findInPool(this._courant[0]);
    return p && !p.type && !p.ownerId ? p : null;
  },

  _renderRelance() {
    const box = document.getElementById("gen-relance");
    if (!box) return;
    const p = this._relancable();
    box.hidden = !p;
    if (!p) {
      box.innerHTML = "";
      return;
    }
    const puces = this._champsVerrou()
      .filter((c) => c.lire(p) != null)
      .map((c) => {
        const on = this._verrous.has(c.cle);
        return `<button type="button" class="chip hub-facet-chip${on ? " is-active" : ""}" data-action="verrou" data-champ="${c.cle}"
          aria-pressed="${on}" title="${on ? "Gardé" : "Garder"} à la relance">${c.label}</button>`;
      })
      .join("");
    box.innerHTML = `<div class="cluster gen-verrous" role="group" aria-label="Champs à garder"><span class="gen-verrous-titre">Garder</span>${puces}</div>
      <button type="button" class="btn-secondary btn-small" data-action="relancer"><svg class="icon icon-sm" aria-hidden="true"><use href="#ic-reset"></use></svg> Relancer</button>`;
  },

  basculerVerrou(cle) {
    if (this._verrous.has(cle)) this._verrous.delete(cle);
    else this._verrous.add(cle);
    this._renderRelance();
    document.querySelector(`#gen-relance [data-champ="${cle}"]`)?.focus();
  },

  /** Nouveau tirage qui reprend les champs verrouillés ; le reste suit les
      filtres, comme « Générer ». La version précédente passe en marge. */
  relancer() {
    const p = this._relancable();
    if (!p) return;
    const garde = this._champsVerrou().filter((c) => this._verrous.has(c.cle) && c.lire(p) != null);
    const conforme = (n) =>
      garde.every((c) => c.cle === "flavor" || String(c.lire(n)) === String(c.lire(p))) &&
      // Une goule peut être humaine ou elfe : garder le métatype garde aussi la souche.
      (!this._verrous.has("meta") || n.meta === p.meta);
    let pnj = null;
    // Une profession peut imposer son métatype : on retire jusqu'à en trouver
    // une compatible avec ce qui est verrouillé.
    for (let essai = 0; essai < 60 && !(pnj && conforme(pnj)); essai++) {
      const opts = this._readForm("sg");
      for (const c of garde) if (c.cle !== "flavor") opts[c.cle] = c.lire(p);
      // La spécialisation fait partie du métier gardé.
      if (this._verrous.has("archetype") && p.special) opts.special = p.special;
      pnj = this.edition.generate(opts);
    }
    if (!pnj || !conforme(pnj)) {
      toast("Aucun tirage ne respecte ces verrous. Libérez-en un.", "warning");
      return;
    }
    if (this._verrous.has("flavor") && p.flavor) {
      pnj.flavor = structuredClone(p.flavor);
      if (p.leviers) pnj.leviers = { ...p.leviers };
    }
    this._adopter([pnj]);
    document.querySelector('#gen-relance [data-action="relancer"]')?.focus();
  },

  /** Un tirage entre : il prend le centre, le précédent passe en marge. */
  _adopter(entites) {
    if (!entites.length) return;
    this.pool.push(...entites);
    this._savePool();
    this._courant = entites.map((e) => e.id).reverse();
    this._afficher();
  },

  _buildSingleForm(ed) {
    const el = document.getElementById("gen-form-single");
    this.entityType = "meta";
    el.innerHTML = this._wrapFilters(
      this._entityTypeBar() +
        `<div id="sg-fields-meta" class="entity-fields">${this._formHTML(ed, "sg")}</div>` +
        `<div id="sg-fields-spirit" class="entity-fields" hidden>${this._spiritFormHTML(ed)}</div>` +
        `<div id="sg-fields-creature" class="entity-fields" hidden>${this._creatureFormHTML(ed)}</div>`,
    );
    if (!el.dataset.habitatBound) {
      el.dataset.habitatBound = "1";
      el.addEventListener("change", (e) => {
        if (e.target.id === "sg-creature-habitat") this._filterCreaturesByHabitat();
      });
    }
  },

  /* ---- Repli/dépli des filtres (état global, mémorisé) ---- */
  _FILTERS_KEY: "gen_filters_collapsed",

  filtersCollapsed() {
    // Replié par défaut (loi de Tesler) — générer un PNJ/bande
    // aléatoire ne demande qu'un bouton. L'état est mémorisé : qui déplie une
    // fois garde les filtres ouverts ensuite.
    return Storage.getGlobal(this._FILTERS_KEY, true);
  },

  /** Enrobe les champs d'un formulaire dans une zone repliable, avec sa
      barre de bascule. `display:contents` sur .gen-filters préserve la
      grille de .gen-form. */
  _wrapFilters(fieldsHTML) {
    const collapsed = this.filtersCollapsed();
    return `<button type="button" class="filters-toggle" data-action="toggle-filters"
        title="Replier / déplier les filtres" aria-expanded="${!collapsed}">
        <span>Filtres</span>
        <span class="chev${collapsed ? "" : " is-open"}"><svg class="icon icon-sm" aria-hidden="true"><use href="#ic-chevron"></use></svg></span>
      </button>
      <div class="gen-filters${collapsed ? " collapsed" : ""}">${fieldsHTML}</div>`;
  },

  toggleFilters() {
    const collapsed = !this.filtersCollapsed();
    Storage.setGlobal(this._FILTERS_KEY, collapsed);
    // Bascule directe dans le DOM (sans rebuild : conserve les sélections)
    document
      .querySelectorAll("#panel-generator .gen-filters")
      .forEach((el) => el.classList.toggle("collapsed", collapsed));
    document
      .querySelectorAll("#panel-generator .filters-toggle")
      .forEach((btn) => {
        btn.setAttribute("aria-expanded", String(!collapsed));
        const chev = btn.querySelector(".chev");
        if (chev) chev.classList.toggle("is-open", !collapsed);
      });
  },

  /* ---- Sélecteur de type d'entité (PNJ individuel) ---- */
  _entityTypeBar() {
    const types = [
      ["meta", "Métahumain"],
      ["spirit", "Esprit libre"],
      ["creature", "Créature"],
    ];
    return `<div class="cluster entity-type-bar" role="tablist" aria-label="Type d'entité">
      ${types
        .map(
          ([key, label]) =>
            `<button type="button" class="cluster entity-type-btn${key === this.entityType ? " active" : ""}"
              role="tab" aria-selected="${key === this.entityType}"
              data-action="set-entity-type" data-entity-type="${key}">
              <svg class="icon entity-type-icon" aria-hidden="true"><use href="#ic-${key}"></use></svg>
              <span class="entity-type-label">${label}</span>
            </button>`,
        )
        .join("")}
    </div>`;
  },

  setEntityType(type) {
    this.entityType = type;
    document.querySelectorAll(".entity-type-btn").forEach((b) => {
      const active = b.dataset.entityType === type;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    const zones = { meta: "sg-fields-meta", spirit: "sg-fields-spirit", creature: "sg-fields-creature" };
    for (const [key, id] of Object.entries(zones)) {
      const el = document.getElementById(id);
      if (el) el.hidden = key !== type;
    }
  },

  /** Formulaire esprit libre : type + Puissance (SR5/SR6) ou palier (Anarchy). */
  _spiritFormHTML(ed) {
    if (typeof Spirits === "undefined") return "";
    const types = Spirits.typesFor(ed.id);
    const typeOptions = Object.entries(types).map(([key, t]) => ({
      value: key,
      label: t.label,
    }));

    // Champ de puissance piloté par le module (summonPower.field : "tier"
    // pour la famille Anarchy, "force" pour SR) — jamais de branche sur
    // l'id d'édition.
    let powerField;
    if (ed.summonPower.field === "tier") {
      powerField = SingleSelect.create({
        id: "sg-spirit-power",
        label: ed.summonPower.label,
        options: Spirits.ANARCHY_TIERS.map((l, i) => ({ value: String(i), label: l })),
        value: "1",
      });
    } else {
      powerField = SingleSelect.create({
        id: "sg-spirit-power",
        label: ed.summonPower.label,
        options: [2, 3, 4, 5, 6, 7, 8, 9, 10].map((f) => ({ value: String(f), label: String(f) })),
        value: "6",
      });
    }
    return SingleSelect.create({
      id: "sg-spirit-type",
      label: "Type d'esprit",
      options: typeOptions,
      value: "",
      placeholder: "Aléatoire",
    }) + powerField;
  },

  /** Formulaire créature : filtre par lieu + sélection dans le catalogue. */
  _creatureFormHTML(ed) {
    if (typeof Creatures === "undefined") return "";
    const catalog = Creatures.catalogFor(ed.id);
    const options = Object.entries(catalog).map(([key, c]) => ({
      value: key,
      label: c.label,
      data: { habitat: (c.habitat || []).join(" ") },
    }));
    const habitatOptions = Object.entries(Creatures.HABITATS).map(([key, label]) => ({
      value: key,
      label,
    }));
    return SingleSelect.create({
      id: "sg-creature-habitat",
      label: "Lieu de rencontre",
      options: habitatOptions,
      value: "",
      placeholder: "Tous les lieux",
    }) + SingleSelect.create({
      id: "sg-creature-key",
      label: "Créature",
      options,
      value: "",
      placeholder: "Aléatoire",
    });
  },

  /** Filtre les options du sélecteur de créature selon le lieu choisi
      (masque celles dont data-habitat ne contient pas la clé choisie). */
  _filterCreaturesByHabitat() {
    const habitat = document.getElementById("sg-creature-habitat")?.value;
    SingleSelect.filterOptions("sg-creature-key", (opt) => {
      if (!habitat) return true;
      const tags = (opt.dataset.habitat || "").split(" ").filter(Boolean);
      return tags.includes(habitat);
    });
  },

  /**
   * Génère le HTML du formulaire selon les options de l'édition.
   */
  _formHTML(ed, prefix, opts = {}) {
    const fo = ed.formOptions;
    let html = "";

    // V5 polish : les 9 filtres tombaient en une cascade non groupée. Trois
    // clusters visuels seulement (aucune variable de génération neuve) —
    // chaque groupe a toujours ≥2 champs aux 4 éditions (special/tier sont
    // conditionnels, jamais le groupe entier).
    html += this._groupLabel("Identité");

    if (!opts.hideName) {
      html += `<div class="stack form-group">
        <label>Nom</label>
        <input type="text" id="${prefix}-name" placeholder="Aléatoire">
      </div>`;
    }

    // Bassin culturel
    const originPoolLabels = {
      japonais: "Japonais",
      coreen: "Coréen",
      chinois: "Chinois",
      russe: "Russe",
      africain: "Africain",
      latino: "Latino",
      polynesien: "Polynésien",
      euro: "Européen",
      arabe: "Arabe",
      amerindien: "Amérindien",
      asiacentral: "Asie centrale",
      generique: "Générique",
    };
    const originPoolValues = Utils.originPools();
    html += MultiSelect.create({
      id: `${prefix}-bassin`,
      label: "Origine",
      mode: "flat",
      options: originPoolValues.map((b) => originPoolLabels[b] || b),
    });
    originPoolValues.forEach((b) => {
      this._originPoolLabelToValue[originPoolLabels[b] || b] = b;
    });

    html += this._metaSelect(prefix, ed);

    html += MultiSelect.create({
      id: `${prefix}-gender`,
      label: "Genre",
      mode: "flat",
      options: this._strip(fo.gender),
    });

    html += this._groupLabel("Métier");

    if (fo.tier) {
      html += MultiSelect.create({
        id: `${prefix}-rang`,
        label: "Rang",
        mode: "flat",
        options: this._strip(fo.tier),
      });
    } else if (fo.proRating) {
      html += MultiSelect.create({
        id: `${prefix}-prof`,
        label: "Professionnalisme",
        mode: "flat",
        options: this._strip(fo.proRating),
        hint: "Du grouille amateur à l'élite chevronnée — pèse sur les réserves de dés.",
      });
    }

    // Profession — double niveau
    const archetypeItems = this._strip(fo.archetype);
    const groups = ProfCategories.forEdition(ed.id, archetypeItems);
    html += MultiSelect.create({
      id: `${prefix}-profession`,
      label: "Profession",
      mode: "grouped",
      groups,
      hint: "Le métier du PNJ (decker, samouraï…) — fixe compétences et équipement.",
    });

    if (fo.special) {
      html += MultiSelect.create({
        id: `${prefix}-special`,
        label: "Spécialisation",
        mode: "flat",
        options: this._strip(fo.special, ["Aucun"]),
        emptyLabel: "Aucune / aléatoire",
      });
    }

    html += this._groupLabel("Composition");

    // Composition libre (facultative) — contraint le tirage « Aléatoire »
    // de Profession à un rôle/milieu cohérent (js/rules/coherence.js),
    // sans remplacer les professions nommées ci-dessus.
    html += this._roleMilieuHTML(prefix);

    return html;
  },

  /** V5 polish : en-tête de cluster dans la grille `.gen-form` (span pleine
      largeur). Pure repère visuel — aucun champ, aucune valeur soumise. */
  _groupLabel(text) {
    return `<div class="gen-form-group-label">${text}</div>`;
  },

  /** Retire les marqueurs « Aléatoire » / « Aucun » d'une liste. */
  _strip(list, extra = []) {
    const drop = new Set(["Aléatoire", ...extra]);
    return (list || []).filter((o) => !drop.has(o));
  },

  /**
   * Sélecteur de métatype en multi-select (groupé si métavariantes).
   */
  _metaSelect(prefix, ed) {
    const id = `${prefix}-meta`;
    const fo = ed.formOptions;

    if (!ed.useMetavariants || typeof Metavariants === "undefined") {
      return MultiSelect.create({
        id,
        label: "Métatype",
        mode: "flat",
        options: this._strip(fo.meta),
      });
    }

    Metavariants.use(ed.id);
    const groups = [];

    for (const grp of Metavariants.groupedOptions()) {
      groups.push({
        cat: grp.baseMetatype,
        items: [grp.baseMetatype, ...grp.metavariants],
      });
    }

    const mc = Metavariants.allMetaconsciences();
    if (mc.length) groups.push({ cat: "Métaconsciences", items: mc });

    const zoo = Metavariants.allZoocanthropes();
    if (zoo.length) groups.push({ cat: "Zoocanthropes", items: zoo });

    Infected.use(ed.id);
    groups.push(...Infected.groupedOptions());

    return MultiSelect.create({
      id,
      label: "Métatype",
      mode: "grouped",
      groups,
    });
  },

  /**
   * Sélecteurs Rôle / Milieu (composition libre) — bornent le tirage
   * « Aléatoire » de Profession à un tuple cohérent (js/rules/coherence.js)
   * au lieu de piocher parmi tous les archétypes nommés sans distinction.
   */
  _roleMilieuHTML(prefix) {
    const roleLabels = Object.entries(Coherence.ROLES).map(([k, r]) => {
      this._roleLabelToValue[r.label] = k;
      return r.label;
    });
    const milieuLabels = Object.entries(Coherence.MILIEUX).map(([k, m]) => {
      this._milieuLabelToValue[m.label] = k;
      return m.label;
    });
    return (
      MultiSelect.create({
        id: `${prefix}-role`,
        label: "Rôle (composition libre)",
        mode: "flat",
        options: roleLabels,
        hint: "Ce que le PNJ fait dans la scène. Composition libre : oriente le tirage « Aléatoire » sans remplacer une profession nommée.",
      }) +
      MultiSelect.create({
        id: `${prefix}-milieu`,
        label: "Milieu (composition libre)",
        mode: "flat",
        options: milieuLabels,
        hint: "D'où vient le PNJ (rue, corpo…). Composition libre : oriente le tirage « Aléatoire » sans remplacer une profession nommée.",
      })
    );
  },

  /* ---- Lecture du formulaire ---- */
  _pick(id, fallback = "Aléatoire") {
    const sel = MultiSelect.selected(id);
    if (!sel.length) return fallback;
    return Utils.rand(sel);
  },

  _readForm(prefix) {
    const nameEl = document.getElementById(`${prefix}-name`);

    const originPoolLabel = this._pick(`${prefix}-bassin`);
    const originPool =
      originPoolLabel === "Aléatoire"
        ? "Aléatoire"
        : this._originPoolLabelToValue[originPoolLabel] || originPoolLabel;

    // Composition libre : si aucune profession nommée n'est cochée mais
    // qu'un rôle/milieu l'est, on tire un archétype nommé dont le tuple
    // résolu (Coherence.resolveTuple) correspond — la génération reste
    // celle, déjà cohérente, des professions nommées.
    const roleLabel = this._pick(`${prefix}-role`);
    const milieuLabel = this._pick(`${prefix}-milieu`);
    const role = roleLabel === "Aléatoire" ? null : this._roleLabelToValue[roleLabel];
    const milieu = milieuLabel === "Aléatoire" ? null : this._milieuLabelToValue[milieuLabel];

    let archetype = this._pick(`${prefix}-profession`);
    if (archetype === "Aléatoire") {
      archetype = this._pickCoherentArchetype(role, milieu);
    }

    return {
      name: nameEl ? nameEl.value : "",
      originPool,
      meta: this._pick(`${prefix}-meta`),
      gender: this._pick(`${prefix}-gender`),
      proRating: this._pick(`${prefix}-prof`),
      tier: this._pick(`${prefix}-rang`),
      archetype,
      special: this._pick(`${prefix}-special`, "Aucun"),
    };
  },

  /** Tire, parmi les professions nommées de l'édition active, une dont le
      tuple résolu correspond au rôle et/ou milieu choisis (tirage pondéré par
      milieu + relâchement gracieux : cf. Coherence.pickArchetype). Sans
      rôle/milieu, produit un « Aléatoire » réparti sur les divers milieux au
      lieu du tirage plat noyé par la catégorie la plus fournie. Retombe sur
      "Aléatoire" (tirage de l'édition) seulement si le pool est vide. */
  _pickCoherentArchetype(role, milieu) {
    const ed = this.edition;
    const all = this._strip(ed.formOptions.archetype);
    return Coherence.pickArchetype(ed.id, all, { role, milieu }) || "Aléatoire";
  },

  /** Raccourci clavier « g » : génère. No-op si le panel Générateur n'est pas
      affiché. */
  generateActive() {
    if (!document.getElementById("panel-generator")?.classList.contains("active"))
      return;
    this.generate();
  },

  /* ---- Génération : le nombre est une variable (1 = un PNJ, N = une bande) ---- */
  generate() {
    const raw = parseInt(document.getElementById("sg-count")?.value, 10);
    const n = Math.max(1, Math.min(20, Number.isFinite(raw) ? raw : 1));
    const tires = [];
    for (let i = 0; i < n; i++) tires.push(this._generateOne());
    this._adopter(tires.filter(Boolean));
  },

  _generateOne() {
    if (this.entityType === "spirit") return this._generateFreeSpirit();
    if (this.entityType === "creature") return this._generateCreature();
    const opts = this._readForm("sg");
    Debug.log("generator", "generate — options", opts);
    const pnj = this.edition.generate(opts);
    Debug.log("generator", "→ PNJ généré", pnj);
    return pnj;
  },

  /** Génère un PNJ pour un RÔLE de la taxonomie Coherence (combattant, mage,
      decker, rigger, social…), hors formulaire — utilisé par le casting de
      topos (RunGen._generateCast). Réutilise le moteur de cohérence role→archétype
      déjà en place (aucune table nouvelle). Le PNJ entre dans le pool (persisté)
      pour que Shadows.savePNJ(id) puisse le ranger. Retourne le PNJ, ou null. */
  generateForRole(role, { proRating = "Aléatoire", tier = "Aléatoire", name = "", gender = "Aléatoire" } = {}) {
    const ed = App.editionModule || this.edition;
    if (!ed) return null;
    const archetype =
      Coherence.pickArchetype(ed.id, this._strip(ed.formOptions.archetype), { role }) ||
      "Aléatoire";
    const pnj = ed.generate({
      name,
      originPool: "Aléatoire",
      meta: "Aléatoire",
      gender,
      proRating,
      tier,
      archetype,
      special: "Aucun",
    });
    if (!pnj) return null;
    this.pool.push(pnj);
    this._savePool();
    return pnj;
  },

  _generateFreeSpirit() {
    const edId = this.edition.id;
    const types = Spirits.typesFor(edId);
    const selType = document.getElementById("sg-spirit-type")?.value;
    const typeKey = selType || Utils.rand(Object.keys(types));
    const power = parseInt(document.getElementById("sg-spirit-power")?.value, 10);
    Debug.log("generator", "esprit libre — options", { edId, typeKey, power });
    const isTier = App.getEditionModule(edId)?.summonPower?.field === "tier";
    const spirit = Spirits.spawn(null, typeKey, {
      edition: edId,
      force: isTier ? undefined : power || 6,
      tier: isTier ? (Number.isFinite(power) ? power : 1) : undefined,
    });
    if (!spirit) {
      Debug.warn("generator", "esprit non généré", { typeKey, power });
      return null;
    }
    Debug.log("generator", "→ esprit généré", spirit);
    return spirit;
  },

  _generateCreature() {
    const edId = this.edition.id;
    const catalog = Creatures.catalogFor(edId);
    const selKey = document.getElementById("sg-creature-key")?.value;
    const habitat = document.getElementById("sg-creature-habitat")?.value;
    const pool = habitat
      ? Object.entries(catalog)
          .filter(([, c]) => (c.habitat || []).includes(habitat))
          .map(([k]) => k)
      : Object.keys(catalog);
    const key = selKey || Utils.rand(pool.length ? pool : Object.keys(catalog));
    Debug.log("generator", "créature — clé", { edId, key });
    const pnj = Creatures.spawn(edId, key);
    if (!pnj) {
      Debug.warn("generator", "créature non générée", { key });
      return null;
    }
    Debug.log("generator", "→ créature générée", pnj);
    return pnj;
  },

  /** Envoie toutes les fiches affichées au tracker de combat en un
      geste. Les membres sont déjà dans le pool → résolvables par PnjLookup. */
  addAllToEncounter() {
    const ids = [
      ...document.querySelectorAll("#gen-zone-single .pnj-card[data-id]"),
    ].map((c) => c.dataset.id);
    if (!ids.length) {
      toast("Générez d'abord des PNJ.");
      return;
    }
    Encounter.addMany(ids);
  },

  /* ---- Actions ---- */
  discard(id) {
    // Cascade : les entités liées (drones/véhicules) partent avec leur maître.
    const doomed = new Set([id]);
    for (const p of this.pool) {
      if (p.ownerId === id) doomed.add(p.id);
    }
    // Instantané pour l'annulation : le tirage entier et ce qui était au centre.
    const avant = { pool: this.pool.slice(), courant: this._courant.slice() };
    const primary = this.findInPool(id);
    this.pool = this.pool.filter((p) => !doomed.has(p.id));
    this._savePool();
    this._afficher();

    const restore = () => this._restaurer(avant);

    const name = primary && primary.name;
    toastUndo(name ? `${name} écarté.` : "PNJ écarté.", restore);
  },

  clear() {
    // FILET — même patron que `discard` : tout le tirage part, tout revient.
    const n = this._maitres().length;
    if (!n) return;
    const avant = { pool: this.pool.slice(), courant: this._courant.slice() };
    this.pool = [];
    this._savePool();
    this._afficher();
    toastUndo(`${n} fiche${n > 1 ? "s" : ""} effacée${n > 1 ? "s" : ""}.`, () => this._restaurer(avant));
  },

  /** Annulation : les fiches retirées reviennent à leur place, sans perdre
      celles qui auraient été tirées depuis. */
  _restaurer({ pool, courant }) {
    const connus = new Set(pool.map((p) => p.id));
    this.pool = [...pool, ...this.pool.filter((p) => !connus.has(p.id))];
    this._courant = courant;
    this._savePool();
    this._afficher();
  },

  /** État vide du générateur (DESIGN-SYSTEM § 6.7, CODIR 2026-09-03 D9) : la
      grille nue ne disait rien. Pas de bouton en double — « Générer » est
      juste au-dessus, dans la barre ; l'état vide dit à quoi il sert. Retiré
      à la première carte (cf. `generate`). */
  _renderEmptyHint(zone) {
    if (!zone || zone.children.length) return;
    zone.innerHTML = `<div class="empty-state gen-empty">
      <span class="empty-state-title">Aucun PNJ généré</span>
      Appuyez sur Générer. Les filtres sont facultatifs.
    </div>`;
  },

  findInPool(id) {
    return this.pool.find((p) => p.id === id) || null;
  },

  /** Délégation globale du panel (boutons statiques + cartes générées,
      dont le contenu est reconstruit à chaque render sans jamais
      remplacer le conteneur #panel-generator lui-même). */
  init() {
    const panel = document.getElementById("panel-generator");
    if (!panel) return;
    panel.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      switch (el.dataset.action) {
        case "toggle-filters":
          this.toggleFilters();
          break;
        case "set-entity-type":
          this.setEntityType(el.dataset.entityType);
          break;
        case "generate":
          this.generate();
          break;
        case "clear":
          this.clear();
          break;
        case "add-all-to-encounter":
          this.addAllToEncounter();
          break;
        case "discard":
          this.discard(el.dataset.id);
          break;
        case "tirage":
          this.montrer(el.dataset.id);
          break;
        case "tirages-liste":
          this.ouvrirTirages();
          break;
        case "tirages-tous":
          this._tousTirages = !this._tousTirages;
          this._renderTirages();
          break;
        case "verrou":
          this.basculerVerrou(el.dataset.champ);
          break;
        case "relancer":
          this.relancer();
          break;
      }
    });
  },
};

/* Auto-init APRÈS le reste des scripts. Ne pas tester
   `readyState === "loading"` : il vaut déjà "interactive" quand les
   scripts différés s'exécutent, l'init partirait trop tôt.
   DOMContentLoaded ne se déclenche qu'une fois TOUS exécutés. */
if (document.readyState === "complete") {
  Gen.init();
} else {
  document.addEventListener("DOMContentLoaded", () => Gen.init(), { once: true });
}

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.Gen = Gen;
