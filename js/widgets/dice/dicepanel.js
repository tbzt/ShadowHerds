"use strict";

/* ============================================================
   DICE PANEL — lanceur de dés mobile (FAB + bottom sheet)
   S'appuie sur DiceRoller (diceroller.js) : le résultat passe par
   l'animation plein écran existante (DiceRoller.rollPool → show),
   ou par le panneau de prise de risque en Anarchy 2.0.
   ============================================================ */
import { DiceLog } from "./dicelog.js";
import { DiceRoller } from "./diceroller.js";
import { FocusTrap } from "../kit/focustrap.js";
import { Utils } from "../../core/utils.js";

export const DicePanel = {
  count: 6,
  _holdTimer: null,
  _holdInterval: null,
  _releaseTrap: null,

  /** Applique la réserve par défaut des préférences. */
  applyPrefs() {
    if (Settings.getDicePrefs) {
      this.count = Settings.getDicePrefs().defaultCount;
      this._renderCount();
    }
  },

  init() {
    this.applyPrefs();
    const overlay = document.getElementById("dice-sheet-overlay");
    if (!overlay) return;

    // Tap sur le fond → fermeture
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) this.close();
    });

    const fab = document.getElementById("dice-fab");
    if (fab) fab.addEventListener("click", () => this.open());
    const rollBtn = document.getElementById("dice-sheet-roll-btn");
    if (rollBtn) rollBtn.addEventListener("click", () => this.roll());
    const logBtn = document.getElementById("dice-sheet-log-btn");
    if (logBtn) logBtn.addEventListener("click", () => DiceLog.open());

    // Steppers : tap simple + maintien pour répétition
    overlay.querySelectorAll("[data-dice-step]").forEach((btn) => {
      const delta = parseInt(btn.getAttribute("data-dice-step"), 10) || 0;
      btn.addEventListener("click", () => {
        // Un maintien a déjà incrémenté : on ignore le click de relâchement
        if (this._held) {
          this._held = false;
          return;
        }
        this.step(delta);
      });
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this._startHold(delta);
      });
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) =>
        btn.addEventListener(ev, () => this._stopHold()),
      );
      // Le click initial suffit : on évite le double pas au relâchement
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    });

    this._renderCount();
  },

  /* ---- Maintien appuyé : répétition accélérée après un délai ---- */
  _startHold(delta) {
    this._stopHold();
    this._held = false;
    this._holdTimer = setTimeout(() => {
      this._holdInterval = setInterval(() => {
        this._held = true;
        this.step(delta);
      }, 90);
    }, 450);
  },
  _stopHold() {
    clearTimeout(this._holdTimer);
    clearInterval(this._holdInterval);
    this._holdTimer = null;
    this._holdInterval = null;
  },

  isOpen() {
    return !!document.getElementById("dice-sheet-overlay")?.classList.contains("show");
  },
  open() {
    const overlay = document.getElementById("dice-sheet-overlay");
    if (!overlay) return;
    this._renderCount();
    overlay.classList.add("open");
    // D7 : déjà aria-modal="true" (vrai bottom sheet bloquant, contrairement
    // aux menus/select-like du reste de cette catégorie) — piégé juste après
    // .open (qui rend le panneau visible/atteignable par querySelectorAll,
    // même ordre que ContentModal), avant le focus initial sur le premier
    // contrôle (aucune croix de fermeture dans ce gabarit).
    this._releaseTrap = FocusTrap.activate(overlay);
    overlay.querySelector("[data-dice-step]")?.focus();
    // double rAF pour laisser display:flex s'appliquer avant la transition
    requestAnimationFrame(() =>
      requestAnimationFrame(() => overlay.classList.add("show")),
    );
  },

  close() {
    const overlay = document.getElementById("dice-sheet-overlay");
    if (!overlay || !overlay.classList.contains("open")) return;
    this._stopHold();
    overlay.classList.remove("show");
    setTimeout(() => overlay.classList.remove("open"), 220);
    if (this._releaseTrap) {
      this._releaseTrap();
      this._releaseTrap = null;
    }
  },

  step(delta) {
    this.count = Utils.clamp(this.count + delta, 1, 40);
    this._renderCount();
  },

  _renderCount() {
    const el = document.getElementById("dice-sheet-count");
    if (el) el.textContent = this.count;
  },

  roll() {
    this.close();
    // Anarchy 2.0 : ce lanceur passe par le panneau de prise de risque
    if (App.editionModule && App.editionModule.usesRiskPanel) {
      DiceRoller.openRiskPanel(this.count, { label: "" });
      return;
    }
    // L'animation plein écran existante affiche le résultat
    DiceRoller.rollPool(this.count);
  },
};

// Initialisation au chargement du DOM
/* Auto-init APRÈS le reste des scripts : `init()` dépend de modules de
   couche haute (Settings…) chargés plus loin dans index.html. Ne pas
   tester `readyState === "loading"` — il vaut déjà "interactive" quand
   les scripts différés s'exécutent, l'init partait donc trop tôt.
   DOMContentLoaded, lui, ne se déclenche qu'une fois TOUS les scripts
   différés exécutés. */
if (document.readyState === "complete") {
  DicePanel.init();
} else {
  document.addEventListener("DOMContentLoaded", () => DicePanel.init(), { once: true });
}

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.DicePanel = DicePanel;
