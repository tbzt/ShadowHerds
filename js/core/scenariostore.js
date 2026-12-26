"use strict";

/* ============================================================
   SCENARIO STORE — la vérité des TRAMES scénaristiques du MJ.
   ------------------------------------------------------------
   Vérité NOUVELLE et détenue (les scènes n'existent nulle part
   ailleurs), routée par Storage — jamais de localStorage direct.
   Sœur de FactionStore par la forme (un registre plat, par édition,
   sur une clé unique), mais d'un domaine tout autre : une trame est
   un petit graphe de scènes + les couches qui s'y greffent.

       Scenario {
         id, title, system,
         templateOrigin,
         sceneNodes[], sceneEdges[],     ← le graphe de scènes (S1)
         infoNodes[], clues[],           ← le graphe d'indices (S4)
         clocks[], fronts[],             ← la pression dynamique (S5)
         runtime                         ← l'état de PARTIE, séparé de l'édition
       }

   Ce module est le socle (lot S0) : la coque de données + l'émetteur.
   Il PROUVE le patron générique sur UN sous-tableau (scènes + arêtes) ;
   les autres sous-tableaux (infoNodes, clues, clocks, fronts) répliquent
   exactement le même moule à leur lot — pas de code mort écrit d'avance.

   ── Deux garanties portées dès S0 ──
   1. SÉPARATION édition/runtime (Failsafe) : les mutateurs d'édition ne
      touchent JAMAIS `runtime` ; `patchRuntime`/`clearRuntime` ne touchent
      JAMAIS un champ d'édition. Une partie en cours n'écrase pas la prep.
   2. INTÉGRITÉ interne : `removeSceneNode` élague les arêtes pendantes et
      les ancres d'indice qui le visent, et RENVOIE les retraits (undo),
      comme `FactionStore.purgeEntities` rend ses retraits.

   ── L'émetteur SÉMANTIQUE (le cœur du live) ──
   Distinct de `Storage.subscribe`, qui ne dit que « le blob a changé » —
   trop grossier pour un patch chirurgical. Ici chaque mutation émet CE qui
   a changé : { scenarioId, kind, op, id }. Une lentille (schéma, cockpit)
   s'abonne et ne re-rend QUE le nœud touché → « une vérité, plusieurs
   lentilles-éditrices », édition live sans écraser le feel.
   Contrat d'ordre : muter → save() (→ Storage._notify) → _emit(sémantique).

   Ids STABLES partout (jamais de référence par titre — piège activeIdentity) :
   `from/to`, `toInfoNode`, `anchorSceneNodes`, `targetId`, `castIds`,
   `factionId` sont des ids. Édition-NEUTRE : un graphe de scènes est commun
   aux 4 livres ; Storage gère le namespacing par édition. Feuille : dépend
   de Storage seul. Voir PLANS/architecture-graphe-scenaristique.md § S0.
   ============================================================ */
import { RelationsStore } from "./relationsstore.js";
import { Storage } from "./storage.js";

export const ScenarioStore = {
  _key: "scenarios",
  _scenarios: [],
  _observers: new Set(),

  /* ---- Persistance (par édition, via Storage) ---- */
  load() {
    const raw = Storage.get(this._key, []);
    this._scenarios = Array.isArray(raw) ? raw : [];
    return this._scenarios;
  },
  save() {
    Storage.set(this._key, this._scenarios);
  },

  _uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },

  /* ---- Émetteur sémantique (≠ Storage.subscribe) ----
     `subscribe` renvoie une fonction de désabonnement. `_emit` est appelé
     APRÈS mutation + save() par chaque mutateur ; un abonné qui lit
     `get(scenarioId)` dans le callback voit donc l'état neuf. */
  subscribe(cb) {
    if (typeof cb !== "function") return () => {};
    this._observers.add(cb);
    return () => this._observers.delete(cb);
  },
  _emit(evt) {
    for (const cb of this._observers) {
      try { cb(evt); }
      catch (e) { /* un observateur défaillant n'interrompt pas les autres */ }
    }
  },

  /* ---- Lecture ---- */
  all() {
    return this._scenarios;
  },
  get(id) {
    return this._scenarios.find((s) => s && s.id === id) || null;
  },

  /* ---- CRUD scénario ---- */
  /** Crée une trame vide (titre requis ; `system` pour la peau, pas pour
      brancher — la structure est édition-neutre). Renvoie le scénario. */
  create({ title, system = null, templateOrigin = null } = {}) {
    const clean = String(title || "").trim();
    if (!clean) return null;
    const sc = {
      id: this._uid("sc"),
      title: clean,
      system: system || null,
      runId: null, // S2 : run (dossier) que cette trame structure — liaison légère
      templateOrigin: templateOrigin || null, // S3 : clé du modèle d'origine, sinon null
      sceneNodes: [],
      sceneEdges: [],
      infoNodes: [],
      clues: [],
      clocks: [],
      fronts: [],
      runtime: null,
    };
    this._scenarios.push(sc);
    this.save();
    this._emit({ scenarioId: sc.id, kind: "scenario", op: "add", id: sc.id });
    return sc;
  },
  /** Repose une trame entière, réécrite ailleurs (un PNJ renommé). */
  remplacer(trame) {
    const i = this._scenarios.findIndex((s) => s && s.id === trame.id);
    if (i < 0) return;
    this._scenarios[i] = trame;
    this.save();
    this._emit({ scenarioId: trame.id, kind: "scenario", op: "update", id: trame.id });
  },
  rename(id, title) {
    const sc = this.get(id);
    const clean = String(title || "").trim();
    if (!sc || !clean) return false;
    sc.title = clean;
    this.save();
    this._emit({ scenarioId: id, kind: "scenario", op: "update", id });
    return true;
  },
  /** La réponse du MJ à l'une des questions « Et s'ils… » (`Repetition`) ; vide :
      retour à celle de l'affaire. Champ additif `reponses`, absent sinon. */
  setReponse(id, cle, texte) {
    const sc = this.get(id);
    if (!sc) return false;
    const { [cle]: _, ...reste } = sc.reponses || {};
    const t = String(texte || "").trim();
    sc.reponses = t ? { ...reste, [cle]: t } : reste;
    if (!Object.keys(sc.reponses).length) delete sc.reponses;
    this.save();
    this._emit({ scenarioId: id, kind: "scenario", op: "update", id });
    return true;
  },
  setSystem(id, system) {
    const sc = this.get(id);
    if (!sc) return false;
    sc.system = system || null;
    this.save();
    this._emit({ scenarioId: id, kind: "scenario", op: "update", id });
    return true;
  },
  /** S2 — lie (ou délie avec `null`) la trame au run qu'elle structure. Le lien
      est porté par la TRAME (pas par le schéma Dossiers — Kernel : ne pas muter
      la vérité d'un autre store). Le cockpit retrouve la trame par `byRun`. */
  setRunId(id, runId) {
    const sc = this.get(id);
    if (!sc) return false;
    sc.runId = runId || null;
    this.save();
    this._emit({ scenarioId: id, kind: "scenario", op: "update", id });
    return true;
  },
  /** Le run a disparu, pas la trame : elle reste dans l'atelier. Rend de quoi
      la relier (`relier`), pour l'annulation. */
  delier(ids) {
    const l = this._scenarios.filter((s) => s && ids.has(s.runId)).map((s) => ({ id: s.id, runId: s.runId }));
    for (const { id } of l) this.setRunId(id, null);
    return l;
  },
  relier(l) {
    for (const { id, runId } of l) {
      const sc = this.get(id);
      if (sc && !sc.runId && !this.byRun(runId)) this.setRunId(id, runId);
    }
  },
  /** Une trame neuve pour un autre run, jamais jouée. Tout ce qu'elle possède
      (étapes, indices, horloges…) change d'id, renvois compris ; les fiches et
      les factions, qu'elle cite seulement, gardent le leur. `neufs` reçoit la
      correspondance ancien id → nouvel id. */
  copier(id, runId, neufs = new Map()) {
    const src = this.get(id);
    if (!src) return null;
    const sc = structuredClone({ ...src, runtime: null, runId });
    const recenser = (v) => {
      if (Array.isArray(v)) return v.forEach(recenser);
      if (!v || typeof v !== "object") return;
      if (typeof v.id === "string") neufs.set(v.id, this._uid(v.id.match(/^[a-z]{0,2}/)[0]));
      Object.values(v).forEach(recenser);
    };
    recenser(sc);
    const renommer = (v) => {
      if (typeof v === "string") return neufs.get(v) || v;
      if (Array.isArray(v)) return v.map(renommer);
      if (!v || typeof v !== "object") return v;
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [neufs.get(k) || k, renommer(x)]));
    };
    const copie = renommer(sc);
    this._scenarios.push(copie);
    this.save();
    this._emit({ scenarioId: copie.id, kind: "scenario", op: "add", id: copie.id });
    return copie;
  },
  /** La trame liée à un run (la première ; une trame par run par convention). */
  byRun(runId) {
    if (!runId) return null;
    return this._scenarios.find((s) => s && s.runId === runId) || null;
  },
  remove(id) {
    const sc = this.get(id);
    if (!sc) return false;
    this._scenarios = this._scenarios.filter((s) => s && s !== sc);
    this.save();
    this._oublier(sc.infoNodes); // plus de fait, plus personne ne le sait
    this._emit({ scenarioId: id, kind: "scenario", op: "remove", id });
    return true;
  },

  /** Rend les arêtes « qui le sait » de ces faits, retirées. */
  _oublier(faits) {
    return RelationsStore.purgeEntities((faits || []).map((f) => f.id));
  },

  /* ============================================================
     GRAPHE DE SCÈNES — le moule générique, prouvé une fois ici.
     Les sous-tableaux infoNodes/clues/clocks/fronts le répliquent
     à leur lot (S4/S5) : mêmes trois verbes, même contrat d'émission.
     ============================================================ */

  /** Ajoute un nœud-scène. `type` par défaut "action" ; `castIds` (convokes)
      et `locationId` restent vides à S0 — S1 les peuplera. */
  addSceneNode(scId, { type = "action", title = "", body = "", x = 0, y = 0, templateBeat = null } = {}) {
    const sc = this.get(scId);
    if (!sc) return null;
    const node = {
      id: this._uid("n"),
      type,
      title: String(title || "").trim(),
      body: body || "",
      castIds: [],
      locationId: null,
      templateBeat: templateBeat || null, // S3 : beat du modèle d'origine, sinon null
      bang: "", // S6 : le choix forcé (Edwards), annotation optionnelle
      arrow: null, // S6 : "hope"|"fear"|null — la flèche dramatique (Laws)
      x, y,
    };
    sc.sceneNodes.push(node);
    this.save();
    this._emit({ scenarioId: scId, kind: "sceneNode", op: "add", id: node.id });
    return node;
  },
  updateSceneNode(scId, nodeId, patch = {}) {
    const sc = this.get(scId);
    if (!sc) return false;
    const node = sc.sceneNodes.find((n) => n && n.id === nodeId);
    if (!node) return false;
    Object.assign(node, patch, { id: node.id }); // l'id ne se réécrit jamais
    this.save();
    this._emit({ scenarioId: scId, kind: "sceneNode", op: "update", id: nodeId });
    return true;
  },
  /** Retire un nœud + tout ce qui le référence en interne (arêtes pendantes,
      ancres d'indice, pointeur de scène courante du runtime). Renvoie les
      retraits pour un undo, comme FactionStore.purgeEntities. */
  removeSceneNode(scId, nodeId) {
    const sc = this.get(scId);
    if (!sc) return null;
    const idx = sc.sceneNodes.findIndex((n) => n && n.id === nodeId);
    if (idx < 0) return null;
    const node = sc.sceneNodes[idx];
    sc.sceneNodes.splice(idx, 1);

    const removedEdges = sc.sceneEdges.filter(
      (e) => e && (e.from === nodeId || e.to === nodeId),
    );
    if (removedEdges.length)
      sc.sceneEdges = sc.sceneEdges.filter(
        (e) => e && e.from !== nodeId && e.to !== nodeId,
      );

    const removedAnchors = [];
    for (const c of sc.clues) {
      if (c && Array.isArray(c.anchorSceneNodes) && c.anchorSceneNodes.includes(nodeId)) {
        c.anchorSceneNodes = c.anchorSceneNodes.filter((a) => a !== nodeId);
        removedAnchors.push({ clueId: c.id, sceneNodeId: nodeId });
      }
    }

    // Intégrité runtime : la scène courante ne peut pas pointer un nœud disparu,
    // ni le chemin parcouru le retenir.
    if (sc.runtime && sc.runtime.currentSceneId === nodeId) sc.runtime.currentSceneId = null;
    if (sc.runtime && Array.isArray(sc.runtime.visitedIds))
      sc.runtime.visitedIds = sc.runtime.visitedIds.filter((id) => id !== nodeId);

    this.save();
    this._emit({ scenarioId: scId, kind: "sceneNode", op: "remove", id: nodeId });
    return { node, removedEdges, removedAnchors };
  },

  /** Ajoute une arête entre deux nœuds existants. `gateway` (exclusive/parallel)
      et `isEscapeHatch` (la sortie de secours d'Alexander) par défaut neutres. */
  addSceneEdge(scId, {
    from, to,
    kind = "libre", gateway = null, isEscapeHatch = false,
    condition = null, triggerClockId = null, triggerThreshold = null, label = "",
    color = null, pattern = "solid", // P3 — style de trait auteur (couleur/motif)
  } = {}) {
    const sc = this.get(scId);
    if (!sc || !from || !to) return null;
    const has = (id) => sc.sceneNodes.some((n) => n && n.id === id);
    if (!has(from) || !has(to)) return null;
    const edge = {
      id: this._uid("e"),
      from, to, kind, gateway,
      isEscapeHatch: !!isEscapeHatch,
      condition, triggerClockId, triggerThreshold,
      label: String(label || ""),
      color: color || null, pattern: pattern || "solid",
    };
    sc.sceneEdges.push(edge);
    this.save();
    this._emit({ scenarioId: scId, kind: "sceneEdge", op: "add", id: edge.id });
    return edge;
  },
  updateSceneEdge(scId, edgeId, patch = {}) {
    const sc = this.get(scId);
    if (!sc) return false;
    const edge = sc.sceneEdges.find((e) => e && e.id === edgeId);
    if (!edge) return false;
    Object.assign(edge, patch, { id: edge.id });
    this.save();
    this._emit({ scenarioId: scId, kind: "sceneEdge", op: "update", id: edgeId });
    return true;
  },
  removeSceneEdge(scId, edgeId) {
    const sc = this.get(scId);
    if (!sc) return false;
    const before = sc.sceneEdges.length;
    sc.sceneEdges = sc.sceneEdges.filter((e) => e && e.id !== edgeId);
    if (sc.sceneEdges.length === before) return false;
    this.save();
    this._emit({ scenarioId: scId, kind: "sceneEdge", op: "remove", id: edgeId });
    return true;
  },

  /* ============================================================
     GRAPHE D'INDICES (S4) — le moule générique répliqué : faits (InfoNode)
     + indices (Clue). Même trois verbes, même contrat d'émission que les
     scènes. `removeInfoNode` élague ses clues (intégrité interne, undo) ;
     `removeSceneNode` (plus haut) élague déjà les ancres d'indice.
     ============================================================ */

  /** Ajoute un FAIT (InfoNode). `role` progression (révélation garantie GUMSHOE)
      vs enrichissement (≥3 pistes) ; `when` = rang dans le passé reconstruit ;
      `dit` (facultatif) = la version publique, ce que croient ceux qui n'ont
      rien appris ; qui le sait vit dans `Savoir`, pas ici ;
      `x,y` = position sur le canvas (layout auteur, persistée au drag). */
  addInfoNode(scId, { fact = "", role = "enrichissement", when = null, x = 0, y = 0 } = {}) {
    const sc = this.get(scId);
    if (!sc) return null;
    const node = {
      id: this._uid("i"),
      fact: String(fact || "").trim(),
      role: role === "progression" ? "progression" : "enrichissement",
      when: Number.isFinite(when) ? when : null,
      x, y,
    };
    sc.infoNodes.push(node);
    this.save();
    this._emit({ scenarioId: scId, kind: "infoNode", op: "add", id: node.id });
    return node;
  },
  updateInfoNode(scId, infoId, patch = {}) {
    const sc = this.get(scId);
    if (!sc) return false;
    const node = sc.infoNodes.find((n) => n && n.id === infoId);
    if (!node) return false;
    Object.assign(node, patch, { id: node.id });
    this.save();
    this._emit({ scenarioId: scId, kind: "infoNode", op: "update", id: infoId });
    return true;
  },
  /** Retire un fait + les indices qui le visent (`toInfoNode`). Renvoie les
      retraits pour un undo, comme `removeSceneNode`. */
  removeInfoNode(scId, infoId) {
    const sc = this.get(scId);
    if (!sc) return null;
    const idx = sc.infoNodes.findIndex((n) => n && n.id === infoId);
    if (idx < 0) return null;
    const node = sc.infoNodes[idx];
    sc.infoNodes.splice(idx, 1);
    const removedClues = sc.clues.filter((c) => c && c.toInfoNode === infoId);
    if (removedClues.length) sc.clues = sc.clues.filter((c) => c && c.toInfoNode !== infoId);
    this.save();
    const liens = this._oublier([node]);
    this._emit({ scenarioId: scId, kind: "infoNode", op: "remove", id: infoId });
    return { node, removedClues, liens };
  },

  /** Ajoute un INDICE (Clue) vers un fait existant. `viaContactIds` = qui
      le donne (PNJ ou contact) : son « C'est dit » le coche. `anchorSceneNodes` VIDE =
      indice flottant (Sly Flourish) ; sinon ancré (Alexander). `gated` = derrière
      un jet/condition (non garanti) ; défaut faux (révélation garantie GUMSHOE). */
  addClue(scId, { toInfoNode, anchorSceneNodes = [], viaContactIds = [], description = "", gated = false } = {}) {
    const sc = this.get(scId);
    if (!sc || !toInfoNode) return null;
    if (!sc.infoNodes.some((n) => n && n.id === toInfoNode)) return null;
    const has = (id) => sc.sceneNodes.some((n) => n && n.id === id);
    const clue = {
      id: this._uid("cl"),
      toInfoNode,
      anchorSceneNodes: (anchorSceneNodes || []).filter(has),
      viaContactIds: (viaContactIds || []).slice(),
      description: String(description || ""),
      gated: !!gated,
    };
    sc.clues.push(clue);
    this.save();
    this._emit({ scenarioId: scId, kind: "clue", op: "add", id: clue.id });
    return clue;
  },
  updateClue(scId, clueId, patch = {}) {
    const sc = this.get(scId);
    if (!sc) return false;
    const clue = sc.clues.find((c) => c && c.id === clueId);
    if (!clue) return false;
    Object.assign(clue, patch, { id: clue.id });
    this.save();
    this._emit({ scenarioId: scId, kind: "clue", op: "update", id: clueId });
    return true;
  },
  removeClue(scId, clueId) {
    const sc = this.get(scId);
    if (!sc) return false;
    const before = sc.clues.length;
    sc.clues = sc.clues.filter((c) => c && c.id !== clueId);
    if (sc.clues.length === before) return false;
    // Intégrité runtime : un indice supprimé ne laisse pas d'id « révélé » orphelin.
    if (sc.runtime && Array.isArray(sc.runtime.revealedClueIds))
      sc.runtime.revealedClueIds = sc.runtime.revealedClueIds.filter((id) => id !== clueId);
    this.save();
    this._emit({ scenarioId: scId, kind: "clue", op: "remove", id: clueId });
    return true;
  },

  /* ── Révélation d'indice = état de PARTIE (runtime seul, Failsafe : les
        mutateurs d'édition n'y touchent jamais ; comme `setClockFill`). Aucune
        migration : `runtime` est libre, un vieux scénario lit `[]`. ── */
  /** Les ids d'indices marqués « révélé » à la table (runtime, sinon vide). */
  revealedClueIds(sc) {
    return (sc && sc.runtime && sc.runtime.revealedClueIds) || [];
  },
  isClueRevealed(sc, clueId) {
    return this.revealedClueIds(sc).includes(clueId);
  },
  /** Marque/démarque un indice comme révélé (runtime seul). Émet `runtime` →
      le cockpit abonné se re-rend, comme pour une bifurcation. */
  setClueRevealed(scId, clueId, on) {
    const sc = this.get(scId);
    if (!sc) return false;
    const rt = Object.assign({}, sc.runtime || {});
    const set = new Set(rt.revealedClueIds || []);
    if (on) set.add(clueId); else set.delete(clueId);
    rt.revealedClueIds = [...set];
    sc.runtime = rt;
    this.save();
    this._emit({ scenarioId: scId, kind: "runtime", op: "patch", id: scId });
    return true;
  },

  /* ============================================================
     HORLOGES / PRESSION (S5a) — le moule répliqué : une Horloge (Clock)
     porte des segments + des effets qui, au franchissement d'un seuil,
     touchent le RUNTIME (activer une étape / fermer-rouvrir une sortie).
     DÉFINITION = édition (type/segments/effets) ; REMPLISSAGE = runtime
     (`clockFills`) — Failsafe : `setClockFill` n'écrit QUE le runtime.
     ============================================================ */
  addClock(scId, { type = "menace", title = "", segments = 6 } = {}) {
    const sc = this.get(scId);
    if (!sc) return null;
    const clock = {
      id: this._uid("ck"),
      type: ["alerte", "menace", "objectif"].includes(type) ? type : "menace",
      title: String(title || "").trim(),
      segments: Math.max(1, Math.min(24, parseInt(segments, 10) || 6)),
      filled: 0, // défaut de PREP (rare) ; le live vit dans runtime.clockFills
      effects: [],
    };
    sc.clocks.push(clock);
    this.save();
    this._emit({ scenarioId: scId, kind: "clock", op: "add", id: clock.id });
    return clock;
  },
  updateClock(scId, ckId, patch = {}) {
    const sc = this.get(scId);
    if (!sc) return false;
    const clock = sc.clocks.find((c) => c && c.id === ckId);
    if (!clock) return false;
    Object.assign(clock, patch, { id: clock.id, effects: clock.effects });
    if (patch.segments != null) clock.segments = Math.max(1, Math.min(24, parseInt(patch.segments, 10) || clock.segments));
    this.save();
    this._emit({ scenarioId: scId, kind: "clock", op: "update", id: ckId });
    return true;
  },
  removeClock(scId, ckId) {
    const sc = this.get(scId);
    if (!sc) return false;
    const before = sc.clocks.length;
    sc.clocks = sc.clocks.filter((c) => c && c.id !== ckId);
    if (sc.clocks.length === before) return false;
    if (sc.runtime && sc.runtime.clockFills) delete sc.runtime.clockFills[ckId];
    this.save();
    this._emit({ scenarioId: scId, kind: "clock", op: "remove", id: ckId });
    return true;
  },
  addClockEffect(scId, ckId, { atThreshold = 1, action = "closeEdge", targetId = null } = {}) {
    const sc = this.get(scId);
    const clock = sc && sc.clocks.find((c) => c && c.id === ckId);
    if (!clock) return null;
    const eff = {
      id: this._uid("cke"),
      atThreshold: Math.max(1, parseInt(atThreshold, 10) || 1),
      action: ["activateNode", "closeEdge", "openEdge"].includes(action) ? action : "closeEdge",
      targetId: targetId || null,
    };
    clock.effects.push(eff);
    this.save();
    this._emit({ scenarioId: scId, kind: "clock", op: "update", id: ckId });
    return eff;
  },
  updateClockEffect(scId, ckId, effId, patch = {}) {
    const sc = this.get(scId);
    const clock = sc && sc.clocks.find((c) => c && c.id === ckId);
    const eff = clock && clock.effects.find((e) => e && e.id === effId);
    if (!eff) return false;
    Object.assign(eff, patch, { id: eff.id });
    if (patch.atThreshold != null) eff.atThreshold = Math.max(1, parseInt(patch.atThreshold, 10) || eff.atThreshold);
    this.save();
    this._emit({ scenarioId: scId, kind: "clock", op: "update", id: ckId });
    return true;
  },
  removeClockEffect(scId, ckId, effId) {
    const sc = this.get(scId);
    const clock = sc && sc.clocks.find((c) => c && c.id === ckId);
    if (!clock) return false;
    const before = clock.effects.length;
    clock.effects = clock.effects.filter((e) => e && e.id !== effId);
    if (clock.effects.length === before) return false;
    this.save();
    this._emit({ scenarioId: scId, kind: "clock", op: "update", id: ckId });
    return true;
  },
  /** Le remplissage LIVE d'une horloge (runtime seul — Failsafe). Recalcule
      `closedEdgeIds` DÉCLARATIVEMENT depuis l'état de toutes les horloges (donc
      réversible en baissant), et déclenche `activateNode` au franchissement
      MONTANT du seuil (one-shot). N'écrit jamais un champ d'édition. */
  setClockFill(scId, ckId, filled) {
    const sc = this.get(scId);
    const clock = sc && sc.clocks.find((c) => c && c.id === ckId);
    if (!clock) return false;
    const val = Math.max(0, Math.min(clock.segments, parseInt(filled, 10) || 0));
    const rt = Object.assign({}, sc.runtime || {});
    const fills = Object.assign({}, rt.clockFills || {});
    const liveOf = (c) => (fills[c.id] != null ? fills[c.id] : c.filled || 0);
    const oldVal = liveOf(clock);
    fills[ckId] = val;
    rt.clockFills = fills;

    // closedEdgeIds : ferme d'abord, rouvre ensuite (openEdge l'emporte).
    const closed = new Set();
    const opened = new Set();
    for (const c of sc.clocks) {
      const f = c.id === ckId ? val : liveOf(c);
      for (const eff of c.effects || []) {
        if (!eff.targetId || eff.action === "activateNode") continue;
        if (f >= eff.atThreshold) (eff.action === "openEdge" ? opened : closed).add(eff.targetId);
      }
    }
    for (const o of opened) closed.delete(o);
    rt.closedEdgeIds = [...closed];

    // activateNode : franchissement montant du seuil sur CETTE horloge.
    for (const eff of clock.effects || []) {
      if (eff.action === "activateNode" && eff.targetId &&
          oldVal < eff.atThreshold && val >= eff.atThreshold &&
          sc.sceneNodes.some((n) => n.id === eff.targetId)) {
        rt.currentSceneId = eff.targetId;
        rt.visitedIds = this._pushVisit(rt.visitedIds, eff.targetId);
      }
    }
    sc.runtime = rt;
    this.save();
    this._emit({ scenarioId: scId, kind: "runtime", op: "patch", id: scId });
    return true;
  },
  /** Lecture du remplissage LIVE (runtime sinon défaut de prep). */
  clockFill(sc, ckId) {
    const clock = sc && sc.clocks.find((c) => c && c.id === ckId);
    if (!clock) return 0;
    const f = sc.runtime && sc.runtime.clockFills && sc.runtime.clockFills[ckId];
    return f != null ? f : clock.filled || 0;
  },

  /* ============================================================
     FRONTS (S5b) — Dungeon World : un Front porte une faction (référence
     FactionStore) et des Dangers, chacun avec une impulsion, des présages
     ORDONNÉS (qui escaladent) et une échéance. DÉFINITION = édition ;
     AVANCÉE des présages = runtime (`frontPortents{dangerId:n}`, Failsafe).
     Dangers porteurs d'`id` (pour l'avancée par danger). Présages = strings.
     ============================================================ */
  addFront(scId, { title = "", factionId = null } = {}) {
    const sc = this.get(scId);
    if (!sc) return null;
    const front = { id: this._uid("fr"), title: String(title || "").trim(), factionId: factionId || null, dangers: [] };
    sc.fronts.push(front);
    this.save();
    this._emit({ scenarioId: scId, kind: "front", op: "add", id: front.id });
    return front;
  },
  updateFront(scId, frId, patch = {}) {
    const sc = this.get(scId);
    const front = sc && sc.fronts.find((f) => f && f.id === frId);
    if (!front) return false;
    Object.assign(front, patch, { id: front.id, dangers: front.dangers });
    this.save();
    this._emit({ scenarioId: scId, kind: "front", op: "update", id: frId });
    return true;
  },
  removeFront(scId, frId) {
    const sc = this.get(scId);
    if (!sc) return false;
    const front = sc.fronts.find((f) => f && f.id === frId);
    if (!front) return false;
    if (sc.runtime && sc.runtime.frontPortents)
      for (const d of front.dangers || []) delete sc.runtime.frontPortents[d.id];
    sc.fronts = sc.fronts.filter((f) => f && f.id !== frId);
    this.save();
    this._emit({ scenarioId: scId, kind: "front", op: "remove", id: frId });
    return true;
  },
  addDanger(scId, frId, { impulse = "", impendingDoom = "" } = {}) {
    const sc = this.get(scId);
    const front = sc && sc.fronts.find((f) => f && f.id === frId);
    if (!front) return null;
    const danger = { id: this._uid("dg"), impulse: String(impulse || ""), impendingDoom: String(impendingDoom || ""), grimPortents: [] };
    front.dangers.push(danger);
    this.save();
    this._emit({ scenarioId: scId, kind: "front", op: "update", id: frId });
    return danger;
  },
  updateDanger(scId, frId, dgId, patch = {}) {
    const sc = this.get(scId);
    const front = sc && sc.fronts.find((f) => f && f.id === frId);
    const danger = front && front.dangers.find((d) => d && d.id === dgId);
    if (!danger) return false;
    Object.assign(danger, patch, { id: danger.id, grimPortents: danger.grimPortents });
    this.save();
    this._emit({ scenarioId: scId, kind: "front", op: "update", id: frId });
    return true;
  },
  removeDanger(scId, frId, dgId) {
    const sc = this.get(scId);
    const front = sc && sc.fronts.find((f) => f && f.id === frId);
    if (!front) return false;
    const before = front.dangers.length;
    front.dangers = front.dangers.filter((d) => d && d.id !== dgId);
    if (front.dangers.length === before) return false;
    if (sc.runtime && sc.runtime.frontPortents) delete sc.runtime.frontPortents[dgId];
    this.save();
    this._emit({ scenarioId: scId, kind: "front", op: "update", id: frId });
    return true;
  },
  addPortent(scId, frId, dgId, text = "") {
    return this._portentMutate(scId, frId, dgId, (p) => p.push(String(text || "")));
  },
  updatePortent(scId, frId, dgId, index, text) {
    return this._portentMutate(scId, frId, dgId, (p) => { if (index >= 0 && index < p.length) p[index] = String(text || ""); });
  },
  removePortent(scId, frId, dgId, index) {
    return this._portentMutate(scId, frId, dgId, (p) => { if (index >= 0 && index < p.length) p.splice(index, 1); });
  },
  _portentMutate(scId, frId, dgId, fn) {
    const sc = this.get(scId);
    const front = sc && sc.fronts.find((f) => f && f.id === frId);
    const danger = front && front.dangers.find((d) => d && d.id === dgId);
    if (!danger) return false;
    fn(danger.grimPortents);
    this.save();
    this._emit({ scenarioId: scId, kind: "front", op: "update", id: frId });
    return true;
  },
  /** AVANCÉE des présages en partie (runtime seul — Failsafe) : révèle les `n`
      premiers présages ordonnés d'un danger. */
  setFrontPortent(scId, dgId, count) {
    const sc = this.get(scId);
    if (!sc) return false;
    let danger = null;
    for (const f of sc.fronts) { const d = (f.dangers || []).find((x) => x.id === dgId); if (d) { danger = d; break; } }
    if (!danger) return false;
    const n = Math.max(0, Math.min((danger.grimPortents || []).length, parseInt(count, 10) || 0));
    const rt = Object.assign({}, sc.runtime || {});
    rt.frontPortents = Object.assign({}, rt.frontPortents || {});
    rt.frontPortents[dgId] = n;
    sc.runtime = rt;
    this.save();
    this._emit({ scenarioId: scId, kind: "runtime", op: "patch", id: scId });
    return true;
  },
  frontPortent(sc, dgId) {
    const n = sc && sc.runtime && sc.runtime.frontPortents && sc.runtime.frontPortents[dgId];
    return n != null ? n : 0;
  },

  /* ---- Runtime : état de PARTIE, strictement séparé de l'édition (Failsafe) ----
     N'écrit QUE `runtime`. Aucun mutateur d'édition n'écrit `runtime` :
     une séance en cours ne peut donc pas corrompre la prep. */
  patchRuntime(scId, partial = {}) {
    const sc = this.get(scId);
    if (!sc) return false;
    const prev = sc.runtime || {};
    const rt = Object.assign({}, prev, partial || {});
    // Fil « chemin parcouru » : dès qu'on POSE une étape courante (bifurcation au
    // cockpit), on l'ajoute au chemin visité (runtime seul, Failsafe). Le passé
    // est linéaire par construction — la route effectivement empruntée.
    if (partial && partial.currentSceneId)
      rt.visitedIds = this._pushVisit(prev.visitedIds, partial.currentSceneId);
    sc.runtime = rt;
    this.save();
    this._emit({ scenarioId: scId, kind: "runtime", op: "patch", id: scId });
    return true;
  },
  /** Remet des champs de partie tels qu'ils étaient (annulation). Ni fil de
      visite ni effet de seuil : ils font partie de ce qu'on remet.
      `undefined` = le champ n'existait pas. */
  remettreRuntime(scId, champs) {
    const sc = this.get(scId);
    if (!sc) return false;
    const rt = Object.assign({}, sc.runtime || {});
    for (const [k, v] of Object.entries(champs)) {
      if (v === undefined) delete rt[k];
      else rt[k] = v;
    }
    sc.runtime = Object.keys(rt).length ? rt : null;
    this.save();
    this._emit({ scenarioId: scId, kind: "runtime", op: "patch", id: scId });
    return true;
  },
  /** Ajoute `nodeId` au chemin parcouru sans doublon consécutif (aller-retour
      A→A ignoré), borné à 64 (une trame de séance n'en approche jamais). */
  _pushVisit(list, nodeId) {
    const out = Array.isArray(list) ? list.slice() : [];
    if (out[out.length - 1] !== nodeId) out.push(nodeId);
    return out.length > 64 ? out.slice(out.length - 64) : out;
  },
  /** Revient à l'étape précédente du chemin parcouru : DÉPILE au lieu de poser
      (`patchRuntime` empilerait, et le fil grossirait A›B›A au lieu de revenir
      à A). Le retour d'un mé-tap ne doit pas laisser de trace dans le passé
      joué. Ne touche que `runtime`, et rien d'autre du runtime que le fil et
      l'étape courante : horloges, présages et sorties fermées survivent — on
      revient sur ses pas, on ne rembobine pas la séance. `false` quand il n'y a
      pas d'avant (le cockpit n'affiche alors pas le geste). */
  stepBack(scId) {
    const sc = this.get(scId);
    const path = this.visited(sc);
    if (path.length < 2) return false;
    const out = path.slice(0, -1);
    sc.runtime = Object.assign({}, sc.runtime, {
      visitedIds: out,
      currentSceneId: out[out.length - 1],
    });
    this.save();
    this._emit({ scenarioId: scId, kind: "runtime", op: "patch", id: scId });
    return true;
  },
  /** Le chemin parcouru en partie (runtime) — ordonné, linéaire par construction. */
  visited(sc) {
    return sc && sc.runtime && Array.isArray(sc.runtime.visitedIds) ? sc.runtime.visitedIds : [];
  },
  /** Remet la trame « jamais jouée » : efface le chemin parcouru et l'étape
      courante d'un seul coup.

      ⚠ AUCUN APPELANT, ET C'EST DÉLIBÉRÉ — même statut que `purgeEntities` en
      son temps : la méthode est prête, la surface ne l'est pas. Lui en donner
      une supposerait tranché ce que le modèle ne dit pas encore, à savoir ce
      qu'est un run TERMINÉ (un dossier `kind:"run"` n'a pas d'état de fin ;
      rien ne le fermait). Rejouer une trame, la remettre à
      zéro pour une autre table, ou la clore : trois gestes différents qui
      passeraient tous par ici, et on ne sait pas encore lequel le MJ veut.
      Ne pas câbler avant cette décision — et ne pas supprimer non plus : le
      verbe est juste, c'est sa place dans le parcours qui manque. */
  clearRuntime(scId) {
    const sc = this.get(scId);
    if (!sc) return false;
    sc.runtime = null;
    this.save();
    this._emit({ scenarioId: scId, kind: "runtime", op: "clear", id: scId });
    return true;
  },

  /* ---- Intégrité EXTERNE (entités supprimées) ----
     CÂBLÉE depuis S1 : `collection.js` l'appelle aux deux chemins de
     suppression, aux côtés de `RelationsStore.purgeEntities` et de
     `FactionStore.purgeEntities`. Calqué FactionStore : renvoie les retraits
     pour l'undo. (Ce commentaire annonçait encore un câblage « différé à S1 »
     bien après que S1 fut livré — corrigé le 2026-07-31.) */
  purgeEntities(ids) {
    const set = ids instanceof Set ? ids : new Set(ids);
    const removed = [];
    let changed = false;
    for (const sc of this._scenarios) {
      if (!sc || !Array.isArray(sc.sceneNodes)) continue;
      for (const n of sc.sceneNodes) {
        if (!n || !Array.isArray(n.castIds) || !n.castIds.length) continue;
        const kept = [];
        for (const eid of n.castIds) {
          if (set.has(eid)) {
            removed.push({ scenarioId: sc.id, sceneNodeId: n.id, entityId: eid });
            changed = true;
          } else kept.push(eid);
        }
        if (kept.length !== n.castIds.length) n.castIds = kept;
      }
    }
    if (changed) this.save();
    return removed;
  },
  /** Réinsère des appartenances de cast retirées (undo de suppression d'entité).
      Idempotent : ignore un cast déjà présent, un nœud ou un scénario disparu. */
  addMemberships(list) {
    if (!Array.isArray(list) || !list.length) return;
    let changed = false;
    for (const { scenarioId, sceneNodeId, entityId } of list) {
      const sc = this.get(scenarioId);
      const n = sc && sc.sceneNodes.find((x) => x && x.id === sceneNodeId);
      if (n && Array.isArray(n.castIds) && !n.castIds.includes(entityId)) {
        n.castIds.push(entityId);
        changed = true;
      }
    }
    if (changed) this.save();
  },
};

// Pont couche 1 (voir PLANS/PLAN_MODULES_ES.md) : global classique tant que
// les couches hautes n'ont pas basculé en `import`.
window.ScenarioStore = ScenarioStore;
