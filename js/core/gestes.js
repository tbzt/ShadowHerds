"use strict";

/* ============================================================
   GESTES — une pile d'annulation qui ne sait rien du jeu.
   ------------------------------------------------------------
   Une PHOTO est une Map clé → valeur à plat. Un geste, c'est l'écart entre
   deux photos : seules les clés qui ont bougé sont gardées. Défaire, c'est
   remettre ces clés-là — et refuser si l'une a encore changé depuis.

   En mémoire seulement : la pile meurt au rechargement, rien n'est stocké.
   Qui prend la photo et qui la remet : l'appelant (`SceneFil`).
   ============================================================ */
const JSON_MARQUE = "\u0001";

export const Gestes = {
  MAX: 20,

  /** Une valeur de photo : les objets deviennent du texte, le reste passe. */
  figer(v) {
    return v !== null && typeof v === "object" ? JSON_MARQUE + JSON.stringify(v) : v;
  },
  /** L'inverse. Un objet NEUF à chaque appel : jamais deux propriétaires. */
  rendre(v) {
    return typeof v === "string" && v.startsWith(JSON_MARQUE) ? JSON.parse(v.slice(1)) : v;
  },

  /** Les clés qui diffèrent : Map clé → [avant, après] (`undefined` = absente). */
  ecart(avant, apres) {
    const out = new Map();
    for (const [k, v] of avant) if (apres.get(k) !== v) out.set(k, [v, apres.get(k)]);
    for (const [k, v] of apres) if (!avant.has(k) && v !== undefined) out.set(k, [undefined, v]);
    return out;
  },

  creer() {
    const pile = [];
    return {
      pousser(libelle, ecart) {
        pile.push({ libelle, ecart });
        if (pile.length > Gestes.MAX) pile.shift();
      },
      dernier: () => pile.at(-1) || null,
      retirer: () => pile.pop() || null,
      /** Du plus récent au plus ancien. */
      libelles: () => pile.map((g) => g.libelle).reverse(),
      vider() {
        pile.length = 0;
      },
    };
  },
};
