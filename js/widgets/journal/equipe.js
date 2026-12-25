"use strict";

/* ============================================================
   ÉQUIPE — qui joue cette campagne. UNE définition, pour la page de campagne,
   la scène, le débrief et les liens de contact : les PJ convoqués sur la
   campagne (`Dossiers.convoke`), plus ceux du run quand on est dans un run.
   Aucune donnée neuve : c'est l'accesseur que le débrief lisait déjà.
   ============================================================ */
import { DossierBar } from "./dossierbar.js";
import { Dossiers } from "./dossiers.js";
import { EncounterStore } from "../../core/encounterstore.js";

const PJ = { types: ["pj"] };

export const Equipe = {
  /** La campagne d'un dossier, ou `null`. */
  campagne(dossierId) {
    let n = dossierId ? Dossiers.get(dossierId) : null;
    while (n && n.kind !== "campaign") n = n.parentId ? Dossiers.get(n.parentId) : null;
    return n ? n.id : null;
  },
  /** Où se range un PJ : la campagne, sinon le run joué seul. Un dossier simple
      ou aucun dossier : nulle part (`null`). */
  lieu(dossierId) {
    return this.campagne(dossierId) || (dossierId && Dossiers.runOf(dossierId)) || null;
  },
  /** Ids de l'équipe vue d'un dossier. */
  ids(dossierId) {
    return dossierId ? DossierBar.convenedIds(dossierId, { ...PJ, includeAncestors: true }) : [];
  },
  /** Fait entrer un PJ ; rend le dossier rejoint s'il vient d'y entrer. */
  rejoindre(pjId, dossierId) {
    const lieu = this.lieu(dossierId);
    return lieu && Dossiers.convoke(lieu, "entity", pjId) ? lieu : null;
  },
  quitter(pjId, lieu) {
    return Dossiers.unconvoke(lieu, "entity", pjId);
  },
  /** Rangé là en propre (sinon il en est par une faction). */
  enPropre(pjId, lieu) {
    return Dossiers.convokesOf(lieu).some((c) => c && c.ref === "entity" && c.id === pjId);
  },
  /** Tout le casting des AUTRES campagnes : leurs PJ ne sont pas d'ici. */
  ailleurs(dossierId) {
    const ici = this.campagne(dossierId);
    const ids = new Set();
    for (const d of Dossiers.list()) {
      if (!Dossiers.convokesOf(d.id).length) continue;
      const c = this.campagne(d.id);
      if (c && c !== ici) for (const id of DossierBar.convenedIds(d.id)) ids.add(id);
    }
    return ids;
  },
  /** PJ vus dans les scènes d'un dossier. `vivante` = l'état en cours, si elle
      s'y joue : elle n'est pas encore rangée. Rend un `Set` d'ids. */
  vus(dossierId, vivante = null) {
    const la = new Set(EncounterStore.traces([...Dossiers.descendantIds(dossierId)]).flatMap((t) => t.gens));
    for (const c of (vivante && vivante.combatants) || []) la.add(c.pnjId);
    return la;
  },
};
