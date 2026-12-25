"use strict";

/* ============================================================
   AVIS — ce qu'un PNJ pense de l'équipe, campagne par campagne.
   ------------------------------------------------------------
   Une arête `{ from: racine de campagne, to: PNJ, type: "avis", cran, since }`
   dans `RelationsStore`, comme « grillé » et « redevable » : elle s'exporte, se
   fusionne et se purge avec elles. Hors de tout dossier, `from` vaut `LIBRE`.

   L'app n'en change jamais un d'elle-même. Un avis est un MOT ; ce qu'il fait
   aux dés appartient au livre (`avisMod(cran)` des modules d'édition).

   `portee` = les ids du sous-arbre de campagne : un run rangé après coup dans
   une campagne y apporte ses avis. À plusieurs, le plus récent l'emporte.
   ============================================================ */
import { RelationsStore } from "../core/relationsstore.js";

export const Avis = {
  LIBRE: "hors-campagne",
  CRANS: [
    { key: "ennemi", label: "Ennemi" },
    { key: "hostile", label: "Hostile" },
    { key: "mefiant", label: "Méfiant" },
    { key: "neutre", label: "Neutre" },
    { key: "amical", label: "Amical" },
  ],
  label(key) {
    const c = this.CRANS.find((x) => x.key === key);
    return c ? c.label : "";
  },

  /** Qui peut avoir un avis : PNJ et contacts. Ni PJ, ni esprit, ni machine ;
      une créature seulement si elle a une personnalité. */
  concerne(pnj) {
    if (!pnj || pnj._adhoc || pnj.isPC || pnj.pcLight) return false;
    if (["spirit", "sprite", "vehicle"].includes(pnj.type)) return false;
    return pnj.type !== "creature" || !!pnj.flavor;
  },

  _aretes(portee, id) {
    return RelationsStore.edgesWhere({ to: id, type: "avis" })
      .filter((e) => portee.has(e.from))
      .sort((a, b) => String(b.since || "").localeCompare(String(a.since || "")));
  },
  lire(portee, id) {
    const e = this._aretes(portee, id)[0];
    return (e && e.cran) || null;
  },
  /** `cran` vide retire l'avis. */
  poser({ racine, portee }, id, cran) {
    for (const e of this._aretes(portee, id)) RelationsStore.removeWhere({ from: e.from, to: id, type: "avis" });
    if (cran) RelationsStore.upsert({ from: racine, to: id, type: "avis", cran, since: new Date().toISOString() });
  },
  /** Une scène libre se range dans un dossier : les avis qui y ont bougé
      suivent, sans écraser ceux que la campagne connaît déjà. */
  adopter(ou, ids) {
    for (const id of ids) {
      const cran = this.lire(new Set([this.LIBRE]), id);
      if (!cran || this.lire(ou.portee, id)) continue;
      this.poser(ou, id, cran);
      RelationsStore.removeWhere({ from: this.LIBRE, to: id, type: "avis" });
    }
  },

  /** La dernière scène jouée où il était. `traces` = `EncounterStore.traces` ;
      `ids` = toutes les fiches de cette personne. Rend `{ scene, faits }`. */
  rencontre(traces, ids) {
    const y = (t) => ids.some((id) => t.gens.includes(id) || t.faits.some((f) => f.id === id));
    const t = traces.filter((x) => x.jouee && y(x)).sort((a, b) => a.quand - b.quand).at(-1);
    if (!t) return null;
    return { scene: t.id, faits: t.faits.filter((f) => ids.includes(f.id) && ["tombe", "fuite", "avis"].includes(f.kind)) };
  },
};

// Pont couche 2 (voir PLANS/PLAN_MODULES_ES.md).
window.Avis = Avis;
