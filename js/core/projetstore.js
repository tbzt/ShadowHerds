"use strict";

/* ============================================================
   PROJET STORE — ce qu'une faction prépare, campagne par campagne.
   ------------------------------------------------------------
   Une liste plate par édition, clé additive `campaign_projects` :

     { id, campaignId, cle, but, etapes: [texte], fait, objectif?, avis?,
       runId?, creeLe }

   `cle` = l'ancre canon de la faction (« yakuza »), sinon son id : deux copies
   de la même Yakuza partagent un projet. `fait` = nombre d'étapes derrière
   elle ; `fait === etapes.length` = le projet aboutit. `avis` = ce que la
   faction pense de l'équipe (mêmes crans que `Avis`). `runId` = le run né du
   projet abouti. L'id se déduit de la campagne et de la clé : deux appareils
   ne créent pas deux projets pour la même faction.

   Aucune copie en mémoire, comme ChronicleStore. N'écrit que sur validation du
   MJ (`EntreSeances`). Réservé au MJ : ni écran joueurs, ni briefing, ni
   impression, ni Foundry. Feuille : dépend de Storage seul.
   ============================================================ */
import { Storage } from "./storage.js";

export const ProjetStore = {
  _key: "campaign_projects",

  _tout() {
    const l = Storage.get(this._key, []);
    return Array.isArray(l) ? l.filter((x) => x && x.id && x.cle) : [];
  },
  /** Les projets d'une campagne, complets quel que soit le contenu lu. */
  deCampagne(campaignId) {
    return this._tout()
      .filter((x) => x.campaignId === campaignId)
      .map((x) => {
        const etapes = Array.isArray(x.etapes) ? x.etapes.map(String) : [];
        return { ...x, but: String(x.but || ""), etapes, fait: Math.max(0, Math.min(etapes.length, x.fait | 0)) };
      });
  },
  trouver(campaignId, cle) {
    return this.deCampagne(campaignId).find((x) => x.cle === cle) || null;
  },
  /** `projet` sans but ni avis = plus rien à retenir, la ligne disparaît. Rend
      ce qui était là, à redonner tel quel à `poser` pour annuler. */
  poser(campaignId, cle, projet) {
    const avant = this.trouver(campaignId, cle);
    const id = `projet:${campaignId}:${cle}`;
    const l = this._tout().filter((x) => x.id !== id);
    if (projet && (projet.but || projet.avis))
      l.push({ creeLe: new Date().toISOString(), ...projet, id, campaignId, cle });
    Storage.set(this._key, l);
    return avant;
  },
  abouti(p) {
    return !!(p && p.but && p.etapes.length && p.fait >= p.etapes.length);
  },

  /** Suppression de dossiers (`ids` = Set) : les projets d'une campagne partent
      avec elle ; un projet dont le run est supprimé peut en faire un autre.
      Rend les projets touchés, tels qu'ils étaient. */
  purger(ids) {
    const l = this._tout();
    const reste = l
      .filter((x) => !ids.has(x.campaignId))
      .map((x) => (ids.has(x.runId) ? { ...x, runId: undefined } : x));
    if (JSON.stringify(reste) !== JSON.stringify(l)) Storage.set(this._key, reste);
    return l.filter((x) => ids.has(x.campaignId) || ids.has(x.runId));
  },
  /** Annulation d'une purge. Un projet encore là a pu avancer : il ne
      retrouve que son run. */
  remettre(avant) {
    if (!avant.length) return;
    const l = this._tout();
    for (const p of avant) {
      const la = l.find((x) => x.id === p.id);
      if (!la) l.push(p);
      else if (!la.runId) la.runId = p.runId;
    }
    Storage.set(this._key, l);
  },
};

// Pont couche 1 (voir PLANS/PLAN_MODULES_ES.md).
window.ProjetStore = ProjetStore;
