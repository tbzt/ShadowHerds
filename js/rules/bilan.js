"use strict";

/* ============================================================
   BILAN — ce que les scènes d'un run ont laissé, prêt à être débriefé.
   ------------------------------------------------------------
   Lecture seule. Les faits viennent des scènes (`faits[]`, écrits par
   `SceneFil`) ; indices et horloges se lisent dans la TRAME, leur seule
   vérité : les gestes faits hors scène, depuis Jouer, comptent aussi.

   Un fait = { cle, kind, id, nom, round, t, … }. Une clé par scène : la même
   personne tombée deux fois n'y est qu'une fois.
   ============================================================ */
import { ScenarioStore } from "../core/scenariostore.js";
import { Avis } from "./avis.js";

export const Bilan = {
  /** Le SORT d'un adversaire (`pnj.destin.etat`). `revient` : peut-il être
      proposé comme visage récurrent ? L'app n'en choisit jamais un elle-même :
      sans réponse du MJ, c'est « à décider ». */
  SORTS: [
    { key: "adecider", label: "À décider", revient: false },
    { key: "mort", label: "Mort", revient: false },
    { key: "arrete", label: "Arrestation", revient: false },
    { key: "fuite", label: "Fuite", revient: true },
  ],
  sort(pnj) {
    const etat = pnj && pnj.destin && pnj.destin.etat;
    return this.SORTS.find((s) => s.key === etat) || null;
  },
  /** Peut-on proposer de le ramener ? Vrai pour qui n'a pas de sort. */
  revient(pnj) {
    const s = this.sort(pnj);
    return !s || s.revient;
  },

  /** `scenes` = [{ id, nom, faits }] dans l'ordre du run ; `trame` ou null. */
  deRun({ scenes = [], trame = null } = {}) {
    const gens = new Map();
    const avis = new Map();
    for (const s of scenes)
      for (const f of s.faits || [])
        if (f.kind === "tombe" || f.kind === "fuite") gens.set(f.id, { ...f, scene: s.nom });
        // D'où il partait au début du run, où il en est à la fin.
        else if (f.kind === "avis") avis.set(f.id, { ...f, de: avis.has(f.id) ? avis.get(f.id).de : f.de, scene: s.nom });
    const clues = (trame && trame.clues) || [];
    const trouves = clues.filter((c) => ScenarioStore.isClueRevealed(trame, c.id));
    const horloges = ((trame && trame.clocks) || [])
      .map((c) => ({ id: c.id, nom: c.title || "Compte à rebours", n: ScenarioStore.clockFill(trame, c.id), max: c.segments }))
      .filter((c) => c.n > 0);
    return {
      gens: [...gens.values()],
      avis: [...avis.values()],
      horloges,
      indices: { trouves: trouves.map((c) => this.texteIndice(trame, c)), total: clues.length },
    };
  },

  texteIndice(trame, clue) {
    const fait = ((trame && trame.infoNodes) || []).find((n) => n.id === clue.toInfoNode);
    return clue.description || (fait && fait.fact) || "Indice";
  },

  /** « Neutre → Hostile », ou le seul avis connu. */
  avis(f) {
    if (!f.vers) return "n'a plus d'avis";
    return [Avis.label(f.de), Avis.label(f.vers)].filter(Boolean).join(" → ");
  },

  /** Où et quand, en clair : « au round 3, Le dock 44 ». */
  ou(f) {
    return [f.round ? `au round ${f.round}` : "", f.scene || ""].filter(Boolean).join(", ");
  },

  /** Un fait en une ligne, pour la marge du MJ. */
  phrase(f) {
    switch (f.kind) {
      case "tombe":
        return `${f.nom} ${f.ci ? "hors service" : "hors de combat"}`;
      case "fuite":
        return `${f.nom} a fui`;
      case "indice":
        return `Indice : ${f.nom}`;
      case "horloge":
        return `${f.nom} à ${f.n} sur ${f.max}`;
      case "presage":
        return `Présage : ${f.nom}`;
      case "avis":
        return `${f.nom} : ${this.avis(f)}`;
      case "savoir":
        return `${f.equipe ? "L'équipe" : "Des présents"} ${f.equipe ? "sait" : "savent"} ${f.nom}${f.par ? `, dit par ${f.par}` : ""}`;
      case "etape":
        return `Étape : ${f.nom}`;
    }
    return f.nom || "";
  },
};

// Pont couche 2 (voir PLANS/PLAN_MODULES_ES.md).
window.Bilan = Bilan;
