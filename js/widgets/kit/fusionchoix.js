"use strict";

/* ============================================================
   FUSION CHOIX — les fiches changées des deux côtés, une ligne chacune.
   ------------------------------------------------------------
   « Celle d'ici » est choisie d'avance : le meneur ne corrige que les
   exceptions. Rend les lignes où l'AUTRE version l'emporte, ou
   `null` s'il ferme : l'appelant n'écrit et n'envoie alors rien.
   Ne connaît que les lignes de `Fusion.ecarts`.
   ============================================================ */
import { CardRenderer } from "../card/cardrenderer.js";
import { FocusTrap } from "./focustrap.js";

export const FusionChoix = {
  _rendre: null,
  _piege: null,

  demander(lignes) {
    this._fermer(null);
    this._lignes = lignes;
    const o = this._monter();
    this._peindre(o, lignes);
    o.classList.add("open");
    this._piege = FocusTrap.activate(o);
    o.querySelector('[data-fusion="valider"]').focus();
    return new Promise((r) => (this._rendre = r));
  },

  _monter() {
    let o = document.getElementById("fusion-overlay");
    if (o) return o;
    o = document.createElement("div");
    o.id = "fusion-overlay";
    o.className = "modal-overlay dialog-overlay";
    o.setAttribute("role", "dialog");
    o.setAttribute("aria-modal", "true");
    o.setAttribute("aria-labelledby", "fusion-titre");
    document.body.appendChild(o);
    o.addEventListener("click", (e) => this._clic(e));
    // En capture : avant les raccourcis de l'app, comme `Dialog`.
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !o.classList.contains("open")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this._fermer(null);
      },
      true,
    );
    return o;
  },

  _peindre(o, lignes) {
    const esc = CardRenderer._esc;
    const paire = (attr, nom) => `
      <span class="debrief-choix" role="group" aria-label="${esc(nom)}">
        <button type="button" class="debrief-choix-btn" ${attr} data-cote="ici" aria-pressed="true">Celle d'ici</button>
        <button type="button" class="debrief-choix-btn" ${attr} data-cote="autre" aria-pressed="false">L'autre</button>
      </span>`;
    const pl = lignes.length > 1;
    o.innerHTML = `
      <div class="modal fusion-modal">
        <div class="cluster modal-header">
          <span class="modal-title" id="fusion-titre">${lignes.length} ${pl ? "éléments ont" : "élément a"} changé des deux côtés</span>
          <button type="button" class="modal-close" data-fusion="fermer" aria-label="Fermer sans fusionner">✕</button>
        </div>
        <div class="modal-body fusion-corps">
          <p class="fusion-aide">Choisissez la version à garder. Tout le reste est réuni, notes comprises.</p>
          ${pl ? `<div class="debrief-fait fusion-tout"><span class="debrief-fait-corps"><b>Tout d'un coup</b></span>${paire('data-tout="1"', "Tout d'un coup")}</div>` : ""}
          <div class="fusion-lignes">${lignes
            .map(
              (l, i) => `<div class="debrief-fait">
                <span class="debrief-fait-corps"><b>${esc(l.nom || l.sorte)}</b><span class="debrief-fait-ou">${esc([l.edition, l.nom && l.sorte, l.diffs.join(", ")].filter(Boolean).join(" · "))}</span></span>
                ${paire(`data-ligne="${i}"`, l.nom || l.sorte)}
              </div>`,
            )
            .join("")}</div>
        </div>
        <div class="cluster cluster--end modal-footer">
          <button type="button" class="btn-secondary" data-fusion="fermer">Annuler</button>
          <button type="button" class="btn-primary" data-fusion="valider">Fusionner</button>
        </div>
      </div>`;
  },

  _clic(e) {
    const o = e.currentTarget;
    const action = e.target.closest("[data-fusion]")?.dataset.fusion;
    if (e.target === o || action === "fermer") return void this._fermer(null);
    if (action === "valider") {
      const autres = [...o.querySelectorAll('[data-ligne][data-cote="autre"][aria-pressed="true"]')];
      return void this._fermer(autres.map((b) => this._lignes[+b.dataset.ligne]));
    }
    const b = e.target.closest("[data-cote]");
    if (!b) return;
    const presser = (sel, cote) =>
      o.querySelectorAll(`${sel}[data-cote]`).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.cote === cote)));
    if (b.dataset.tout) presser("", b.dataset.cote);
    else {
      presser(`[data-ligne="${b.dataset.ligne}"]`, b.dataset.cote);
      // « Tout » ne s'allume que s'il dit vrai.
      const cotes = new Set([...o.querySelectorAll('[data-ligne][aria-pressed="true"]')].map((x) => x.dataset.cote));
      presser("[data-tout]", cotes.size === 1 ? [...cotes][0] : "");
    }
  },

  _fermer(reponse) {
    const rendre = this._rendre;
    if (!rendre) return;
    this._rendre = null;
    document.getElementById("fusion-overlay").classList.remove("open");
    this._piege?.();
    this._piege = null;
    rendre(reponse);
  },
};
