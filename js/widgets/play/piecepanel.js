"use strict";

/* ============================================================
   PIECE PANEL — à l'écran, on dit « Document » (« pièce » se lisait « salle ») ;
   le code garde `piece`, `document` étant déjà pris par le navigateur.

   Le MJ prépare ce qu'il va tendre : réglages d'un côté, page
   exacte de l'autre (`PageJoueurs`, comme le briefing). Trois sorties : l'écran
   joueurs, le papier, le fichier. Elles partent toutes de `Piece.vue`.

   Ne sait pas d'où vient la pièce : tout arrive par `open()`, et `Pieces`
   persiste.
   ============================================================ */
import { EcranJoueurs } from "../../core/ecranjoueurs.js";
import { Images } from "../../core/image.js";
import { Piece } from "../../rules/piece.js";
import { CardRenderer } from "../card/cardrenderer.js";
import { FocusTrap } from "../kit/focustrap.js";
import { PageJoueurs } from "./pagejoueurs.js";

export const PiecePanel = {
  _el: null,
  _d: null, // { cle, nom, piece, source: {forme, connu}, portrait, edition, fontes, onChange, onEcran }
  _css: "",
  _portrait: "", // le portrait, copié dans la page
  _minuteur: null,
  _aEcrire: false,
  _releaseTrap: null,

  _ensure() {
    if (this._el) return this._el;
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay dialog-overlay";
    overlay.id = "piece-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "piece-title");
    overlay.innerHTML = `
      <div class="modal brief-modal">
        <div class="cluster modal-header">
          <span class="modal-title" id="piece-title"></span>
          <button class="modal-close" data-action="piece-close" aria-label="Fermer">✕</button>
        </div>
        <div class="brief-corps">
          <div class="brief-reglages" data-piece="reglages"></div>
          ${PageJoueurs.apercuHtml("Aperçu du document")}
        </div>
        <div class="cluster cluster--end modal-footer" data-piece="pied"></div>
        <input type="file" accept="image/*" hidden data-piece="fichier" tabindex="-1" aria-hidden="true">
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) return this._close();
      const el = e.target.closest("[data-action]");
      if (!el) return;
      switch (el.dataset.action) {
        case "piece-close":
          return this._close();
        case "piece-forme":
          return this._regler({ forme: el.dataset.cle }, el);
        case "piece-champ": {
          const reste = this._reglages().ouverts.filter((x) => x !== el.dataset.cle);
          if (el.dataset.on === "1") reste.push(el.dataset.cle);
          return this._regler({ ouverts: reste }, el);
        }
        case "piece-barres":
          return this._regler({ barres: el.dataset.on === "1" }, el);
        case "piece-image":
          return overlay.querySelector('[data-piece="fichier"]').click();
        case "piece-image-non":
          return this._regler({ image: "" }, el);
        case "piece-montrer":
          return this._montrer();
        case "piece-retirer":
          EcranJoueurs.retirer();
          this._pied("piece-montrer");
          return;
        case "piece-ouvrir-ecran":
          return this._d.onEcran();
        case "piece-print":
          clearTimeout(this._minuteur);
          return PageJoueurs.imprimer(this._cadre, () => this._apercu());
        case "piece-save": {
          const vue = this._vue();
          PageJoueurs.enregistrer(this._page(vue), Piece.nomFichier(vue));
          return toast("✓ Document enregistré.");
        }
      }
    });
    overlay.addEventListener("input", (e) => {
      const { champ } = e.target.dataset;
      if (champ) this._regler({ textes: { ...this._reglages().textes, [champ]: e.target.value } });
    });
    overlay.addEventListener("change", (e) => {
      if (e.target.dataset.piece !== "fichier") return;
      const [f] = e.target.files;
      e.target.value = "";
      if (f) this._choisirImage(f);
    });
    // Capture, avant les raccourcis globaux — même patron que BriefingPanel.
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !overlay.classList.contains("open")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this._close();
      },
      true,
    );
    this._cadre = overlay.querySelector("iframe");
    this._cadre.addEventListener("load", () => this._mesurer());
    new ResizeObserver(() => this._mesurer()).observe(overlay.querySelector(".brief-apercu"));
    this._el = overlay;
    return overlay;
  },

  async open(d) {
    this._d = d;
    const el = this._ensure();
    this._css = this._portrait = "";
    el.querySelector("#piece-title").textContent = `Document : ${d.nom}`;
    this._renderReglages();
    this._pied();
    this._cadre.srcdoc = "";
    el.classList.add("open");
    el.querySelector(".modal").scrollTop = 0; // sinon elle rouvre là où on l'a laissée
    this._releaseTrap = FocusTrap.activate(el.querySelector(".modal"));
    el.querySelector(".modal-close").focus();
    if (d.portrait) this._copierPortrait(d);
    try {
      const css = await PageJoueurs.feuille(d.fontes, ["briefing", "piece"]);
      if (this._d !== d) return; // refermé ou rouvert pendant la lecture
      this._css = css;
      this._apercu();
    } catch (e) {
      Debug.warn("piece", "feuille illisible", e);
      toast("Le document n'a pas pu être préparé.", "error");
    }
  },

  /** Le portrait n'est souvent qu'un LIEN, et ce lien contient la description
      du PNJ : il n'entre jamais dans la page. On en fait une copie, ou rien. */
  async _copierPortrait(d) {
    this._etatPortrait = "copie";
    let copie = "";
    try {
      copie = await Images.copier(d.portrait);
    } catch (e) {
      Debug.warn("piece", "portrait non copié", e);
    }
    if (this._d !== d) return;
    this._portrait = copie;
    this._etatPortrait = copie ? "ok" : "refus";
    this._renderImage();
    this._apercu();
  },
  async _choisirImage(fichier) {
    const d = this._d;
    try {
      const image = await Images.copier(fichier);
      if (this._d !== d) return;
      const { ouverts } = this._reglages();
      // Choisir une image, c'est vouloir la montrer.
      this._regler({ image, ouverts: [...new Set([...ouverts, "image"])] }, this._el.querySelector('[data-action="piece-image"]'));
    } catch {
      toast("Cette image n'a pas pu être lue.", "warning");
    }
  },

  _reglages() {
    return Piece.reglages(this._d.piece, this._d.source.forme);
  },

  /* ---- Réglages ---- */
  _renderReglages() {
    const esc = CardRenderer._esc;
    const r = this._reglages();
    const formes = Piece.FORMES.map(
      (f) => `<button type="button" class="chip${f.key === r.forme ? " is-active" : ""}" data-action="piece-forme" data-cle="${f.key}" aria-pressed="${f.key === r.forme}">${f.label}</button>`,
    ).join("");
    const champs = Piece.lignes(this._d.piece, this._d.source)
      .map((l) => {
        const choix = PageJoueurs.choix("piece-champ", `data-cle="${l.cle}"`, l.ouvert, undefined, l.nom);
        const id = `piece-${l.cle}`;
        const tete = l.cle === "image" ? `<span class="brief-nom">Image</span>` : `<label class="brief-nom" for="${id}">${esc(l.nom)}</label>`;
        const saisie =
          l.cle === "image" ? `<div data-piece="image">${this._imageHtml()}</div>`
          : l.long ? `<textarea id="${id}" class="dialog-input" rows="3" data-champ="${l.cle}">${esc(l.valeur)}</textarea>`
          : `<input type="text" id="${id}" class="dialog-input" autocomplete="off" data-champ="${l.cle}" value="${esc(l.valeur)}">`;
        return `<div class="piece-champ"><div class="brief-ligne"><div>${tete}</div>${choix}</div>${saisie}</div>`;
      })
      .join("");
    this._el.querySelector('[data-piece="reglages"]').innerHTML = `
      <p class="brief-note">Tout reste au MJ tant que vous ne l'ouvrez pas.</p>
      <div class="brief-choix piece-formes" role="group" aria-label="Forme du document">${formes}</div>
      ${champs}
      <div class="brief-ligne"><div><span class="brief-nom">Montrer les barres</span></div>${PageJoueurs.choix("piece-barres", "", r.barres, ["Oui", "Non"], "Montrer les barres")}</div>`;
  },
  _imageHtml() {
    const { image } = this._reglages();
    const dit = image ? "Votre image."
      : !this._d.portrait ? "Pas d'image : un cadre vide la remplace."
      : this._etatPortrait === "copie" ? "Copie du portrait…"
      : this._etatPortrait === "refus" ? "Le portrait n'a pas pu être copié. Choisissez une image."
      : "Son portrait.";
    return `<p class="brief-valeur">${dit}</p>
      <div class="cluster"><button type="button" class="btn-secondary btn-small" data-action="piece-image">${image ? "Changer l'image" : "Choisir une image"}</button>${
        image ? `<button type="button" class="btn-secondary btn-small" data-action="piece-image-non">Retirer</button>` : ""
      }</div>`;
  },
  _renderImage() {
    const box = this._el.querySelector('[data-piece="image"]');
    if (box) box.querySelector(".brief-valeur").outerHTML = this._imageHtml().split("\n")[0];
  },

  /** Applique un réglage et rafraîchit. Une frappe ne redessine pas les champs
      (le curseur y est) ; un bouton redessiné garde le focus. */
  _regler(patch, bouton) {
    this._d.piece = { ...this._reglages(), ...patch };
    this._aEcrire = true;
    clearTimeout(this._minuteur);
    this._activer();
    if (!bouton) {
      this._minuteur = setTimeout(() => {
        this._ecrire();
        this._apercu();
      }, 250);
      return;
    }
    this._ecrire();
    const { action, cle, on } = bouton.dataset;
    this._renderReglages();
    const jumeau = [...this._el.querySelectorAll(`[data-action="${action}"]`)].find((b) => b.dataset.cle === cle && b.dataset.on === on);
    (jumeau || this._el.querySelector('[data-action="piece-image"]'))?.focus();
    this._apercu();
  },
  _ecrire() {
    if (!this._aEcrire) return;
    this._aEcrire = false;
    this._d.onChange(this._d.piece);
  },

  /* ---- Page ---- */
  _vue() {
    return Piece.vue(this._d.piece, this._d.source, this._reglages().image || this._portrait);
  },
  _page(vue) {
    return Piece.page(vue, { edition: this._d.edition, css: this._css });
  },
  _apercu() {
    if (!this._d || !this._css) return;
    this._cadre.srcdoc = this._page(this._vue());
    this._activer();
  },
  _mesurer() {
    if (!this._d) return;
    const deborde = PageJoueurs.mesurer(this._el);
    if (deborde === null) return;
    const vide = Piece.vide(this._vue());
    const alerte = this._el.querySelector('[data-brief="alerte"]');
    alerte.hidden = !(vide || deborde);
    alerte.textContent = vide ? "Rien n'est ouvert aux joueurs pour l'instant." : deborde ? "Le document dépasse une page." : "";
  },

  /* ---- Sorties ---- */
  /** `focus` : l'action à viser si le bouton pressé a disparu. */
  _pied(focus) {
    const montre = EcranJoueurs.lire();
    const ici = !!montre && montre.cle === this._d.cle;
    const b = (a, t, cls = "btn-secondary") => `<button type="button" class="${cls}" data-action="${a}">${t}</button>`;
    this._el.querySelector('[data-piece="pied"]').innerHTML =
      `${montre ? `<p class="piece-ecran" role="status">${ici ? "À l'écran des joueurs." : "Un autre document est à l'écran."} <button type="button" class="camp-lien" data-action="piece-ouvrir-ecran">Ouvrir l'écran ↗</button></p>` : ""}` +
      b("piece-save", "Enregistrer") + b("piece-print", "Imprimer") +
      (montre ? b("piece-retirer", "Retirer") : "") +
      b("piece-montrer", ici ? "Actualiser" : "Montrer", "btn-primary");
    this._activer();
    if (focus) this._el.querySelector(`[data-action="${focus}"]`).focus();
  },
  _activer() {
    const rien = !this._css || Piece.vide(this._vue());
    for (const a of ["piece-montrer", "piece-print", "piece-save"]) {
      const b = this._el.querySelector(`[data-action="${a}"]`);
      if (b) b.disabled = rien;
    }
  },
  _montrer() {
    const dit = EcranJoueurs.montrer(this._d.cle, this._vue());
    if (dit === false) return; // Storage a déjà prévenu : la place manque
    this._pied("piece-retirer");
  },

  _close() {
    clearTimeout(this._minuteur);
    this._ecrire(); // une frappe toute fraîche
    this._el.classList.remove("open");
    this._cadre.srcdoc = "";
    const { onFerme } = this._d;
    this._d = null;
    if (this._releaseTrap) this._releaseTrap();
    this._releaseTrap = null;
    onFerme?.();
  },
};
