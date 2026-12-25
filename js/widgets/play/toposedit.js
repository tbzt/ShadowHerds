"use strict";

/* ============================================================
   TOPOS EDIT — modale d'édition d'un topos (carte de topos →
   bouton « Éditer »), et cible du bouton « Topos vierge » de RunGen.

   Même patron singleton que ContactEdit/Dialog : overlay
   .modal-overlay/.modal (thème hérité), fermeture croix/clic-dehors/
   Échap, validation Entrée, câblage par délégation data-action —
   jamais d'onclick inline.

   N'édite que les champs PLATS de l'amorce (objectif, mandant, lieu,
   complication, bonus, paiement, difficulté) et les textes d'une affaire ; les clés structurées
   (opposition, district, securityProfile…) restent celles de la
   génération. Conséquence assumée : un topos édité à la main garde le
   casting de sa génération d'origine, et un topos vierge n'en a pas.
   ============================================================ */
import { Briefing } from "../../rules/briefing.js";
import { FocusTrap } from "../kit/focustrap.js";

export const ToposEdit = {
  _el: null,
  _runId: null,
  _releaseTrap: null,

  _ensure() {
    if (this._el) return this._el;
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay dialog-overlay";
    overlay.id = "topos-edit-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "topos-edit-title");
    overlay.innerHTML = `
      <div class="modal dialog-modal">
        <div class="cluster modal-header">
          <span class="modal-title" id="topos-edit-title">Éditer le topos</span>
          <button class="modal-close" data-action="te-cancel" aria-label="Fermer">✕</button>
        </div>
        <div class="modal-body" data-te="body"></div>
        <div class="cluster cluster--end modal-footer">
          <button class="btn-secondary" data-action="te-cancel">Annuler</button>
          <button class="btn-primary" data-action="te-submit">Enregistrer</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) {
        this._close();
        return;
      }
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      if (btn.dataset.action === "te-cancel") this._close();
      else if (btn.dataset.action === "te-submit") this._submit();
    });

    // Clavier en capture (avant les raccourcis globaux), comme ContactEdit :
    // Échap ferme ; Entrée valide, sauf dans un textarea (saut de ligne).
    document.addEventListener(
      "keydown",
      (e) => {
        if (!overlay.classList.contains("open")) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._close();
        } else if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._submit();
        }
      },
      true,
    );

    this._el = overlay;
    return overlay;
  },

  /** Ouvre la modale sur le topos `runId`. */
  open(runId) {
    const t = RunGen.trouver(runId);
    if (!t) return;
    this._runId = runId;
    const overlay = this._ensure();
    overlay.querySelector('[data-te="body"]').innerHTML = this._form(t);
    overlay.classList.add("open");
    // D7 : piégé AVANT le déplacement du focus (même ordre que Dialog._open).
    this._releaseTrap = FocusTrap.activate(overlay.querySelector(".modal"));
    requestAnimationFrame(() => {
      const el = overlay.querySelector("#te-type");
      if (el) {
        el.focus();
        el.select();
      }
    });
  },

  _field(id, label, value, ouvert, textarea = false) {
    const esc = CardRenderer._esc;
    const control = textarea
      ? `<textarea id="${id}" class="dialog-input" rows="${String(value || "").length > 120 ? 5 : 2}">${esc(value || "")}</textarea>`
      : `<input type="text" id="${id}" class="dialog-input" value="${esc(value || "")}" autocomplete="off">`;
    // Ouvert dans le briefing : on le dit AVANT que le MJ y écrive un secret.
    const lu = ouvert ? ` <span class="te-ouvert">lu par les joueurs</span>` : "";
    return `<label class="dialog-label" for="${id}">${label}${lu}</label>${control}`;
  },

  _form(t) {
    const { ouverts } = Briefing.reglages(t);
    const lu = (cle) => ouverts.includes(cle);
    const x = t.affaire;
    const trame = !!RunGen.trameDe(t);
    // Une affaire a un contrat et une vérité là où un topos simple a une
    // complication. Avec une trame, la vérité ne se modifie que là-bas.
    const fond = !x
      ? this._field("te-complication", "Complication", t.complication, lu("complication"), true)
      : this._field("te-contrat", "Contrat", t.contrat, lu("contrat"), true) +
        (trame
          ? `<p class="brief-note">La vérité, la question et les gens se modifient dans la trame.</p>`
          : this._field("te-vrai", "La vérité", x.vrai, false, true) +
            this._field("te-dit", "On raconte", x.dit, false) +
            this._field("te-question", "La question", x.question, false, true) +
            this._field("te-fonce", "S'ils foncent sans chercher", x.fonce, false, true));
    return `<div class="topos-form">
      ${this._field("te-type", "Objectif", t.type, lu("type"))}
      ${this._field("te-client", "Mandant", t.client, lu("client"))}
      ${this._field("te-lieu", "Lieu", t.lieu, lu("lieu"))}
      ${fond}
      ${this._field("te-objectif2", x ? "Bonus" : "Objectif secondaire", t.objectif2, lu("objectif2"))}
      ${this._field("te-payment", "Paiement", t.payment, lu("payment"))}
      ${this._field("te-difficulte", "Difficulté", t.difficulte, lu("difficulte"))}
    </div>`;
  },

  _val(id) {
    const el = this._el.querySelector(id);
    return el ? el.value.trim() : "";
  },

  _submit() {
    if (typeof RunGen === "undefined") return this._close();
    const t = RunGen.trouver(this._runId);
    if (!t) return this._close();
    const lire = (cles) => Object.fromEntries(cles.filter((c) => this._el.querySelector(`#te-${c}`)).map((c) => [c, this._val(`#te-${c}`)]));
    RunGen.updateTopos(this._runId, {
      ...lire(["contrat", "complication"]),
      ...(t.affaire ? { affaire: { ...t.affaire, ...lire(["vrai", "dit", "question", "fonce"]) } } : {}),
      type: this._val("#te-type"),
      client: this._val("#te-client"),
      lieu: this._val("#te-lieu"),
      objectif2: this._val("#te-objectif2"),
      payment: this._val("#te-payment"),
      difficulte: this._val("#te-difficulte"),
    });
    toast("✓ Topos mis à jour.");
    this._close();
  },

  _close() {
    if (this._el) this._el.classList.remove("open");
    if (this._releaseTrap) {
      this._releaseTrap();
      this._releaseTrap = null;
    }
    this._runId = null;
  },
};

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.ToposEdit = ToposEdit;
