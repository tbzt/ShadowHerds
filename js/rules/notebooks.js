"use strict";

/* ============================================================
   NOTEBOOKS (R2, PLAN_RANGER_LA_RUN.md) — carnets keyés par dossier id.
   ------------------------------------------------------------
   Un carnet = UN document markdown par dossier (campagne/run) — pas d'arbre,
   pas de sous-blobs : « Run »/« Rencontre » vivent comme des TITRES `# ` dans
   le texte (doctrine anti-parseur, conservée). Le carnet courant = le
   dossier courant (DossierBar.current), résolu par l'appelant : ce module
   reste une FEUILLE, dépendances Storage + Utils seules, aucune connaissance
   de DossierBar.

   Clé Storage additive `notebooks = { version:1, entries: { [dossierId or
   "__global__"]: "<doc>" } }` — pas de migration nécessaire (nouvelle clé).
   ============================================================ */
import { Storage } from "../core/storage.js";

export const Notebooks = {
  _KEY: "notebooks",
  _GLOBAL: "__global__",
  _observers: new Set(),

  /** Deux éditeurs montrent le même carnet (✎ et la marge de la scène) :
      chaque écriture prévient, sans quoi le second, resté sur l'ancien texte,
      l'écraserait à la frappe suivante. */
  subscribe(cb) {
    this._observers.add(cb);
    return () => this._observers.delete(cb);
  },

  /** Toujours relu. Une copie gardée en mémoire survivait au changement
      d'édition, à l'import et à la synchronisation ; la frappe suivante
      réécrivait alors les anciens carnets par-dessus les bons. */
  load() {
    const data = Storage.get(this._KEY, null);
    return data && data.entries ? data : { version: 1, entries: {} };
  },

  get(dossierId) {
    return this.load().entries[dossierId || this._GLOBAL] || "";
  },

  set(dossierId, doc) {
    const data = this.load();
    data.entries[dossierId || this._GLOBAL] = doc;
    Storage.set(this._KEY, data);
    for (const cb of this._observers) cb();
  },

  /** Retire des carnets et les REND, pour l'annulation. */
  retirer(ids) {
    const data = this.load();
    const pris = Object.entries(data.entries).filter(([id]) => ids.has(id));
    if (!pris.length) return pris;
    for (const [id] of pris) delete data.entries[id];
    Storage.set(this._KEY, data);
    for (const cb of this._observers) cb();
    return pris;
  },
  remettre(pris) {
    for (const [id, doc] of pris) if (!this.get(id)) this.set(id, doc);
  },

  /* Le débrief est une section titrée du carnet. Écriture et lecture vivent
     ici, côte à côte : c'est le seul titre que l'app relise, et seulement pour
     le montrer (page de campagne). */
  _DEBRIEF: "## Débrief — ",
  /** Un titre gardé d'une note couperait la section : il descend d'un cran. */
  enSection(texte) {
    return texte.trim().replace(/^#{1,2} /gm, "### ");
  },
  ajouterDebrief(dossierId, brut) {
    const texte = this.enSection(brut);
    const section = `${this._DEBRIEF}${new Date().toLocaleDateString("fr-FR")}\n\n${texte}`;
    const prev = this.get(dossierId);
    this.set(dossierId, prev ? `${prev}\n\n${section}` : section);
  },
  /** `[{ quand (ms, 0 si illisible), texte }]`, dans l'ordre du carnet. Une
      section court jusqu'au titre suivant de même niveau ou plus haut. */
  debriefs(dossierId) {
    const out = [];
    let cur = null;
    for (const ligne of this.get(dossierId).split("\n")) {
      if (ligne.startsWith(this._DEBRIEF)) {
        const m = ligne.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        cur = { quand: m ? new Date(+m[3], m[2] - 1, +m[1]).getTime() : 0, texte: "" };
        out.push(cur);
      } else if (/^#{1,2} /.test(ligne)) cur = null;
      else if (cur) cur.texte += ligne + "\n";
    }
    for (const d of out) d.texte = d.texte.trim();
    return out;
  },

  /** Le carnet sans ses débriefs : ce qui a été noté en préparant et en jouant. */
  notes(dossierId) {
    const out = [];
    let dedans = false;
    for (const ligne of this.get(dossierId).split("\n")) {
      if (/^#{1,2} /.test(ligne)) dedans = ligne.startsWith(this._DEBRIEF);
      if (!dedans) out.push(ligne);
    }
    return out.join("\n").trim();
  },

  /** Map dossierId→document, pour le scan Mentions (Palette/backlinks/tags)
      qui doit voir tous les carnets, pas seulement le carnet courant. */
  all() {
    return this.load().entries;
  },

  /** Amorçage paresseux, une seule fois : si AUCUN carnet n'existe encore
      (première ouverture après la migration), semer `dossierId` depuis
      l'ancien bloc-notes global `sessionNotes` (secours gardé 1 release).
      Idempotent : no-op dès qu'un carnet existe, quel qu'il soit. */
  seedFromLegacyIfEmpty(dossierId) {
    const data = this.load();
    if (Object.keys(data.entries).length) return;
    const legacy = Storage.getGlobal("sessionNotes", "");
    if (!legacy) return;
    data.entries[dossierId || this._GLOBAL] = legacy;
    Storage.set(this._KEY, data);
  },
};

// Pont couche 2 (migration modules ES) — retiré en fin de migration.
window.Notebooks = Notebooks;
