"use strict";

/* ============================================================
   SCENE MARGE — la marge MJ de la scène : ce que le meneur doit relire
   sans quitter le suivi (situation, indices, « et s'ils… », horloges, notes, dernier jet).
   Une lentille : la trame vit dans `ScenarioStore`, les notes dans le carnet
   de la scène (`Notebooks`, le même que ✎), le jet dans `DiceLog`. Réservée au MJ : l'écran joueurs n'en lit rien.

   Un bloc sans contenu ne se rend pas. Chaque bloc n'est réécrit que si son
   HTML a changé : un tour qui avance ne touche pas à la marge.

   Deux formes, un seul hôte : COLONNE quand la place existe (repli retenu),
   FEUILLE basse sinon (fermée au départ, elle couvre le suivi). `_forme` est
   le seul endroit qui en décide ; le CSS lit la classe posée.
   ============================================================ */
import { ScenarioStore } from "../../core/scenariostore.js";
import { Storage } from "../../core/storage.js";
import { Notebooks } from "../../rules/notebooks.js";
import { DiceLog } from "../dice/dicelog.js";
import { Bilan } from "../../rules/bilan.js";
import { Dossiers } from "../journal/dossiers.js";
import { FocusTrap } from "../kit/focustrap.js";
import { RepetitionBloc } from "./repetitionbloc.js";
import { TrameBlocs } from "./trameblocs.js";

export const SceneMarge = {
  _dossierId: null, // la scène (ou le run) ouverte ; null = scène libre
  _ecrit: {},
  _REPLI: "sceneMargeRepliee",
  _feuille: null, // libère le piège de focus quand la feuille est ouverte

  init() {
    const hote = document.getElementById("encounter-mj");
    if (!hote) return;
    hote.addEventListener("click", (e) => {
      // Le fond de la feuille EST l'hôte : taper à côté la ferme.
      if (e.target === hote) return void this._fermerFeuille();
      const el = e.target.closest("[data-action]");
      if (!el) return;
      if (el.dataset.action === "mj-fermer") return void this._fermerFeuille();
      TrameBlocs.geste(el, () => this._blocs());
      // L'horloge s'est peinte en place : le HTML gardé ne décrit plus le DOM.
      delete this._ecrit.horloges;
      delete this._ecrit.fronts;
    });
    document.getElementById("encounter-mj-btn").addEventListener("click", () => this.basculer());
    window.addEventListener("resize", () => this._forme());
    this._note().addEventListener("input", (e) => Notebooks.set(this._dossierId, e.target.value));
    Notebooks.subscribe(() => this.relireNote());
    ScenarioStore.subscribe(() => {
      if (!TrameBlocs.enCours) this._blocs();
    });
  },

  /** Appelé à chaque rendu du suivi. */
  render(dossierId, faits) {
    this._dossierId = dossierId || null;
    this.faits(faits);
    this.relireNote();
    this._blocs();
    this._forme();
  },

  /** Colonne ou feuille : 1280px au moins, et aucun autre moteur (Matrice,
      poursuite) déjà en troisième colonne. */
  _enColonne() {
    const modal = document.querySelector(".encounter-modal");
    return (
      window.innerWidth >= 1280 &&
      !!modal &&
      !modal.classList.contains("has-matrix-dock") &&
      !modal.classList.contains("has-chase")
    );
  },
  _forme() {
    const modal = document.querySelector(".encounter-modal");
    const btn = document.getElementById("encounter-mj-btn");
    if (!modal || !btn) return;
    const colonne = this._enColonne();
    if (colonne) this._fermerFeuille();
    const ouverte = colonne && !Storage.getGlobal(this._REPLI, false);
    modal.classList.toggle("mj-colonne", ouverte);
    btn.setAttribute("aria-expanded", String(ouverte || !!this._feuille));
  },
  basculer() {
    if (this._enColonne()) {
      Storage.setGlobal(this._REPLI, !Storage.getGlobal(this._REPLI, false));
      return void this._forme();
    }
    if (this._feuille) return void this._fermerFeuille();
    const hote = document.getElementById("encounter-mj");
    hote.classList.add("is-feuille");
    hote.setAttribute("role", "dialog");
    hote.setAttribute("aria-modal", "true");
    this._feuille = FocusTrap.activate(hote);
    hote.querySelector(".mj-fermer").focus();
    this._forme();
  },
  _fermerFeuille() {
    if (!this._feuille) return;
    const hote = document.getElementById("encounter-mj");
    hote.classList.remove("is-feuille");
    hote.removeAttribute("role");
    hote.removeAttribute("aria-modal");
    const rendre = this._feuille;
    this._feuille = null;
    rendre();
    this._forme();
  },
  /** La scène se ferme : la feuille ne lui survit pas. */
  fermer() {
    this._fermerFeuille();
  },

  /** Échap, une couche à la fois : dans la note, il quitte le champ ; sinon il
      ferme la feuille. Rend `true` s'il a servi (sinon l'appelant ferme la
      scène). */
  echap() {
    const ta = this._note();
    if (ta && document.activeElement === ta) {
      // Dans la feuille, le focus reste derrière son piège.
      if (this._feuille) document.querySelector("#encounter-mj .mj-fermer").focus();
      else ta.blur();
      return true;
    }
    if (!this._feuille) return false;
    this._fermerFeuille();
    return true;
  },

  _note() {
    return document.getElementById("mj-note");
  },
  /** Relit le carnet de la scène ouverte (scène libre : le carnet général).
      Écrit à chaque frappe, il a déjà la valeur du champ qu'on remplit : le
      curseur ne bouge donc que si la scène a changé. */
  relireNote() {
    const ta = this._note();
    if (!ta) return;
    Notebooks.seedFromLegacyIfEmpty(this._dossierId);
    const texte = Notebooks.get(this._dossierId);
    if (ta.value !== texte) ta.value = texte;
    document.getElementById("mj-note-titre").textContent =
      !this._dossierId ? "Notes générales" : Dossiers.kindOf(this._dossierId) === "scene" ? "Notes de la scène" : "Notes du run";
  },

  /** Ce que la scène a retenu, du plus récent au plus ancien. Lecture seule :
      on corrige avec ↶, ou au débrief. */
  faits(liste) {
    const l = (liste || []).slice().reverse();
    const ouvert = document.querySelector("#mj-faits details")?.open;
    const esc = CardRenderer._esc;
    this._poser(
      "faits",
      "Déjà joué",
      l.length
        ? `<p>${esc(Bilan.phrase(l[0]))}</p>${l.length > 1 ? `<details class="play-pli"${ouvert ? " open" : ""}><summary>${l.length - 1} avant</summary><ul class="mj-faits">${l.slice(1).map((f) => `<li>${esc(Bilan.phrase(f))}${f.round ? ` <span class="mj-compte">round ${f.round}</span>` : ""}</li>`).join("")}</ul></details>` : ""}`
        : "",
    );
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
    const secrets = sc ? TrameBlocs.secrets(sc) : [];
    this._poser("situation", "Scène", sc ? this._situationHtml(sc) : "");
    this._poser("indices", "L'intrigue", secrets.length ? TrameBlocs.indicesHtml(sc, secrets) : "");
    this._poser("repetition", "Et s'ils…", sc ? RepetitionBloc.html(sc) : "");
    this._poser("horloges", "Comptes à rebours", sc ? TrameBlocs.horlogesHtml(sc, { bare: true }) : "");
    // Repliés : on les ouvre quand le danger bouge, pas à chaque tour.
    const deplies = document.querySelector("#mj-fronts details")?.open;
    this._poser(
      "fronts",
      "Opposition",
      sc && (sc.fronts || []).length
        ? `<details class="play-pli"${deplies ? " open" : ""}><summary>${TrameBlocs.frontsResume(sc)}</summary>${TrameBlocs.frontsHtml(sc, { bare: true })}</details>`
        : "",
    );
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
    const { action, clue, clock, danger, delta, fait } = (box.contains(f) && f.dataset) || {};
    box.innerHTML = html;
    if (!action) return;
    const jumeau = [...box.querySelectorAll(`[data-action="${action}"]`)].find(
      (b) => b.dataset.clue === clue && b.dataset.clock === clock && b.dataset.danger === danger && b.dataset.delta === delta && b.dataset.fait === fait,
    );
    (jumeau || box.querySelector("button, summary"))?.focus();
  },

  /** L'étape de trame courante, et de quoi en changer (« Et ensuite ? »). */
  _situationHtml(sc) {
    const esc = CardRenderer._esc;
    const curId = sc.runtime && sc.runtime.currentSceneId;
    const cur = curId && sc.sceneNodes.find((n) => n.id === curId);
    if (!cur) return TrameBlocs.ensuite(sc);
    const tint = TrameBlocs.TINT[cur.type];
    // Au rendez-vous, le client annonce la paie.
    const job = cur.type === "accroche" && sc.runId ? RunGen.forDossier(sc.runId)[0] : null;
    return `<p class="mj-etape"><span aria-hidden="true"${tint ? ` style="color:var(${tint})"` : ""}>${TrameBlocs.GLYPH[cur.type] || "●"}</span> ${esc(cur.title || "(sans titre)")}</p>
      ${cur.body ? `<p>${esc(cur.body)}</p>` : ""}
      ${job && (job.payment || job.client) ? `<p class="mj-sous">${esc([job.payment, job.client && `Client : ${job.client}`].filter(Boolean).join(". "))}</p>` : ""}
      ${cur.bang ? `<p class="mj-bang">${esc(cur.bang)}</p>` : ""}
      <div class="cluster mj-suite">${TrameBlocs.retour(sc)}${TrameBlocs.ensuite(sc)}</div>`;
  },
};

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.SceneMarge = SceneMarge;
