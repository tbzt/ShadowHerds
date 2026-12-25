"use strict";

/* ============================================================
   ARBRE — supprimer et copier un dossier avec tout ce qui en dépend.
   ------------------------------------------------------------
   Un dossier n'est qu'un nœud ; ce qui le désigne vit dans une dizaine de
   magasins. Chacun sait retirer et remettre SA part ; ce module les ordonne, et
   n'a aucune donnée à lui.

   Supprimer : partent les scènes, les carnets, la chronologie et les avis de la
   campagne. Restent, simplement déliés, ce qui a été écrit pour lui-même : la
   trame, le topos, les lieux, les factions, les fiches.
   « Annuler » remet chaque part à sa place, sans rejouer un instantané global :
   ce que le meneur a fait entre-temps demeure.

   Copier : la préparation, jamais la partie. L'équipe, les scènes jouées, les
   débriefs, la chronologie, les avis, ce qui s'est appris et les projets
   appartiennent à l'autre table. Les fiches sont les MÊMES des deux côtés, et le message le dit.
   ============================================================ */
import { ChronicleStore } from "../core/chroniclestore.js";
import { EncounterStore } from "../core/encounterstore.js";
import { FactionStore } from "../core/factionstore.js";
import { PlaceStore } from "../core/placestore.js";
import { ProjetStore } from "../core/projetstore.js";
import { RelationsStore } from "../core/relationsstore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { Storage } from "../core/storage.js";
import { toast, toastUndo } from "../core/utils.js";
import { Notebooks } from "../rules/notebooks.js";
import { Savoir } from "../rules/savoir.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { Dialog } from "../widgets/kit/dialog.js";
import { Characters } from "./characters.js";
import { ContactsBook } from "./contactsbook.js";
import { Encounter } from "./encounter.js";
import { PnjLookup } from "./pnjlookup.js";
import { RunGen } from "./rungen.js";
import { Servers } from "./servers.js";
import { Shadows } from "./shadows.js";

const DUREE = 10000;
const NOMS = { campaign: "la campagne", run: "le run", scene: "la scène" };
const n = (x, un, des) => (x ? `${x} ${x > 1 ? des : un}` : "");
const enumerer = (l) => l.filter(Boolean).join(", ").replace(/, ([^,]*)$/, " et $1");

export const Arbre = {
  /* ---- Supprimer ---- */
  async supprimer(id) {
    const d = Dossiers.get(id);
    if (!d) return;
    const ok = await Dialog.confirm({
      title: `Supprimer ${NOMS[d.kind] || "le dossier"}`,
      message: this._annonce(d),
      confirmLabel: "Supprimer",
      danger: true,
    });
    if (!ok || !Dossiers.has(id)) return;
    const avant = this.effacer(id);
    this._rafraichir();
    toastUndo(`« ${d.name} » ${d.kind === "campaign" || d.kind === "scene" ? "supprimée" : "supprimé"}.`, () => this.remettre(avant), DUREE);
  },

  /** Ce qui part, ce qui reste : dit avant, avec les vrais nombres. */
  _annonce(d) {
    const ids = Dossiers.descendantIds(d.id);
    const sous = [...ids].filter((x) => x !== d.id);
    const de = (kind) => sous.filter((x) => Dossiers.kindOf(x) === kind).length;
    const encours = ids.has(Encounter.activeDossierId);
    const part = enumerer([
      n(de("run"), "run", "runs"),
      n(de("scene"), "scène", "scènes"),
      n(sous.length - de("run") - de("scene"), "autre dossier", "autres dossiers"),
      n([...ids].filter((x) => Notebooks.get(x).trim()).length, "page de notes", "pages de notes"),
      n(ChronicleStore.compter(ids), "événement de la chronologie", "événements de la chronologie"),
      n(ProjetStore.deCampagne(d.id).length, "faction suivie", "factions suivies"),
    ]);
    const trames = ScenarioStore.all().filter((s) => ids.has(s.runId)).length;
    const topos = [...ids].reduce((t, x) => t + RunGen.forDossier(x).length, 0);
    const reste = enumerer(["les fiches", trames && (trames > 1 ? `les ${trames} schémas de scènes` : "le schéma des scènes"), topos && (topos > 1 ? `les ${topos} jobs` : "le job")]);
    return [
      `« ${d.name} »${part ? ` part avec ${part}` : " sera supprimé"}.`,
      encours && "La scène en cours en fait partie : elle sera fermée.",
      `Vous gardez ${reste}.`,
    ]
      .filter(Boolean)
      .join("\n\n");
  },

  _collections() {
    return [Shadows, Characters, ContactsBook, Servers];
  },

  /** Supprime sans demander. Rend de quoi tout remettre. */
  effacer(id) {
    const ids = Dossiers.descendantIds(id);
    const avant = { id, arbre: Dossiers.photo(id), dossier: DossierBar.current, scene: null };
    if (ids.has(Encounter.activeDossierId)) {
      avant.scene = { id: Encounter.activeDossierId, etat: structuredClone(Encounter.state) };
      Encounter.reprendre(null, Encounter._empty());
    }
    avant.rangees = [...ids].filter((x) => EncounterStore.has(x)).map((x) => [x, EncounterStore.bundleBrut(x)]);
    EncounterStore.purge(ids);
    avant.carnets = Notebooks.retirer(ids);
    avant.chronique = ChronicleStore.purger(ids);
    avant.projets = ProjetStore.purger(ids);
    // Avis et contacts grillés partent d'une campagne ; un événement a ses liens.
    avant.liens = RelationsStore.purgeEntities(new Set([...ids, ...avant.chronique.map((e) => e.id)]));
    avant.trames = ScenarioStore.delier(ids);
    avant.topos = RunGen.delier(ids);
    avant.lieux = PlaceStore.delier(ids);
    avant.factions = FactionStore.delier(ids);
    avant.destins = this._delierDestins(ids);
    avant.equipe = ids.has(Characters.getActiveTeamId()) ? Characters.getActiveTeamId() : null;
    if (avant.equipe) Characters.setActiveTeamId(null);
    const parent = (Dossiers.get(id) || {}).parentId;
    Dossiers.remove(id);
    if (ids.has(DossierBar.current)) DossierBar.select(parent || "all");
    return avant;
  },
  /** Un mort reste mort ; il ne dit plus dans quel run. */
  _delierDestins(ids) {
    const pris = [];
    for (const col of this._collections()) {
      const touches = col.data.all.filter((e) => e && e.destin && ids.has(e.destin.runId));
      for (const e of touches) {
        pris.push({ id: e.id, runId: e.destin.runId });
        delete e.destin.runId;
      }
      if (touches.length) col.save();
    }
    return pris;
  },

  remettre(avant) {
    Dossiers.remettre(avant.arbre);
    for (const [id, brut] of avant.rangees) if (!EncounterStore.has(id)) EncounterStore.remettreBundle(id, brut);
    Notebooks.remettre(avant.carnets);
    for (const e of avant.chronique) ChronicleStore.remettre(e);
    ProjetStore.remettre(avant.projets);
    RelationsStore.addEdges(avant.liens);
    ScenarioStore.relier(avant.trames);
    RunGen.relier(avant.topos);
    PlaceStore.relier(avant.lieux);
    FactionStore.relier(avant.factions);
    const runs = new Map(avant.destins.map((x) => [x.id, x.runId]));
    for (const col of this._collections()) {
      const eux = col.data.all.filter((e) => runs.has(e.id) && e.destin && !e.destin.runId);
      for (const e of eux) e.destin.runId = runs.get(e.id);
      if (eux.length) col.save();
    }
    if (avant.equipe && !Characters.getActiveTeamId()) Characters.setActiveTeamId(avant.equipe);
    if (avant.scene) {
      // Une autre scène a pu s'ouvrir : celle-ci attend alors, rangée.
      if (!Encounter.activeDossierId && !Encounter.state.combatants.length) Encounter.reprendre(avant.scene.id, avant.scene.etat);
      else {
        EncounterStore.writeBundle(avant.scene.id, avant.scene.etat);
        toast(`« ${Dossiers.nameOf(avant.scene.id)} » est rangée : une autre scène est ouverte.`);
      }
    }
    if (Dossiers.has(avant.dossier)) DossierBar.select(avant.dossier);
    this._rafraichir();
  },

  /* ---- Copier ---- */
  copier(id) {
    const d = Dossiers.get(id);
    if (!d || d.kind !== "campaign") return;
    const ids = [...Dossiers.descendantIds(id)];
    // Une scène née en jouant raconte l'autre partie ; préparée, elle suit.
    const jouees = new Set(EncounterStore.traces(ids).filter((t) => t.jouee).map((t) => t.id));
    const vive = Encounter.activeDossierId;
    if (vive && (Encounter.state.faits || Encounter.state.etapes || Encounter.state.round > 1)) jouees.add(vive);
    const pj = (x) => !!(PnjLookup.find(x) || {}).isPC;
    const sauf = new Set(
      ids.filter((x) => Dossiers.kindOf(x) === "scene" && jouees.has(x) && !Dossiers.convokesOf(x).some((c) => c.ref !== "entity" || !pj(c.id))),
    );
    const res = Dossiers.duplicateSubtree(id, { sauf, convoque: (x) => !pj(x) });
    const trames = [];
    const neufs = new Map();
    for (const sc of [...ScenarioStore.all()])
      if (res.idMap[sc.runId]) trames.push(ScenarioStore.copier(sc.id, res.idMap[sc.runId], neufs).id);
    Savoir.copier(neufs, new Set(Dossiers.descendantIds(Dossiers.rootOf(id))));
    const topos = RunGen.copier(res.idMap);
    for (const [ancien, neuf] of Object.entries(res.idMap)) {
      const texte = jouees.has(ancien) ? "" : Notebooks.notes(ancien);
      if (texte) Notebooks.set(neuf, texte);
    }
    const defaire = () => {
      this.effacer(res.rootId);
      for (const t of trames) ScenarioStore.remove(t);
      RunGen.oublier(topos);
      this._rafraichir();
    };
    if (!this._ecrite(res.rootId, trames)) {
      defaire();
      return void toast(`Pas assez de place : « ${d.name} » n'a pas été copiée.`, "danger", 6000);
    }
    this._rafraichir();
    const quoi = enumerer([
      n(Dossiers.runsOf(res.rootId).length, "run", "runs"),
      n(trames.length, "schéma", "schémas"),
    ]);
    toastUndo(
      `« ${Dossiers.nameOf(res.rootId)} »${quoi ? ` : ${quoi}` : ""}, sans l'équipe ni ce qui a été joué. Les PNJ sont les mêmes fiches dans les deux campagnes.`,
      defaire,
      DUREE,
    );
  },
  /** Relu du stockage : une place insuffisante laisserait une demi-copie. */
  _ecrite(racine, trames) {
    const la = new Set((Storage.get("scenarios", []) || []).map((s) => s.id));
    return Storage.get("dossiers", []).some((x) => x.id === racine) && trames.every((t) => la.has(t));
  },

  _rafraichir() {
    DossierBar.refresh();
    const p = document.getElementById("panel-play");
    if (p && p.classList.contains("active") && typeof Play !== "undefined") Play.render();
  },
};

// Pont couche 5 (migration modules ES) : DossierBar et Jouer l'appellent en global.
window.Arbre = Arbre;
