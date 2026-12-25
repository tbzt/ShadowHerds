"use strict";

/* ============================================================
   ÉCRAN JOUEURS — la pièce que l'autre onglet affiche en ce moment.
   ------------------------------------------------------------
   Clé `ecran_joueurs`, propre à l'APPAREIL : hors sauvegarde et hors
   synchronisation (absente de `Backup.KEYS`). Elle ne contient que la VUE,
   déjà triée par `Piece.vue` : aucun texte resté au MJ n'y entre.

   Une pièce oubliée ne s'affiche pas à la séance suivante : passé `DUREE`, elle
   ne compte plus. Feuille : dépend de Storage seul.
   ============================================================ */
import { Storage } from "./storage.js";

export const EcranJoueurs = {
  _key: "ecran_joueurs",
  DUREE: 12 * 3600 * 1000,

  /** `{ cle, vue, quand }`, ou null. */
  lire() {
    const m = Storage.get(this._key, null);
    return m && m.vue && Date.now() - m.quand < this.DUREE ? m : null;
  },
  montrer(cle, vue) {
    return Storage.set(this._key, { cle, vue, quand: Date.now() });
  },
  retirer() {
    Storage.set(this._key, null);
  },
};
