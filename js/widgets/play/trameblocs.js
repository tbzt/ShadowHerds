"use strict";

/* ============================================================
   TRAME BLOCS — les morceaux de trame qu'on lit EN PARTIE : indices,
   horloges, fronts, sorties de l'étape courante. Deux surfaces les montrent, Jouer
   et la marge MJ de la scène : un seul rendu, un seul chemin d'écriture
   (`ScenarioStore`, qui émet), aucune donnée ici.
   Les actions gardent le préfixe `play-` : même geste, même nom partout.
   ============================================================ */
import { ScenarioStore } from "../../core/scenariostore.js";
import { Savoir } from "../../rules/savoir.js";
import { Dossiers } from "../journal/dossiers.js";

export const TrameBlocs = {
  /** Vrai pendant un geste qui peint le DOM en place : les abonnés de
      `ScenarioStore` s'abstiennent alors de tout re-rendre. */
  enCours: false,

  /** Les gestes partagés. Rend `true` si `el` en portait un. `refaire` re-rend
      la surface appelante quand un effet de seuil a changé l'étape ou les
      sorties ; ailleurs, l'abonnement s'en charge. */
  geste(el, refaire) {
    const { action, scenario, clock, clue, danger, delta } = el.dataset;
    switch (action) {
      case "play-trame-back":
        // Dépile le fil : un 2ᵉ patchRuntime ré-empilerait.
        if (scenario) ScenarioStore.stepBack(scenario);
        return true;
      case "play-trame-clock":
        if (scenario && clock) this._patchClock(el, scenario, clock, parseInt(delta, 10) || 0, refaire);
        return true;
      case "play-trame-portent":
        if (scenario && danger) this._patchPortent(el, scenario, danger, parseInt(delta, 10) || 0);
        return true;
      case "play-clue-reveal": {
        const sc = scenario && clue ? ScenarioStore.get(scenario) : null;
        if (sc) ScenarioStore.setClueRevealed(scenario, clue, !ScenarioStore.isClueRevealed(sc, clue));
        return true;
      }
    }
    return false;
  },

  /** La porte vers l'étape suivante. Le geste est à `Passage` (suite-…). */
  ensuite(sc) {
    if (!sc.sceneNodes.length || !sc.runId) return "";
    return `<button class="btn-secondary btn-small" data-action="suite-ouvrir" data-run="${sc.runId}">${this.ensuiteLabel(sc)}</button>`;
  },
  ensuiteLabel(sc) {
    return sc.runtime && sc.runtime.currentSceneId ? "Et ensuite ?" : "▶ Commencer la trame";
  },

  GLYPH: {
    accroche: "◎", "repérage": "⌕", action: "⚔", sociale: "❝", "décision": "⑂", "retombée": "⚑",
  },
  /* Peau calibrée — couleur par TYPE de scène (flair « trame McCarthy »),
     universelle (0 branche d'édition) : des tokens `--t-*` définis sur
     `.play-command` (accroche = accent d'édition ; les autres = tokens
     sémantiques + un cyan pour le repérage). */
  TINT: {
    accroche: "--t-accroche", "repérage": "--t-reperage", action: "--t-action",
    sociale: "--t-sociale", "décision": "--t-decision", "retombée": "--t-retombee",
  },
  /** Les indices à montrer pour la scène courante : ancrés à elle, puis
      flottants (aucune ancre). `{ c, floating }` — l'ordre place l'ancré d'abord. */
  indices(sc) {
    const cur = sc.runtime && sc.runtime.currentSceneId;
    const clues = sc.clues || [];
    const anchored = cur ? clues.filter((c) => (c.anchorSceneNodes || []).includes(cur)) : [];
    const floating = clues.filter((c) => !(c.anchorSceneNodes || []).length);
    return [
      ...anchored.map((c) => ({ c, floating: false })),
      ...floating.map((c) => ({ c, floating: true })),
    ];
  },
  /** Résumé glanceable du drawer Indices : compte + révélés (règle des 3 indices). */
  indicesResume(sc, list) {
    const rev = list.reduce((n, { c }) => n + (ScenarioStore.isClueRevealed(sc, c.id) ? 1 : 0), 0);
    return `${list.length} · révélés ${rev}/${list.length}`;
  },
  /** Les secrets à portée de main, chacun avec SES indices d'ici :
      `[{ fait, ici: [{ c, floating }], trouves, total }]`. Un fait y est dès
      qu'un indice y mène ou que quelqu'un le sait ; `fait` null = indices dont
      le fait a été supprimé. */
  secrets(sc) {
    const ici = this.indices(sc);
    const clues = sc.clues || [];
    const faits = sc.infoNodes || [];
    const out = faits
      .map((fait) => {
        const siens = clues.filter((c) => c.toInfoNode === fait.id);
        return {
          fait,
          ici: ici.filter(({ c }) => c.toInfoNode === fait.id),
          trouves: siens.filter((c) => ScenarioStore.isClueRevealed(sc, c.id)).length,
          total: siens.length,
        };
      })
      .filter((x) => x.ici.length || Savoir.deFait(x.fait.id).length);
    const perdus = ici.filter(({ c }) => !faits.some((f) => f.id === c.toInfoNode));
    if (perdus.length) out.push({ fait: null, ici: perdus, trouves: perdus.filter(({ c }) => ScenarioStore.isClueRevealed(sc, c.id)).length, total: perdus.length });
    return out;
  },
  /** Le secret écrit UNE fois, ce qui se dit, si l'équipe le sait, puis ses
      indices. Trouver un indice n'est pas comprendre : seul le meneur le dit. */
  indicesHtml(sc, secrets = this.secrets(sc)) {
    const esc = CardRenderer._esc;
    const portee = sc.runId ? Dossiers.descendantIds(Dossiers.rootOf(sc.runId)) : null;
    const nom = (id) => (typeof PnjLookup !== "undefined" && PnjLookup.locate(id) ? PnjLookup.locate(id).name : "");
    return `<div class="stack play-secrets">${secrets
      .map(({ fait, ici, trouves, total }) => {
        const su = fait && portee && Savoir.equipe(portee, fait.id);
        const tete = fait
          ? `<p class="play-secret-fait"><span class="play-clue-mark" aria-hidden="true">${fait.role === "progression" ? "◆" : "◇"}</span> ${esc(fait.fact || "(fait sans texte)")}</p>
            ${fait.dit ? `<p class="play-secret-dit">On raconte : ${esc(fait.dit)}</p>` : ""}
            ${su ? `<span class="tampon tampon-petit">L'équipe sait</span>` : portee && fait.fact ? `<button type="button" class="btn-secondary btn-small play-secret-geste" data-action="dire-compris" data-scenario="${sc.id}" data-fait="${esc(fait.id)}">L'équipe a compris</button>` : ""}`
          : "";
        const compte = total ? `<p class="play-secret-compte">${trouves} indice${trouves > 1 ? "s" : ""} sur ${total}</p>` : "";
        return `<div class="play-secret">${tete}${compte}${ici.map((x) => this._indiceHtml(sc, x, nom)).join("")}</div>`;
      })
      .join("")}</div>`;
  },
  _indiceHtml(sc, { c, floating }, nom) {
    const esc = CardRenderer._esc;
    const revealed = ScenarioStore.isClueRevealed(sc, c.id);
    const badges =
      (c.gated ? `<span class="play-clue-gate" title="Derrière un jet — non garanti">jet</span>` : "") +
      (floating ? `<span class="play-clue-gate is-floating" title="Flottant — révélable n'importe où">flottant</span>` : "");
    const via = (c.viaContactIds || []).map(nom).filter(Boolean).join(", ");
    return `<div class="cluster play-clue${revealed ? " revealed" : ""}">
      <button type="button" class="play-clue-check" data-action="play-clue-reveal" data-scenario="${sc.id}" data-clue="${c.id}" aria-pressed="${revealed}" title="${revealed ? "Marquer non révélé" : "Marquer révélé"}"><span aria-hidden="true">${revealed ? "✓" : "○"}</span><span>${esc(c.description || "Indice à décrire")}${badges}${via ? `<span class="play-clue-via">par ${esc(via)}</span>` : ""}</span></button>
      <button type="button" class="play-clue-piece" data-action="piece-ouvrir" data-genre="indice" data-scenario="${sc.id}" data-id="${c.id}" data-clue="${c.id}" title="Préparer un document à donner aux joueurs">▤ Document</button>
    </div>`;
  },

  /** S5a — la PRESSION en cockpit : chaque horloge de la trame, remplissable en
      live (−/＋ → `setClockFill`, qui applique les effets et émet ; l'abonnement
      re-rend le poste). Anneau réutilisé de l'atelier (ScenarioGraph). */
  horlogesHtml(sc, { bare = false } = {}) {
    const esc = CardRenderer._esc;
    const clocks = sc.clocks || [];
    if (!clocks.length) return "";
    const TL = { alerte: "Alerte", menace: "Danger", objectif: "Objectif" };
    const rows = clocks
      .map((c) => {
        const fill = ScenarioStore.clockFill(sc, c.id);
        // Horloge SEGMENTÉE (flair « trame McCarthy »), couleur sémantique par
        // type (alerte/menace/objectif) : chaque case se remplit et rougeoie.
        let segs = "";
        for (let i = 0; i < c.segments; i++) segs += `<span class="play-seg${i < fill ? " on" : ""}"></span>`;
        return `<div class="play-clock t-${c.type}">
          <div class="cluster play-clock-top">
            <span class="play-clock-title">${esc(c.title || "(horloge)")}<small>${TL[c.type] || esc(c.type)}</small></span>
            <span class="play-clock-count">${fill}/${c.segments}</span>
            <span class="cluster play-clock-btns">
              <button class="play-clock-btn" data-action="play-trame-clock" data-scenario="${sc.id}" data-clock="${c.id}" data-delta="-1"${fill <= 0 ? " disabled" : ""} title="Baisser l'horloge" aria-label="Baisser l'horloge">−</button>
              <button class="play-clock-btn" data-action="play-trame-clock" data-scenario="${sc.id}" data-clock="${c.id}" data-delta="1"${fill >= c.segments ? " disabled" : ""} title="Monter l'horloge" aria-label="Monter l'horloge">＋</button>
            </span>
          </div>
          <div class="cluster play-segs">${segs}</div>
        </div>`;
      })
      .join("");
    return `<div class="stack stack--tight play-trame-pression">${bare ? "" : '<span class="play-trame-word">Horloges</span>'}${rows}</div>`;
  },

  /** Résumé glanceable des Fronts (compte + présages révélés) pour le sommaire. */
  frontsResume(sc) {
    const fronts = sc.fronts || [];
    let rev = 0;
    let tot = 0;
    for (const f of fronts)
      for (const d of f.dangers || []) {
        rev += ScenarioStore.frontPortent(sc, d.id);
        tot += (d.grimPortents || []).length;
      }
    return `${fronts.length} · présages ${rev}/${tot}`;
  },

  /** S5b — les FRONTS en cockpit : faction + dangers dont on avance les présages
      ordonnés en live (−/＋ → `setFrontPortent`). Tous présages révélés → échéance. */
  frontsHtml(sc, { bare = false } = {}) {
    const esc = CardRenderer._esc;
    const fronts = sc.fronts || [];
    if (!fronts.length) return "";
    const facName = (id) => (typeof FactionStore !== "undefined" && id && FactionStore.get(id)) ? FactionStore.get(id).name : "";
    const rows = fronts.map((f) => {
      const fn = facName(f.factionId);
      // Chrome (board) : le Front s'identifie par la PASTILLE de sa faction —
      // plus de ⚑, réservé au type d'étape « retombée » (collision levée).
      const fcol = (typeof FactionStore !== "undefined" && f.factionId && FactionStore.get(f.factionId) || {}).color || "";
      const dangers = (f.dangers || []).map((d) => {
        const total = (d.grimPortents || []).length;
        const rev = ScenarioStore.frontPortent(sc, d.id);
        const portents = (d.grimPortents || []).map((p, i) => `<li class="play-portent${i < rev ? " revealed" : ""}">${i < rev ? esc(p) : "étape à venir"}</li>`).join("");
        const doom = total && rev >= total && d.impendingDoom ? `<div class="play-portent-doom">⚠ ${esc(d.impendingDoom)}</div>` : "";
        return `<div class="play-danger">
          <div class="cluster play-danger-head">
            <span class="play-danger-impulse">${esc(d.impulse || "(danger)")}</span>
            <span class="play-portent-count">${rev}/${total}</span>
            <span class="cluster play-clock-btns">
              <button class="play-clock-btn" data-action="play-trame-portent" data-scenario="${sc.id}" data-danger="${d.id}" data-delta="-1"${rev <= 0 ? " disabled" : ""} aria-label="Reculer d'une étape">−</button>
              <button class="play-clock-btn" data-action="play-trame-portent" data-scenario="${sc.id}" data-danger="${d.id}" data-delta="1"${rev >= total || !total ? " disabled" : ""} aria-label="Avancer d'une étape">＋</button>
            </span>
          </div>
          <ol class="stack play-portents">${portents}</ol>
          ${doom}
        </div>`;
      }).join("");
      return `<div class="play-front">
        <div class="cluster play-front-head"><span class="play-front-dot" aria-hidden="true"${fcol ? ` style="background:${esc(fcol)}"` : ""}></span> <span class="play-front-title">${esc(f.title || "(front)")}</span>${fn ? `<span class="play-front-faction">${esc(fn)}</span>` : ""}</div>
        ${dangers}
      </div>`;
    }).join("");
    return `<div class="stack stack--tight play-trame-fronts">${bare ? "" : '<span class="play-trame-word">Fronts</span>'}${rows}</div>`;
  },

  /** Patch-in-place d'un présage (aucun effet de seuil → jamais de re-render). */
  _patchPortent(btn, scId, dgId, delta) {
    const sc = ScenarioStore.get(scId);
    if (!sc) return;
    let danger = null;
    for (const f of sc.fronts || []) {
      const d = (f.dangers || []).find((x) => x && x.id === dgId);
      if (d) { danger = d; break; }
    }
    if (!danger) return;
    const before = ScenarioStore.frontPortent(sc, dgId);
    this.enCours = true;
    ScenarioStore.setFrontPortent(scId, dgId, before + delta);
    this.enCours = false;
    this._paintPortents(btn.closest(".play-danger"), danger, ScenarioStore.frontPortent(sc, dgId));
  },
  /** Peint la révélation sur les <li> EXISTANTS (transition + micro-glissé), le
      compteur, les boutons et l'échéance. */
  _paintPortents(box, danger, rev) {
    if (!box) return;
    const portents = danger.grimPortents || [];
    box.querySelectorAll(".play-portent").forEach((li, i) => {
      const on = i < rev;
      const was = li.classList.contains("revealed");
      li.classList.toggle("revealed", on);
      li.textContent = on ? portents[i] : "étape à venir";
      if (on && !was) { li.classList.remove("just"); void li.offsetWidth; li.classList.add("just"); }
    });
    const count = box.querySelector(".play-portent-count");
    if (count) count.textContent = `${rev}/${portents.length}`;
    const minus = box.querySelector('[data-delta="-1"]');
    const plus = box.querySelector('[data-delta="1"]');
    if (minus) minus.disabled = rev <= 0;
    if (plus) plus.disabled = rev >= portents.length || !portents.length;
    let doom = box.querySelector(".play-portent-doom");
    const show = portents.length && rev >= portents.length && danger.impendingDoom;
    if (show && !doom) {
      doom = document.createElement("div");
      doom.className = "play-portent-doom";
      doom.textContent = `⚠ ${danger.impendingDoom}`;
      box.appendChild(doom);
    } else if (!show && doom) {
      doom.remove();
    }
  },

  /** ↩ revenir à l'étape précédente — rendu seulement s'il y a un AVANT dans le
      fil parcouru (une trame qui vient de commencer n'a nulle part où revenir).
      Nomme sa destination : on revient à une scène précise, pas « en arrière ».
      Même registre que le ↩ du résumé de round : réversible, sans limite de temps. */
  retour(sc) {
    // ⚠ `slice(-2)[0]` sur un fil d'UNE étape rend cette étape elle-même (et le
    // ↩ proposerait de revenir là où l'on est déjà) : exiger deux étapes, le
    // même seuil que `stepBack`, sinon l'affordance ment.
    const path = ScenarioStore.visited(sc);
    if (path.length < 2) return "";
    const prevId = path[path.length - 2];
    const prev = sc.sceneNodes.find((n) => n.id === prevId);
    if (!prev) return "";
    const name = CardRenderer._esc(prev.title || "(sans titre)");
    return `<button class="play-trame-back" data-action="play-trame-back" data-scenario="${sc.id}" title="Revenir à « ${name} »" aria-label="Revenir à l'étape précédente : ${name}">↩</button>`;
  },

  /** Patch-in-place d'une horloge : mute le runtime, puis DÉTECTE un éventuel
      effet de seuil (étape activée / sortie fermée) — seul cas où l'on re-rend le
      poste ; sinon on peint la case dans le DOM existant (la transition de token
      joue et l'état ouvert des tiroirs survit). */
  _patchClock(btn, scId, ckId, delta, refaire) {
    const sc = ScenarioStore.get(scId);
    const clock = sc && (sc.clocks || []).find((c) => c && c.id === ckId);
    if (!clock) return;
    const before = ScenarioStore.clockFill(sc, ckId);
    const curBefore = sc.runtime && sc.runtime.currentSceneId;
    const closedBefore = ((sc.runtime && sc.runtime.closedEdgeIds) || []).join(",");
    this.enCours = true;
    ScenarioStore.setClockFill(scId, ckId, before + delta);
    this.enCours = false;
    const curAfter = sc.runtime && sc.runtime.currentSceneId;
    const closedAfter = ((sc.runtime && sc.runtime.closedEdgeIds) || []).join(",");
    if (curAfter !== curBefore || closedAfter !== closedBefore) return void refaire();
    this._paintClock(btn.closest(".play-clock"), ScenarioStore.clockFill(sc, ckId), clock.segments);
  },
  /** Peint le remplissage sur les cases EXISTANTES (la transition `fill` joue),
      le compteur et l'état des boutons. */
  _paintClock(row, fill, segments) {
    if (!row) return;
    row.querySelectorAll(".play-seg").forEach((sl, i) => sl.classList.toggle("on", i < fill));
    const count = row.querySelector(".play-clock-count");
    if (count) count.textContent = `${fill}/${segments}`;
    const minus = row.querySelector('[data-delta="-1"]');
    const plus = row.querySelector('[data-delta="1"]');
    if (minus) minus.disabled = fill <= 0;
    if (plus) plus.disabled = fill >= segments;
  },
};

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.TrameBlocs = TrameBlocs;
