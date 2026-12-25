"use strict";

/* ============================================================
   ONGLETS — deux onglets ouverts sur la même édition.
   ------------------------------------------------------------
   Chaque module garde sa liste en mémoire et la réécrit ENTIÈRE : un onglet
   resté sur une vieille liste effaçait, à sa première écriture, ce que l'autre
   venait d'ajouter. Dès qu'un autre onglet écrit, on relit ici ce qu'il a
   touché, et rien d'autre.

   Ne doit JAMAIS écrire : deux onglets qui se relisent en écrivant se
   relanceraient sans fin. Le dossier en focus reste propre à chaque onglet ; la
   scène en cours, elle, est commune.
   ============================================================ */
import { FactionStore } from "../core/factionstore.js";
import { RelationsStore } from "../core/relationsstore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { Storage } from "../core/storage.js";
import { DiceLog } from "../widgets/dice/dicelog.js";
import { DiceRoller } from "../widgets/dice/diceroller.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { Notepad } from "../widgets/journal/notepad.js";
import { SceneMarge } from "../widgets/play/scenemarge.js";
import { Characters } from "./characters.js";
import { ContactsBook } from "./contactsbook.js";
import { Encounter } from "./encounter.js";
import { Gen } from "./generator.js";
import { Play } from "./play.js";
import { RunGen } from "./rungen.js";
import { Servers } from "./servers.js";
import { Shadows } from "./shadows.js";

const relire = (m) => {
  m.load();
  m.render();
};
/** clé → relecture en mémoire. L'ordre compte : la scène lit les fiches. */
const LECTEURS = {
  dossiers: () => Dossiers.load(),
  entity_relations: () => RelationsStore.load(),
  entity_factions: () => FactionStore.load(),
  scenarios: () => ScenarioStore.load(),
  gen_runs: () => RunGen.relister(),
  gen_pool: () => Gen.restorePool(),
  shadows_all: () => {
    relire(Shadows);
    Gen.raccorder();
  },
  characters_all: () => relire(Characters),
  contacts_all: () => relire(ContactsBook),
  servers_all: () => relire(Servers),
  threat_reserve: () => DiceRoller.loadThreat(),
};
const SCENE = ["encounter_current", "context", "shadows_all", "characters_all", "contacts_all", "servers_all", "gen_pool", "scenarios", "notebooks", "dossiers"];
/** Propres à l'onglet, ou relus à chaque usage : rien à montrer. */
const MUETTES = ["chargen_draft", "gen_runs_blueprint_purged"];

export const Onglets = {
  _touchees: new Set(),
  _attente: null,
  _vues: null, // empreintes au moment où l'onglet s'est caché

  init() {
    Storage.ecouterAilleurs((cle, edition) => {
      if (cle === null) return location.reload(); // tout a été vidé ailleurs
      if (edition === "global") return void (cle === "diceLog" && DiceLog.relire());
      if (edition !== App.edition || MUETTES.includes(cle)) return;
      this._touchees.add(cle);
      // Un geste écrit plusieurs clés d'affilée : on les relit ensemble.
      clearTimeout(this._attente);
      this._attente = setTimeout(() => this._relire(), 60);
    });
    // Un onglet endormi, ou rendu par « Précédent », a pu manquer l'annonce.
    document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? this._noter() : this._verifier()));
    window.addEventListener("pagehide", () => this._noter());
    window.addEventListener("pageshow", (e) => e.persisted && this._verifier());
  },

  _noter() {
    this._vues = App.edition === "none" ? null : { edition: App.edition, marques: Storage.empreintes() };
  },
  _verifier() {
    const vues = this._vues;
    this._vues = null;
    if (!vues || vues.edition !== App.edition) return;
    const la = Storage.empreintes();
    for (const cle of new Set([...la.keys(), ...vues.marques.keys()]))
      if (la.get(cle) !== vues.marques.get(cle) && !MUETTES.includes(cle)) this._touchees.add(cle);
    this._relire();
  },

  _relire() {
    clearTimeout(this._attente);
    const cles = this._touchees;
    this._touchees = new Set();
    if (!cles.size || App.edition === "none") return;
    for (const [cle, lire] of Object.entries(LECTEURS)) if (cles.has(cle)) lire();
    if (cles.has("dossiers") && DossierBar.current !== "all" && !Dossiers.has(DossierBar.current)) DossierBar.select("all");
    if (cles.has("encounter_current") || cles.has("context")) {
      App.context.suivreScene();
      Encounter.load();
    } else if (SCENE.some((c) => cles.has(c))) Encounter._render();
    DossierBar.refresh();
    Notepad.relire();
    SceneMarge.relireNote();
    const p = document.getElementById("panel-play");
    if (p && p.classList.contains("active")) Play.render();
  },
};

// Pont couche 5 (migration modules ES).
window.Onglets = Onglets;
