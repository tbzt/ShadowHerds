"use strict";

/* ============================================================
   SCENE MARGE — la marge MJ de la scène : ce que le meneur doit relire
   sans quitter le suivi (situation, indices, horloges, notes, dernier jet).
   Une lentille : la trame vit dans `ScenarioStore`, les notes dans le carnet
   de la scène (`Notebooks`, le même que ✎), le jet dans `DiceLog`. Réservée au MJ : l'écran joueurs n'en lit rien.

   Un bloc sans contenu ne se rend pas. Chaque bloc n'est réécrit que si son
   HTML a changé : un tour qui avance ne touche pas à la marge.
   ============================================================ */
import { ScenarioStore } from "../../core/scenariostore.js";
import { Notebooks } from "../../rules/notebooks.js";
import { DiceLog } from "../dice/dicelog.js";
import { Dossiers } from "../journal/dossiers.js";
import { TrameBlocs } from "./trameblocs.js";

export const SceneMarge = {
  _dossierId: null, // la scène (ou le run) ouverte ; null = scène libre
  _ecrit: {},

  init() {
    const hote = document.getElementById("encounter-mj");
    if (!hote) return;
    hote.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      TrameBlocs.geste(el, () => this._blocs());
      // L'horloge s'est peinte en place : le HTML gardé ne décrit plus le DOM.
      delete this._ecrit.horloges;
    });
    this._note().addEventListener("input", (e) => Notebooks.set(this._dossierId, e.target.value));
    ScenarioStore.subscribe(() => {
      if (!TrameBlocs.enCours) this._blocs();
    });
  },

  /** Appelé à chaque rendu du suivi. */
  render(dossierId) {
    this._dossierId = dossierId || null;
    this._relireNote();
    this._blocs();
  },

  /** Échap, une couche à la fois : dans la note, il quitte le champ. Rend `true`
      s'il a servi (sinon l'appelant ferme la scène). */
  echap() {
    const ta = this._note();
    if (!ta || document.activeElement !== ta) return false;
    ta.blur();
    return true;
  },

  _note() {
    return document.getElementById("mj-note");
  },
  /** Relit le carnet de la scène ouverte (scène libre : le carnet général).
      Écrit à chaque frappe, il a déjà la valeur du champ qu'on remplit : le
      curseur ne bouge donc que si la scène a changé. */
  _relireNote() {
    const ta = this._note();
    if (!ta) return;
    Notebooks.seedFromLegacyIfEmpty(this._dossierId);
    const texte = Notebooks.get(this._dossierId);
    if (ta.value !== texte) ta.value = texte;
    document.getElementById("mj-note-titre").textContent =
      !this._dossierId ? "Notes générales" : Dossiers.kindOf(this._dossierId) === "scene" ? "Notes de la scène" : "Notes du run";
  },

  /** Le dernier jet de CETTE scène. Appelé aussi par `DiceLog` à chaque jet. */
  renderJet() {
    const e = DiceLog.history.find((h) => (h.dossierId || null) === this._dossierId);
    const esc = CardRenderer._esc;
    const quoi = e && [e.who, e.label || "Jet libre"].filter(Boolean).join(", ");
    this._poser(
      "jet",
      "Dernier jet",
      e ? `<p>${esc(quoi)} : <b>${esc(`${e.main} ${e.unit || ""}`.trim())}</b>${e.tag ? ` · ${esc(e.tag)}` : ""}</p>` : "",
    );
  },

  _blocs() {
    const run = this._dossierId ? Dossiers.runOf(this._dossierId) : null;
    const sc = run ? ScenarioStore.byRun(run) : null;
    const indices = sc ? TrameBlocs.indices(sc) : [];
    this._poser("situation", "Situation", sc ? this._situationHtml(sc) : "");
    this._poser(
      "indices",
      `Indices <span class="mj-compte">${indices.filter(({ c }) => ScenarioStore.isClueRevealed(sc, c.id)).length}/${indices.length}</span>`,
      indices.length ? TrameBlocs.indicesHtml(sc, indices) : "",
    );
    this._poser("horloges", "Horloges", sc ? TrameBlocs.horlogesHtml(sc, { bare: true }) : "");
    this.renderJet();
  },

  /** Écrit un bloc si son contenu a changé, et rend le focus au bouton jumeau. */
  _poser(cle, titre, corps) {
    const box = document.getElementById(`mj-${cle}`);
    if (!box) return;
    const html = corps ? `<h2 class="mj-t">${titre}</h2>${corps}` : "";
    box.hidden = !html;
    if (this._ecrit[cle] === html) return;
    this._ecrit[cle] = html;
    const f = document.activeElement;
    const { action, clue, clock, delta } = (box.contains(f) && f.dataset) || {};
    box.innerHTML = html;
    if (!action) return;
    const jumeau = [...box.querySelectorAll(`[data-action="${action}"]`)].find(
      (b) => b.dataset.clue === clue && b.dataset.clock === clock && b.dataset.delta === delta,
    );
    (jumeau || box.querySelector("button, summary"))?.focus();
  },

  /** L'étape de trame courante, et de quoi en changer (« La suite », repliée). */
  _situationHtml(sc) {
    const esc = CardRenderer._esc;
    const curId = sc.runtime && sc.runtime.currentSceneId;
    const cur = curId && sc.sceneNodes.find((n) => n.id === curId);
    if (!cur) {
      const start = sc.sceneNodes.find((n) => n.type === "accroche") || sc.sceneNodes[0];
      return start
        ? `<button class="btn-secondary btn-small" data-action="play-trame-goto" data-scenario="${sc.id}" data-node="${start.id}">▶ Commencer : ${esc(start.title || "(sans titre)")}</button>`
        : "";
    }
    const tint = TrameBlocs.TINT[cur.type];
    const suites = TrameBlocs.sorties(sc, cur);
    return `<p class="mj-etape"><span aria-hidden="true"${tint ? ` style="color:var(${tint})"` : ""}>${TrameBlocs.GLYPH[cur.type] || "●"}</span> ${esc(cur.title || "(sans titre)")}</p>
      ${cur.body ? `<p>${esc(cur.body)}</p>` : ""}
      ${cur.bang ? `<p class="mj-bang">${esc(cur.bang)}</p>` : ""}
      <div class="cluster mj-suite">${TrameBlocs.retour(sc)}<details class="play-pli"><summary>La suite${suites.n ? ` <span class="mj-compte">${suites.n}</span>` : ""}</summary><div class="cluster play-trame-exits">${suites.html}</div></details></div>`;
  },
};

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.SceneMarge = SceneMarge;
