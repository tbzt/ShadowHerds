"use strict";

/* ============================================================
   NUDGE — co-MJ contextuel (VIS-1). Offre, UNE fois, une capacité déjà codée
   qui sert cet instant, puis se tait. Semence : le mécanisme + un nudge par
   lot. Leaf (n'importe que Storage) : il ne lit AUCUN état de jeu lui-même —
   ce sont les surfaces qui possèdent déjà l'état (encounter, magicaction…) qui
   POUSSENT l'offre au bon moment via `offer()`. D'où : zéro polling, zéro
   dépendance remontante, zéro branche d'édition ici.

   Garde-fous (cadrage CODIR 2026-07-19) :
   - « informer, jamais décider » : le nudge OFFRE, le MJ tape le CTA (raccourci
     vers une action déjà codée) ou l'ignore. Non-modal (`role="status"`), ne
     vole pas le focus, n'interrompt jamais un geste.
   - vu une fois : ledger `nudges_seen` (Storage global) ; marqué À L'AFFICHAGE
     (un nudge re-joué après reload est le pire cas), pas à la fermeture.
   - anti-cascade : au plus 1 nudge NEUF par scène (throttle mémoire, non
     persisté, remis à zéro par `enterScene()`), et un seul visible à la fois.
   - maître on/off : `init({enabled})` / `setEnabled()` (réglage Paramètres).
   Chrome créé dynamiquement, câblé par délégation `data-action` (jamais d'onclick).
   ============================================================ */
import { Storage } from "../../core/storage.js";

export const Nudge = {
  _LEDGER: "nudges_seen", // Storage global : { <id>: true }
  _MOBILE: 640,
  _enabled: true,
  _shownThisScene: false, // throttle de SESSION, jamais persisté
  _open: null, // id du nudge affiché (file à un seul élément)
  _cta: null, // closure du CTA courant
  _anchor: null,
  _pos: null, // position courante de la carte { x, y }
  _root: null,

  /** app.js : maître on/off (réglage « Astuces du co-MJ »). */
  init({ enabled = true } = {}) {
    this._enabled = enabled !== false;
    if (!this._enabled) this._dismiss();
  },

  /** Réglage Paramètres, à chaud : couper masque aussi un nudge déjà ouvert. */
  setEnabled(on) {
    this._enabled = !!on;
    if (!on) this._dismiss();
  },

  /** Nouvelle scène vivante : rouvre le budget « 1 nudge neuf / scène ». */
  enterScene() {
    this._shownThisScene = false;
  },

  /** « Revoir les astuces » (Paramètres) : vide le ledger — toutes les astuces
      déjà vues réapparaîtront à leur prochain déclencheur. Réarme aussi le budget
      de scène pour qu'un nudge puisse surgir sans attendre la scène suivante.
      Contrepartie assumée du marquage « à l'affichage » (une astuce entr'aperçue
      était sinon brûlée). */
  reset() {
    Storage.setGlobal(this._LEDGER, {});
    this._shownThisScene = false;
  },

  seen(id) {
    return !!(Storage.getGlobal(this._LEDGER, {}) || {})[id];
  },

  /** Offre un nudge, une seule fois. No-op si désactivé, déjà vu, throttle
      épuisé, ou un nudge déjà ouvert. `cta` = { label, run } (run : closure
      exécutée au tap ; le CTA fait l'action, il ne désigne pas un contrôle).
      `dismissLabel` : libellé du bouton de sortie (défaut « Plus tard » avec CTA,
      « Compris » sans). `throttled` (défaut true) : soumis au budget « 1
      nudge/scène ». Un nudge déclenché par une action délibérée HORS scène (ex.
      maintien de sort) passe `throttled: false` — le throttle scène-borné le
      bloquerait sinon indéfiniment ; il respecte toujours `_open` et « vu une
      fois », donc jamais d'empilement ni de répétition. */
  offer(id, { anchor, title, body, cta, dismissLabel, throttled = true } = {}) {
    if (!this._enabled || this._open) return;
    if (throttled && this._shownThisScene) return;
    if (!id || this.seen(id)) return;
    this._show(id, { anchor, title, body, cta, dismissLabel, throttled });
  },

  _markSeen(id) {
    const m = Storage.getGlobal(this._LEDGER, {}) || {};
    m[id] = true;
    Storage.setGlobal(this._LEDGER, m);
  },

  _show(id, { anchor, title, body, cta, dismissLabel, throttled = true }) {
    this._ensureRoot();
    const q = (s) => this._root.querySelector(s);
    q(".nudge-title").textContent = title || "";
    q(".nudge-body").textContent = body || "";
    const ctaBtn = q('[data-action="nudge-cta"]');
    if (cta && cta.run) {
      this._cta = cta.run;
      ctaBtn.textContent = cta.label || "OK";
      ctaBtn.hidden = false;
    } else {
      this._cta = null;
      ctaBtn.hidden = true;
    }
    // Bouton de sortie : « Plus tard » quand une action est à différer,
    // « Compris » pour un nudge purement informatif.
    q('.nudge-actions [data-action="nudge-dismiss"]').textContent =
      dismissLabel || (cta && cta.run ? "Plus tard" : "Compris");
    this._anchor = anchor || null;
    this._pos = null;
    // Nulle place libre : l'astuce attend son prochain déclencheur, non vue.
    if (!this._place()) return;
    this._open = id;
    if (throttled) this._shownThisScene = true; // les nudges hors scène ne consomment pas le budget
    this._markSeen(id); // T1 : marquer vu À L'AFFICHAGE
  },

  /* ---- chrome (non-modal, aucun scrim qui bloque) ---- */
  _ensureRoot() {
    if (this._root) return;
    const r = document.createElement("div");
    r.id = "nudge-root";
    r.className = "nudge-root";
    r.hidden = true;
    r.innerHTML = `
      <div class="nudge-card" role="status" aria-live="polite">
        <button class="nudge-close" data-action="nudge-dismiss" aria-label="Fermer">✕</button>
        <p class="nudge-title"></p>
        <p class="nudge-body"></p>
        <div class="cluster nudge-actions">
          <button class="btn-secondary btn-small" data-action="nudge-dismiss">Plus tard</button>
          <button class="btn-primary btn-small" data-action="nudge-cta"></button>
        </div>
      </div>`;
    document.body.appendChild(r);
    this._root = r;

    r.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      if (el.dataset.action === "nudge-dismiss") this._dismiss();
      else if (el.dataset.action === "nudge-cta") this._runCta();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._open) this._dismiss();
    });
    const reflow = () => {
      if (this._open) this._place();
    };
    window.addEventListener("resize", reflow);
    window.addEventListener("scroll", reflow, true);
    // L'écran bouge aussi sans défiler : un champ prend le focus, une scène se
    // re-rend, une modale s'ouvre. Après le geste, on revérifie la place.
    document.addEventListener("focusin", () => requestAnimationFrame(reflow));
    document.addEventListener("click", () => requestAnimationFrame(reflow));
  },

  /** Un élément est-il réellement SOUS LES YEUX : dans la fenêtre, et pas caché
      derrière une modale ? La carte du nudge ne compte pas (l'appelant la rend
      transparente aux clics le temps de la mesure). */
  _exposed(el) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return null;
    const hit = document.elementFromPoint(x, y);
    return hit && (el.contains(hit) || hit.contains(el)) ? r : null;
  },

  /** Ancre visible (sidebar OU bottom-nav — celle réellement affichée). */
  _resolveAnchor() {
    if (!this._anchor) return null;
    const els = [...document.querySelectorAll(`[data-tour="${this._anchor}"]`)];
    return els.find((el) => this._exposed(el)) || null;
  },

  /** Ce qu'une astuce ne recouvre JAMAIS : le geste attendu à l'écran, le champ
      en cours de saisie, le message. La zone du toast est réservée même quand il
      est absent : il peut arriver pendant que l'astuce est ouverte. */
  _PROTECTED: ".btn-primary, [data-action='next-turn'], [data-action='next-round'], .bottom-nav, #bottom-nav",

  _protectedRects() {
    const out = [];
    for (const el of document.querySelectorAll(this._PROTECTED)) {
      if (this._root.contains(el)) continue;
      const r = this._exposed(el);
      if (r) out.push(r);
    }
    const field = document.activeElement;
    if (field && /^(INPUT|TEXTAREA|SELECT)$/.test(field.tagName)) out.push(field.getBoundingClientRect());
    const t = document.getElementById("toast");
    if (t) {
      const r = t.getBoundingClientRect();
      // Au repos le toast est vide : on lui garde la hauteur de deux lignes.
      const h = Math.max(r.height, 64);
      const w = Math.max(r.width, Math.min(320, window.innerWidth - 32));
      if (r.bottom > 0) out.push({ left: r.right - w, right: r.right, top: r.bottom - h, bottom: r.bottom });
    }
    return out;
  },

  /** Place la carte au plus près de son ancre (ou du coin bas droit sans ancre)
      SANS recouvrir une zone protégée ; à distance égale, là où elle couvre le
      moins de commandes. Une position encore valable n'est pas quittée : la
      carte ne se promène pas à chaque clic. Aucune place libre → `false`. */
  _place() {
    const card = this._root.querySelector(".nudge-card");
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw <= this._MOBILE;
    const PAD = 12;
    const GAP = 8;
    this._root.hidden = false;
    card.style.pointerEvents = "none"; // le temps des mesures elementFromPoint
    const cw = card.offsetWidth || 300;
    const ch = card.offsetHeight || 140;
    const anchor = mobile ? null : this._resolveAnchor();
    const forbidden = this._protectedRects();
    const controls = [...document.querySelectorAll("button, input, select, textarea, a[href]")]
      .filter((el) => !this._root.contains(el))
      .map((el) => this._exposed(el))
      .filter(Boolean);
    card.style.pointerEvents = "";

    const hits = (x, y, r, m) =>
      x < r.right + m && x + cw > r.left - m && y < r.bottom + m && y + ch > r.top - m;
    const free = (x, y) => !forbidden.some((r) => hits(x, y, r, GAP));

    const cur = this._pos;
    const inside = cur && cur.x + cw <= vw - PAD + 1 && cur.y + ch <= vh - PAD + 1;
    if (inside && free(cur.x, cur.y)) return true;

    let wish = { x: vw - cw - (mobile ? PAD : 24), y: vh - ch - (mobile ? 84 : 24) };
    if (anchor) {
      const a = anchor.getBoundingClientRect();
      wish = { x: a.right + 14 + cw > vw - PAD ? a.left - cw - 14 : a.right + 14, y: a.top };
    }
    const maxX = Math.max(PAD, vw - cw - PAD);
    const maxY = Math.max(PAD, vh - ch - PAD);
    let best = null;
    const test = (x0, y0) => {
      const x = Math.max(PAD, Math.min(maxX, x0));
      const y = Math.max(PAD, Math.min(maxY, y0));
      if (!free(x, y)) return;
      const cost =
        Math.hypot(x - wish.x, y - wish.y) + 60 * controls.filter((r) => hits(x, y, r, 0)).length;
      if (!best || cost < best.cost) best = { x, y, cost };
    };
    test(wish.x, wish.y);
    for (let y = PAD; y <= maxY; y += 16) for (let x = PAD; x <= maxX; x += 16) test(x, y);
    if (!best) {
      this._root.hidden = true;
      this._pos = null;
      return false;
    }
    this._pos = { x: best.x, y: best.y };
    card.style.left = best.x + "px";
    card.style.top = best.y + "px";
    return true;
  },

  _runCta() {
    const run = this._cta;
    this._dismiss();
    if (run) run();
  },

  /** Une scène s'ouvre : rien ne flotte dessus. */
  ranger() {
    this._dismiss();
  },

  _dismiss() {
    if (this._root) this._root.hidden = true;
    this._open = null;
    this._cta = null;
  },
};
