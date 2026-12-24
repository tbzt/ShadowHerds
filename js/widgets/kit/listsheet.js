"use strict";

/* ============================================================
   LISTE EN FEUILLE — une ligne à l'écran, la liste quand on la touche.
   ------------------------------------------------------------
   Au téléphone, une rangée de noms mange l'écran (grille) ou cache ce qu'elle
   contient (défilement horizontal). Elle devient un bouton qui ouvre cette
   feuille : un nom entier par ligne, défilement vertical.

   La feuille se pose DANS son hôte (`open(hote, …)`) : ses `data-action`
   remontent à la délégation de l'hôte, il n'y a pas de second aiguillage.
   Un geste la ferme, sauf s'il porte `data-garde` (cocher « a joué » en série).
   Une seule feuille à la fois. Échap : la pile d'app.js.
   ============================================================ */
import { Utils } from "../../core/utils.js";
import { FocusTrap } from "./focustrap.js";

export const ListSheet = {
  _el: null,
  _liberer: null,

  isOpen() {
    return !!this._el;
  },

  open(hote, titre, html) {
    this.close();
    const el = document.createElement("div");
    el.className = "list-sheet";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", titre);
    el.innerHTML = `<div class="list-sheet-corps">
        <div class="cluster list-sheet-tete"><h3>${Utils.escHtml(titre)}</h3><button type="button" class="modal-close" data-fermer aria-label="Fermer">✕</button></div>
        <div class="list-sheet-liste">${html}</div>
      </div>`;
    el.addEventListener("click", (e) => {
      const geste = e.target.closest("[data-action]");
      if (e.target === el || e.target.closest("[data-fermer]") || (geste && !("garde" in geste.dataset))) this.close();
    });
    hote.append(el);
    this._el = el;
    this._liberer = FocusTrap.activate(el);
    el.querySelector("[data-fermer]").focus();
    el.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  },

  /** Réécrit la liste ouverte, sans perdre ni la position ni le focus. */
  refresh(html) {
    if (!this._el) return;
    const liste = this._el.querySelector(".list-sheet-liste");
    const { action, id } = (liste.contains(document.activeElement) && document.activeElement.dataset) || {};
    const y = liste.scrollTop;
    liste.innerHTML = html;
    liste.scrollTop = y;
    if (action) liste.querySelector(`[data-action="${action}"][data-id="${CSS.escape(id || "")}"]`)?.focus();
  },

  close() {
    if (!this._el) return;
    const el = this._el;
    this._el = null;
    el.remove();
    this._liberer();
    this._liberer = null;
  },
};
