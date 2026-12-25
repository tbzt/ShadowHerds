"use strict";

/* ============================================================
   ENCOUNTER STORE — persistance du tracker de combat.

   Sorti d'encounter.js, qui cumulait persistance, règles,
   composition de scène et câblage DOM là où la doctrine en
   tolère deux. Ce module possède SEUL :
     · les deux clés (`encounter_current`, `encounter_by_dossier`),
     · la FORME de la scène persistée et sa version,
     · la carte dossierId → bundle des rencontres rangées.

   Il ne connaît ni le DOM, ni le rendu, ni les règles de round :
   Encounter orchestre, ce module range. Toute écriture passe par
   Storage (prohibition n°2) ; aucune de ces méthodes ne touche
   `localStorage`.

   Les bundles rendus sont DÉTACHÉS (structuredClone) : un appelant
   qui mute ce qu'il a lu ne corrompt pas la copie rangée.
   ============================================================ */
import { Storage } from "./storage.js";

export const EncounterStore = {
  _KEY: "encounter_current",

  /* ---- Rencontre persistante (R1, PLAN_RANGER_LA_RUN.md) -----------------
     Le tracker reste mono-scène ACTIVE ; la persistance multi-scène vit dans
     ce side-key édition-scopé, keyé par id de dossier `kind:"run"`. Clé
     additive (défaut `{}`) : aucune migration nécessaire. */
  _STASH_KEY: "encounter_by_dossier",

  /** Version de la FORME de l'état persisté (round/pass/turnIndex/combatants/
      serverId/v) — distincte du `schemaVersion` de Storage, qui versionne la
      chaîne de migrations elle-même. Si la forme évolue encore, incrémenter
      ici et ajouter le backfill correspondant à la migration de Storage (le
      seul endroit qui migre — voir CONTRIBUTING.md § Versionner les
      schémas). Les scènes persistées avant l'ajout de ce champ sont
      tamponnées `v:1` par cette migration au boot : `readScene()` peut donc
      supposer l'état déjà à niveau, sans rétro-compat locale. */
  _V: 3,

  /** Scène vide au format courant. Le compteur de séquence (journal des
      jets) n'est PAS ici : il est session-only, il appartient à Encounter. */
  emptyScene() {
    // `chase: null` = pas de poursuite en cours. Champ ADDITIF, comme
    // `matrix` en son temps : une scène persistée avant le moteur ⇉ le lit
    // `undefined`, ce que toutes les gardes traitent comme `null` — aucune
    // migration (cf. § Versionner les schémas).
    // `register` = ce que la scène DONNE À REGARDER ("social" | "combat"), pas
    // un moteur : il ne fait rien tourner, il choisit la face des fiches et le
    // titre. Champ ADDITIF lui aussi : une scène persistée avant lui le lit
    // `undefined`, que `Encounter.register()` — seul lecteur — rend "combat"
    // (une partie en cours ne change pas d'aspect). Une scène NEUVE naît
    // "social" : on se parle avant de se battre, et l'initiative bascule.
    return { v: this._V, round: 1, pass: 1, turnIndex: 0, combatants: [], serverId: null, noise: 0, focusId: null, motors: ["combat"], matrix: {}, chase: null, register: "social" };
  },

  /* ---- Scène active ---- */
  readScene() {
    return Storage.get(this._KEY, null);
  },

  writeScene(state) {
    Storage.set(this._KEY, state);
  },

  /* ---- Rencontres rangées, par dossier ---- */
  _texte: null,
  _lue: {},
  /** La carte, en LECTURE SEULE. Jouer la consulte des centaines de fois par
      rendu : on ne redécode que si le texte enregistré a changé. Le texte fait
      foi à chaque appel, donc un import, une autre édition ou un autre onglet
      sont vus sans que personne ait à prévenir. */
  _map() {
    const texte = Storage.brut(this._STASH_KEY);
    if (texte !== this._texte) {
      this._texte = texte;
      this._lue = this._mapNeuve();
    }
    return this._lue;
  },
  /** Une copie à modifier puis à réécrire : si l'écriture échoue, la lecture
      partagée n'a pas bougé. */
  _mapNeuve() {
    return Storage.get(this._STASH_KEY, {});
  },

  /** Bundle détaché du dossier, ou `null`. Sans `rangeeLe` : la date décrit le
      rangement, pas la scène ; elle n'entre pas dans l'état joué. */
  readBundle(dossierId) {
    if (!dossierId) return null;
    const bundle = this._map()[dossierId];
    if (!bundle) return null;
    const { rangeeLe, ...scene } = structuredClone(bundle);
    return scene;
  },

  /** Range une scène et date le rangement (`rangeeLe`, ms). Champ ADDITIF : un
      bundle d'avant ne l'a pas, `summary` rend alors 0. */
  writeBundle(dossierId, bundle) {
    if (!dossierId) return;
    const map = this._mapNeuve();
    map[dossierId] = { ...structuredClone(bundle), rangeeLe: Date.now() };
    Storage.set(this._STASH_KEY, map);
  },

  /** Le rangement tel quel (date comprise), pour le remettre à l'annulation. */
  bundleBrut(dossierId) {
    return structuredClone((dossierId && this._map()[dossierId]) || null);
  },
  remettreBundle(dossierId, brut) {
    if (!dossierId) return;
    if (!brut) return void this.purge([dossierId]);
    const map = this._mapNeuve();
    map[dossierId] = structuredClone(brut);
    Storage.set(this._STASH_KEY, map);
  },

  /** Affordance UI (R4) : un dossier a-t-il une rencontre rangée ? */
  has(dossierId) {
    if (!dossierId) return false;
    return Object.prototype.hasOwnProperty.call(this._map(), dossierId);
  },

  /** Combien de ces dossiers portent une rencontre rangée (lecture seule) — sert
      à NOMMER ce qui va partir dans la confirmation de suppression, avant de le
      purger. */
  countIn(dossierIds) {
    if (!Array.isArray(dossierIds) && !(dossierIds instanceof Set)) return 0;
    const map = this._map();
    let n = 0;
    for (const id of dossierIds) if (Object.prototype.hasOwnProperty.call(map, id)) n++;
    return n;
  },

  /** Purge les rencontres rangées de ces dossiers (VIS-16 Failsafe : un nœud
      supprimé ne doit pas laisser son bundle derrière lui). Sans ça l'entrée
      survit au nœud, ne se voit plus nulle part — et la fusion de sauvegarde
      étant ADDITIVE (`backup.js`), l'orphelin ne meurt pas : il voyage d'un
      appareil à l'autre. Renvoie le nombre d'entrées retirées. */
  purge(dossierIds) {
    if (!Array.isArray(dossierIds) && !(dossierIds instanceof Set)) return 0;
    const map = this._mapNeuve();
    let n = 0;
    for (const id of dossierIds) {
      if (Object.prototype.hasOwnProperty.call(map, id)) { delete map[id]; n++; }
    }
    if (n) Storage.set(this._STASH_KEY, map);
    return n;
  },

  /** Qui était dans ces scènes rangées et ce qu'elles ont retenu (« Déjà vu »).
      `jouee` : quelque chose s'y est passé ; une scène seulement préparée n'est
      pas un souvenir. Lit la carte une fois pour toutes. */
  traces(dossierIds) {
    const map = this._map();
    return dossierIds
      .filter((id) => map[id])
      .map((id) => {
        const b = map[id];
        const gens = b.combatants || [];
        const faits = b.faits || [];
        return {
          id,
          gens: gens.map((c) => c.pnjId),
          faits,
          quand: b.rangeeLe || 0,
          jouee: !!(faits.length || (b.etapes || []).length || b.round > 1 || gens.some((c) => c.hasActed || c.init != null)),
        };
      });
  },

  /** Résumé STATIQUE d'une rencontre rangée (cockpit V4) : lit le bundle du
      dossier sans le restaurer — `{ count, round, rangeeLe }` (combattants et
      round au moment du rangement, date ou 0). `null` si aucun bundle. */
  summary(dossierId) {
    const bundle = dossierId ? this._map()[dossierId] : null;
    if (!bundle) return null;
    return {
      count: (bundle.combatants || []).length,
      round: bundle.round || 1,
      social: bundle.register === "social",
      rangeeLe: bundle.rangeeLe || 0,
      etapes: bundle.etapes || [],
    };
  },
};

// Pont couche 1 (migration modules ES) — retiré en fin de migration.
window.EncounterStore = EncounterStore;
