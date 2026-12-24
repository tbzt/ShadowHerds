"use strict";

/* ============================================================
   LISTE EN FEUILLE — une ligne à l'écran, la liste quand on la touche.
   ------------------------------------------------------------
   Au téléphone, une rangée de noms mange l'écran (grille) ou cache ce qu'elle
   contient (défilement horizontal). Elle devient un bouton qui ouvre cette
   feuille : un nom entier par ligne, défilement vertical.

   La feuille se pose DANS son hôte (`open(hote, …)`) : ses `data-action`
   remontent à la délégation de l'hôte, il n'y a pas de second aiguillage.
   Deux contenus :
     · `html`   : une liste à choix, un geste la referme ;
     · `noeuds` : des éléments VIVANTS de l'écran, accueillis le temps de la
       feuille et rendus à leur place ensuite. Leur rendu ne sait rien de la
       feuille ; c'est leur propriétaire qui la ferme (`close`).
   Une seule feuille à la fois. Échap : la pile d'app.js.
   ============================================================ */
import { Utils } from "../../core/utils.js";
import { FocusTrap } from "./focustrap.js";

export const ListSheet = {
  _el: null,
  _liberer: null,
  _places: [], // [repère laissé à l'écran, élément accueilli]

  isOpen() {
    return !!this._el;
  },

  open(hote, titre, { html = "", noeuds = [], pied = "" }) {
    this.close();
    const el = document.createElement("div");
    el.className = "list-sheet";
    el.classList.toggle("is-haute", !!noeuds.length);
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", titre);
    el.innerHTML = `<div class="list-sheet-corps">
        <div class="cluster list-sheet-tete"><h3>${Utils.escHtml(titre)}</h3><button type="button" class="modal-close" data-fermer aria-label="Fermer">✕</button></div>
        <div class="list-sheet-liste">${html}</div>
        ${pied ? `<div class="cluster list-sheet-pied">${pied}</div>` : ""}
      </div>`;
    el.addEventListener("click", (e) => {
      const choix = !noeuds.length && e.target.closest("[data-action]");
      if (e.target === el || e.target.closest("[data-fermer]") || choix) this.close();
    });
    this._places = noeuds.map((n) => {
      const place = document.createComment("list-sheet");
      n.replaceWith(place);
      el.querySelector(".list-sheet-liste").append(n);
      return [place, n];
    });
    hote.append(el);
    this._el = el;
    this._liberer = FocusTrap.activate(el);
    el.querySelector("[data-fermer]").focus();
  },

  close() {
    if (!this._el) return;
    const el = this._el;
    this._el = null;
    for (const [place, n] of this._places) place.replaceWith(n);
    this._places = [];
    el.remove();
    this._liberer();
    this._liberer = null;
  },
};
