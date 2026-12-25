"use strict";

/* ============================================================
   SUITE — d'une trame et des scènes d'un run, ce qu'on peut jouer ensuite.
   ------------------------------------------------------------
   Lecture seule. Une ÉTAPE est prévue (nœud de trame), une SCÈNE est jouée
   (dossier + rencontre). Le lien tient dans la rencontre : `state.etapes`, les
   étapes qui s'y sont jouées (souvent une ; plusieurs si l'histoire avance
   sans changer de lieu). Il se range, s'exporte et se défait avec elle.
   ============================================================ */
import { ScenarioStore } from "../core/scenariostore.js";

export const Suite = {
  /** `scenes` = [{ id, etapes }]. Rend :
      · `ouvertes` : l'étape courante si elle n'est pas encore jouée (début de
        trame, ou horloge qui vient de la déclencher), puis ses sorties ;
      · `reste` : les autres étapes jamais jouées, dans l'ordre de la trame. */
  de(trame, scenes = []) {
    if (!trame) return { courante: null, ouvertes: [], reste: [] };
    const jouees = new Set(scenes.flatMap((s) => s.etapes || []));
    const rt = trame.runtime || {};
    const noeud = (id) => trame.sceneNodes.find((n) => n.id === id) || null;
    const courante = rt.currentSceneId ? noeud(rt.currentSceneId) : null;
    const ouvertes = [];
    const ouvrir = (n, arete = null) => {
      if (n && !ouvertes.some((o) => o.noeud === n)) ouvertes.push({ noeud: n, arete });
    };
    if (!courante) {
      const debut = trame.sceneNodes.find((n) => n.type === "accroche") || trame.sceneNodes[0];
      if (debut && !jouees.has(debut.id)) ouvrir(debut);
    } else {
      if (!jouees.has(courante.id)) ouvrir(courante);
      const fermees = new Set(rt.closedEdgeIds || []);
      for (const e of trame.sceneEdges)
        if (e.from === courante.id && !fermees.has(e.id)) ouvrir(noeud(e.to), e);
    }
    const vues = new Set(ouvertes.map((o) => o.noeud));
    return {
      courante,
      ouvertes: ouvertes.map((o) => ({ ...o, scene: this.sceneDe(o.noeud.id, scenes) })),
      reste: trame.sceneNodes.filter((n) => !vues.has(n) && !jouees.has(n.id)),
    };
  },
  /** La scène où cette étape s'est jouée en dernier, ou `null`. */
  sceneDe(noeudId, scenes) {
    const s = scenes.filter((x) => (x.etapes || []).includes(noeudId)).at(-1);
    return s ? s.id : null;
  },
  /** Indices ancrés à l'étape et pas encore trouvés. */
  indicesATrouver(trame, noeudId) {
    return (trame.clues || []).filter(
      (c) => (c.anchorSceneNodes || []).includes(noeudId) && !ScenarioStore.isClueRevealed(trame, c.id),
    ).length;
  },
};
