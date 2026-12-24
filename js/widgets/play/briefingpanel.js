"use strict";

/* ============================================================
   BRIEFING PANEL — le MJ choisit ce que les joueurs lisent, et voit la
   page exacte. Ouvert depuis la Commande de Jouer.

   Une seule page : `Briefing.page()` nourrit l'aperçu, l'impression et le
   fichier. L'aperçu EST ce qui part — jamais une seconde version à tenir à
   jour. Il vit dans une iframe sans script : l'app, pleine de textes MJ,
   n'entre pas dans ce qui s'imprime.

   Ne connaît ni RunGen ni Play : tout arrive par `open()`.
   ============================================================ */
import { Briefing } from "../../rules/briefing.js";
import { CardRenderer } from "../card/cardrenderer.js";
import { FocusTrap } from "../kit/focustrap.js";

const A4_LARGEUR = 794; // 210 mm à 96 ppp
const A4_HAUTEUR = 1123; // 297 mm

export const BriefingPanel = {
  _el: null,
  _d: null, // { topos, contexte, gens, planSvg, edition, fontes, onChange }
  _css: "",
  _minuteur: null,
  _releaseTrap: null,

  _ensure() {
    if (this._el) return this._el;
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay dialog-overlay";
    overlay.id = "briefing-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "briefing-title");
    overlay.innerHTML = `
      <div class="modal brief-modal">
        <div class="cluster modal-header">
          <span class="modal-title" id="briefing-title">Briefing joueurs</span>
          <button class="modal-close" data-action="brief-close" aria-label="Fermer">✕</button>
        </div>
        <div class="brief-corps">
          <div class="brief-reglages" data-brief="reglages"></div>
          <div class="brief-apercu">
            <p class="brief-alerte" data-brief="alerte" role="status" hidden></p>
            <div class="brief-feuille" data-brief="feuille">
              <iframe title="Aperçu du briefing" sandbox="allow-same-origin allow-modals" tabindex="-1"></iframe>
            </div>
          </div>
        </div>
        <div class="cluster cluster--end modal-footer">
          <button class="btn-secondary" data-action="brief-save">Enregistrer</button>
          <button class="btn-primary" data-action="brief-print">Imprimer</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) return this._close();
      const el = e.target.closest("[data-action]");
      if (!el) return;
      switch (el.dataset.action) {
        case "brief-close":
          return this._close();
        case "brief-champ":
          return this._basculer("ouverts", el);
        case "brief-gens":
          return this._basculer("gens", el);
        case "brief-barres":
          return this._regler({ barres: el.dataset.on === "1" }, el);
        case "brief-print":
          return this._imprimer();
        case "brief-save":
          return this._enregistrer();
      }
    });
    overlay.addEventListener("input", (e) => {
      if (e.target.id === "brief-mot") this._regler({ mot: e.target.value });
    });
    // Capture, avant les raccourcis globaux — même patron que ToposEdit.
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

  /** `d.topos` est lu et tenu à jour ici ; `d.onChange(reglages)` persiste.
      `d.fontes` : fichiers de `assets/fonts` que l'édition embarque. */
  async open(d) {
    this._d = d;
    const el = this._ensure();
    this._css = "";
    this._renderReglages();
    this._activer();
    this._cadre.srcdoc = "";
    el.classList.add("open");
    this._releaseTrap = FocusTrap.activate(el.querySelector(".modal"));
    el.querySelector(".modal-close").focus();
    try {
      const css = await this._feuille(d.fontes);
      if (this._d !== d) return; // refermé ou rouvert pendant la lecture
      this._css = css;
      this._apercu();
    } catch (e) {
      Debug.warn("briefing", "feuille illisible", e);
      toast("La page du briefing n'a pas pu être préparée.", "error");
    }
  },

  /** Feuille de style complète du fichier : `css/briefing.css` + les
      `@font-face` utiles de `css/fonts.css`, fontes embarquées. Une fonte
      absente n'empêche rien : la page retombe sur celle du système. */
  async _feuille(fontes) {
    const texte = async (url) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${url} : ${r.status}`);
      return r.text();
    };
    const [style, faces] = await Promise.all([texte("css/briefing.css"), texte("css/fonts.css")]);
    const blocs = faces.match(/@font-face\s*{[^}]*}/g) || [];
    const embarquees = await Promise.all(
      fontes.map(async (nom) => {
        const bloc = blocs.find((b) => b.includes(`/${nom}.woff2`));
        if (!bloc) return "";
        try {
          const r = await fetch(`assets/fonts/${nom}.woff2`);
          if (!r.ok) return "";
          return bloc.replace(/url\([^)]*\)/, `url(${await this._data(await r.blob())})`);
        } catch {
          return "";
        }
      }),
    );
    return embarquees.join("\n") + style.replace(/\/\*[\s\S]*?\*\//g, "");
  },
  _data(blob) {
    return new Promise((ok, ko) => {
      const l = new FileReader();
      l.onload = () => ok(l.result.replace(/^data:[^;]*/, "data:font/woff2"));
      l.onerror = ko;
      l.readAsDataURL(blob);
    });
  },

  _choix(action, attrs, on, [oui, non] = ["Joueurs", "MJ"], nom = "") {
    const b = (v, t) =>
      `<button type="button" class="chip${v === on ? " is-active" : ""}" data-action="${action}" ${attrs} data-on="${v ? 1 : 0}" aria-pressed="${v === on}">${t}</button>`;
    return `<div class="brief-choix" role="group" aria-label="${CardRenderer._esc(nom)}">${b(true, oui)}${b(false, non)}</div>`;
  },

  _renderReglages() {
    const esc = CardRenderer._esc;
    const { topos, contexte, gens } = this._d;
    const r = Briefing.reglages(topos);
    const ligne = (nom, valeur, choix, ouvert) =>
      `<div class="brief-ligne"><div><span class="brief-nom">${esc(nom)}</span>${
        valeur ? `<span class="${ouvert ? "brief-valeur" : "brief-valeur cav"}">${esc(valeur)}</span>` : ""
      }</div>${choix}</div>`;
    const champs = Briefing.lignes(topos, contexte)
      .map((l) => ligne(l.nom, l.valeur, this._choix("brief-champ", `data-cle="${l.cle}"`, l.ouvert, undefined, l.nom), l.ouvert))
      .join("");
    const noms = gens
      .map((g) => {
        const on = r.gens.includes(g.id);
        return ligne(g.nom, "", this._choix("brief-gens", `data-cle="${esc(g.id)}"`, on, undefined, g.nom), on);
      })
      .join("");
    this._el.querySelector('[data-brief="reglages"]').innerHTML = `
      <p class="brief-note">Tout reste au MJ tant que vous ne l'ouvrez pas.</p>
      <label class="dialog-label" for="brief-mot">Mot aux joueurs</label>
      <textarea id="brief-mot" class="dialog-input" rows="3" placeholder="Un intermédiaire vous propose…">${esc(r.mot)}</textarea>
      ${champs}
      ${ligne("Montrer les barres", "", this._choix("brief-barres", "", r.barres, ["Oui", "Non"], "Montrer les barres"), true)}
      ${noms ? `<h3 class="brief-t">Qui on y croise</h3>${noms}` : ""}`;
  },

  _basculer(liste, bouton) {
    const cle = bouton.dataset.cle;
    const reste = Briefing.reglages(this._d.topos)[liste].filter((x) => x !== cle);
    if (bouton.dataset.on === "1") reste.push(cle);
    this._regler({ [liste]: reste }, bouton);
  },

  /** Applique un réglage, le persiste, rafraîchit. Le texte libre ne redessine
      pas les réglages (le curseur y est) ; un bouton redessiné garde le focus. */
  _regler(patch, bouton) {
    const d = this._d;
    d.topos.briefing = { ...Briefing.reglages(d.topos), ...patch };
    d.onChange(d.topos.briefing);
    clearTimeout(this._minuteur);
    this._activer();
    if (!bouton) {
      this._minuteur = setTimeout(() => this._apercu(), 250);
      return;
    }
    const { action, cle, on } = bouton.dataset;
    this._renderReglages();
    [...this._el.querySelectorAll(`[data-action="${action}"][data-on="${on}"]`)]
      .find((b) => b.dataset.cle === cle)
      ?.focus();
    this._apercu();
  },

  _vue() {
    const { topos, contexte, gens, planSvg } = this._d;
    return Briefing.vue(topos, contexte, gens, planSvg);
  },
  _page(vue) {
    return Briefing.page(vue, { edition: this._d.edition, css: this._css });
  },

  _apercu() {
    if (!this._d || !this._css) return;
    this._cadre.srcdoc = this._page(this._vue());
    this._activer();
  },
  /** Sans page prête ou sans rien d'ouvert, il n'y a rien à donner. */
  _activer() {
    const rien = !this._css || Briefing.vide(this._vue());
    for (const a of ["brief-print", "brief-save"])
      this._el.querySelector(`[data-action="${a}"]`).disabled = rien;
  },

  /** Met la feuille à l'échelle de sa colonne et dit si elle déborde d'une page. */
  _mesurer() {
    const page = this._cadre.contentDocument?.querySelector(".b-page");
    const place = this._el.querySelector(".brief-apercu").clientWidth;
    if (!page || !place) return;
    const h = page.scrollHeight;
    const k = Math.min(1, place / A4_LARGEUR);
    this._cadre.style.height = `${h}px`;
    this._cadre.style.transform = `scale(${k})`;
    const feuille = this._el.querySelector('[data-brief="feuille"]');
    feuille.style.width = `${A4_LARGEUR * k}px`;
    feuille.style.height = `${h * k}px`;
    const alerte = this._el.querySelector('[data-brief="alerte"]');
    const vide = Briefing.vide(this._vue());
    const deborde = h > A4_HAUTEUR + 1;
    alerte.hidden = !(vide || deborde);
    alerte.textContent = vide
      ? "Rien n'est ouvert aux joueurs pour l'instant."
      : deborde ? "Le briefing dépasse une page." : "";
  },

  /** Imprime l'aperçu, remis à jour d'abord : une frappe toute fraîche dans le
      mot aux joueurs ne doit pas manquer au papier. */
  _imprimer() {
    clearTimeout(this._minuteur);
    this._cadre.addEventListener(
      "load",
      async () => {
        await this._cadre.contentDocument.fonts?.ready;
        this._cadre.contentWindow.focus();
        this._cadre.contentWindow.print();
      },
      { once: true },
    );
    this._apercu();
  },

  _enregistrer() {
    const vue = this._vue();
    const url = URL.createObjectURL(new Blob([this._page(vue)], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = Briefing.nomFichier(vue);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("✓ Briefing enregistré.");
  },

  _close() {
    clearTimeout(this._minuteur);
    this._el.classList.remove("open");
    this._cadre.srcdoc = "";
    this._d = null;
    if (this._releaseTrap) {
      this._releaseTrap();
      this._releaseTrap = null;
    }
  },
};
