"use strict";

/* ============================================================
   DOSSIERS — registre transverse de regroupement narratif
   ------------------------------------------------------------
   Un dossier (« Run 1 ») regroupe du contenu de PLUSIEURS
   collections à la fois (PNJ + contacts + serveurs). Ce module
   ne détient QUE la structure : un arbre plat à parentId.

       [{ id, name, parentId, kind? }]

   parentId = null  → dossier de premier niveau
   parentId = <id>  → sous-groupe libre d'un dossier
   kind             → type optionnel dans la hiérarchie de campagne :
                      "campaign" | "run" | absent (non typé, historique)

   Les sections par type (PNJ / Contacts / Serveurs) ne sont pas
   stockées : elles se dérivent du type d'entité au rendu.

   L'APPARTENANCE des entités reste, elle, portée par chaque
   collection (Collection.data.groups keyé par id de dossier) —
   ce module ne duplique pas le stockage des membres, il n'expose
   que le référentiel des clés et sa hiérarchie. Feuille : ses
   seules dépendances sortantes sont Storage et Utils.
   ============================================================ */
import { Storage } from "../../core/storage.js";
import { Utils } from "../../core/utils.js";

export const Dossiers = {
  _key: "dossiers",
  _tree: [],

  /* ---- Persistance (par édition, via Storage) ---- */
  load() {
    this._tree = Storage.get(this._key, []);
    return this._tree;
  },
  save() {
    Storage.set(this._key, this._tree);
  },

  /* ---- Lecture ---- */
  list() {
    return this._tree;
  },
  /** Dossiers de premier niveau (parentId null). */
  roots() {
    return this._tree.filter((d) => d.parentId == null);
  },
  /** Sous-groupes directs d'un dossier. */
  children(parentId) {
    return this._tree.filter((d) => d.parentId === parentId);
  },
  /** Runs (kind:"run") enfants directs d'une campagne (VIS-16). */
  runsOf(campaignId) {
    return this.children(campaignId).filter((d) => d.kind === "run");
  },
  /** Scènes (kind:"scene") enfants directs d'un run (VIS-16). La scène est la
      cellule de jeu : ses participants et outils s'y rattachent par référence,
      son état de jeu vit dans l'Encounter (jamais recopié sur les Actifs). */
  scenesOf(runId) {
    return this.children(runId).filter((d) => d.kind === "scene");
  },
  /** La COTE d'un run ou d'une scène, comme on la lirait sur un dossier :
      « R2 » (deuxième run de sa campagne), « R2 · S1 » (sa première scène).
      Calculée du rang parmi les nœuds de même parent, jamais stockée : supprimer
      un run décale donc les suivants. Tant que c'est vrai, la cote s'AFFICHE
      mais ne s'écrit pas (ni notes, ni journal). Rend `{ text, title }`, ou
      `null` pour un nœud qui n'est ni run ni scène de run. */
  coteOf(id) {
    const node = this.get(id);
    if (!node) return null;
    const rang = (n) =>
      this._tree.filter((d) => d.parentId === n.parentId && d.kind === n.kind).indexOf(n) + 1;
    if (node.kind === "run") {
      const r = rang(node);
      return { text: `R${r}`, title: `Run ${r}` };
    }
    const run = node.kind === "scene" ? this.get(node.parentId) : null;
    if (!run || run.kind !== "run") return null;
    const r = rang(run);
    const s = rang(node);
    return { text: `R${r} · S${s}`, title: `Run ${r}, scène ${s}` };
  },
  /** Le RUN qui porte un nœud : lui-même s'il est un run, sinon le premier
      ancêtre `kind:"run"` — une scène de niveau scène joue DANS son run, un
      sous-dossier de run range POUR son run. `null` hors de tout run. Source
      unique pour Jouer (`_currentRunId`) et le tracker (`sceneStatus`) : une
      scène vivante rend son run vivant, quel que soit le niveau où elle est
      keyée. Borné (garde) comme `App.context.trail`. */
  runOf(id) {
    let node = this.get(id);
    let guard = 0;
    while (node && guard++ < 50) {
      if (node.kind === "run") return node.id;
      node = node.parentId != null ? this.get(node.parentId) : null;
    }
    return null;
  },

  /* ---- Arêtes de succession → (VIS-16 étape 4 : « enchaîner »).
     La MÊME grammaire aux 3 échelles (scène→scène, run→run, campagne→campagne).
     On ne pose ici que le champ `node.next` (ids) + sa lecture/mutation ;
     l'ÉDITION visuelle des arêtes (glisser pour lier) est portée par VIS-15. */
  /** Successeurs directs d'un nœud : nœuds existants pointés par `node.next`. */
  successorsOf(id) {
    const node = this.get(id);
    const ids = node && Array.isArray(node.next) ? node.next : [];
    return ids.map((i) => this.get(i)).filter(Boolean);
  },
  /** Ajoute une arête `from → to` (additif, idempotent ; refuse la boucle
      immédiate et une cible inexistante). */
  linkNext(fromId, toId) {
    const node = this.get(fromId);
    if (!node || fromId === toId || !this.has(toId)) return false;
    node.next = Array.isArray(node.next) ? node.next : [];
    if (!node.next.includes(toId)) {
      node.next.push(toId);
      this.save();
    }
    return true;
  },
  /** Retire l'arête `from → to` (et son habillage `nextKind`, s'il y en a un). */
  unlinkNext(fromId, toId) {
    const node = this.get(fromId);
    if (!node || !Array.isArray(node.next)) return false;
    const i = node.next.indexOf(toId);
    if (i >= 0) {
      node.next.splice(i, 1);
      if (node.nextKind) delete node.nextKind[toId];
      this.save();
    }
    return true;
  },
  /** VIS-15 B3 — type de l'arête `next` (libre/conditionnelle/evenement),
      keyé par id CIBLE sur le nœud source. Additif, séparé de `next` (la
      vérité de la liaison) : n'habille que son style. Refuse une arête qui
      n'existe pas (on type un lien posé, jamais un lien fantôme). */
  setNextKind(fromId, toId, kind) {
    const node = this.get(fromId);
    if (!node || !Array.isArray(node.next) || !node.next.includes(toId)) return false;
    node.nextKind = node.nextKind || {};
    if (kind && kind !== "libre") node.nextKind[toId] = kind;
    else delete node.nextKind[toId];
    this.save();
    return true;
  },
  /** Type de l'arête `from → to` ; "libre" par défaut (absent = libre). */
  nextKindOf(fromId, toId) {
    const node = this.get(fromId);
    return (node && node.nextKind && node.nextKind[toId]) || "libre";
  },

  /* ---- Casting → `node.convokes` (A4 · VISION_MONDE_ET_JEU §3.4).
     Le nœud de jeu (run/scène) CONVOQUE des acteurs du Monde par RÉFÉRENCE,
     jamais par possession : `convokes = [{ ref:"entity"|"faction", id }]`.
     Convoquer une Faction = convoquer son roster vivant (résolu à la lecture
     par `DossierBar.convenedIds` via `FactionStore`), donc éditer la Faction
     met à jour tous les runs qui la convoquent. Même grammaire que `next` :
     on ne pose ici que le champ + sa lecture/mutation. */
  /** Refs convoquées par un nœud (tableau brut, jamais null). */
  convokesOf(id) {
    const node = this.get(id);
    return node && Array.isArray(node.convokes) ? node.convokes : [];
  },
  /** Convoque un acteur (`ref`="entity"|"faction") sur un nœud. Additif,
      idempotent ; refuse une ref inconnue ou un nœud inexistant. */
  convoke(nodeId, ref, refId) {
    const node = this.get(nodeId);
    if (!node || !refId || (ref !== "entity" && ref !== "faction")) return false;
    node.convokes = Array.isArray(node.convokes) ? node.convokes : [];
    if (node.convokes.some((c) => c && c.ref === ref && c.id === refId)) return false;
    node.convokes.push({ ref, id: refId });
    this.save();
    return true;
  },
  /** Retire une convocation. */
  unconvoke(nodeId, ref, refId) {
    const node = this.get(nodeId);
    if (!node || !Array.isArray(node.convokes)) return false;
    const i = node.convokes.findIndex((c) => c && c.ref === ref && c.id === refId);
    if (i < 0) return false;
    node.convokes.splice(i, 1);
    this.save();
    return true;
  },
  /** Intégrité (Failsafe §3.1) : purge les convocations d'entités supprimées
      sur TOUS les nœuds. Renvoie les retraits `{nodeId, ref, id}` pour un
      éventuel undo (comme RelationsStore/FactionStore rendent leurs purges). */
  purgeConvokedEntities(ids) {
    const set = ids instanceof Set ? ids : new Set(ids);
    return this._purgeConvokes((c) => c.ref === "entity" && set.has(c.id));
  },
  /** Intégrité : purge les convocations d'une Faction disparue (l'appelant de
      `FactionStore.remove` l'invoque, cf. §3.1 « la ref pend sur trois renvois »). */
  purgeConvokedFaction(factionId) {
    if (!factionId) return [];
    return this._purgeConvokes((c) => c.ref === "faction" && c.id === factionId);
  },
  /** Retire de tous les nœuds les convocations vérifiant `pred`. Renvoie les
      retraits `{nodeId, ref, id}` (undo). Facteur commun des deux purges. */
  _purgeConvokes(pred) {
    const removed = [];
    let changed = false;
    for (const node of this._tree) {
      if (!node || !Array.isArray(node.convokes)) continue;
      const kept = node.convokes.filter((c) => {
        if (c && pred(c)) {
          removed.push({ nodeId: node.id, ref: c.ref, id: c.id });
          return false;
        }
        return true;
      });
      if (kept.length !== node.convokes.length) {
        node.convokes = kept;
        changed = true;
      }
    }
    if (changed) this.save();
    return removed;
  },
  /** Réinsère des convocations retirées (undo de suppression). Idempotent. */
  addConvokes(list) {
    if (!Array.isArray(list) || !list.length) return;
    let changed = false;
    for (const { nodeId, ref, id } of list) {
      const node = this.get(nodeId);
      if (!node) continue;
      node.convokes = Array.isArray(node.convokes) ? node.convokes : [];
      if (!node.convokes.some((c) => c && c.ref === ref && c.id === id)) {
        node.convokes.push({ ref, id });
        changed = true;
      }
    }
    if (changed) this.save();
  },

  /** VIS-16 étape 5 — duplique un sous-arbre (campagne ⊃ runs ⊃ scènes) avec de
      NOUVEAUX ids : une nouvelle prépa autonome pour jouer avec une autre équipe.
      Copie la structure ET les champs (dont les liaisons d'outils par ref et
      `next`, ce dernier remappé À L'INTÉRIEUR du sous-arbre ; les liens sortants
      sont abandonnés). **Les Actifs ne sont PAS dupliqués** — le re-pointage de
      l'appartenance (keyée par id) est fait par l'appelant via `idMap`. L'état de
      jeu (Encounter) n'est jamais copié : la partie repart vierge.
      `sauf` : nœuds à ne pas copier (des feuilles) ; `convoque(id)` : cette
      entité suit-elle la copie ? Les deux se décident chez l'appelant.
      Renvoie `{ rootId, idMap }` (idMap : ancien id → nouvel id). */
  duplicateSubtree(rootId, { newName, sauf = new Set(), convoque = () => true } = {}) {
    const root = this.get(rootId);
    if (!root) return null;
    // racine + descendants, dans l'ordre de l'arbre : les runs gardent leur rang
    const dans = this.descendantIds(rootId);
    const ids = this._tree.map((d) => d.id).filter((id) => dans.has(id) && !sauf.has(id));
    const idMap = {};
    for (const oldId of ids) idMap[oldId] = Utils.uid();
    const clones = ids.map((oldId) => {
      const src = this.get(oldId);
      const copy = { ...src, id: idMap[oldId] };
      delete copy.closedAt; // une nouvelle partie n'a encore rien joué
      copy.parentId =
        oldId === rootId
          ? src.parentId || null
          : idMap[src.parentId] || src.parentId;
      if (Array.isArray(src.next))
        copy.next = src.next.filter((n) => idMap[n]).map((n) => idMap[n]);
      // VIS-15 B3 : `nextKind` est keyé par id CIBLE — remappé comme `next`,
      // jamais partagé par référence avec la source (spread ci-dessus l'aliasait).
      if (src.nextKind) {
        const nk = {};
        for (const toId in src.nextKind) if (idMap[toId]) nk[idMap[toId]] = src.nextKind[toId];
        copy.nextKind = nk;
      }
      // A4/§5.4 : dupliquer copie les REFS de casting (le spread les partagerait
      // par référence — muter la copie muterait l'original). Les acteurs et les
      // Factions convoqués ne bougent pas : c'est une prépa parallèle qui pointe
      // le même Monde.
      if (Array.isArray(src.convokes))
        copy.convokes = src.convokes.filter((c) => c && (c.ref !== "entity" || convoque(c.id))).map((c) => ({ ...c }));
      return copy;
    });
    const newRoot = clones.find((c) => c.id === idMap[rootId]);
    if (newRoot)
      newRoot.name =
        newName && newName.trim() ? newName.trim() : `${newRoot.name} (copie)`;
    this._tree.push(...clones);
    this.save();
    return { rootId: idMap[rootId], idMap };
  },
  get(id) {
    return this._tree.find((d) => d.id === id) || null;
  },
  nameOf(id) {
    const d = this.get(id);
    return d ? d.name : null;
  },
  /** Type de campagne d'un dossier : "campaign" | "run" | null (non typé). */
  kindOf(id) {
    const d = this.get(id);
    return (d && d.kind) || null;
  },
  has(id) {
    return this._tree.some((d) => d.id === id);
  },

  /* ---- CRUD ---- */
  /** `kind` (optionnel) type le dossier dans la hiérarchie de campagne :
      "campaign" (racine d'une chronique) | "run" (une mission) | null (non
      typé, comportement historique). Champ ADDITIF : un dossier sans `kind`
      reste valide, et le typage voyage tel quel dans les dossiers déjà
      synchronisés/fusionnés-par-id (aucune migration). */
  add(name, parentId = null, kind = null) {
    const clean = String(name || "").trim();
    if (!clean) return null;
    const node = { id: Utils.uid(), name: clean, parentId: parentId || null };
    if (kind) node.kind = kind;
    this._tree.push(node);
    this.save();
    return node;
  },

  rename(id, name) {
    const clean = String(name || "").trim();
    const node = this.get(id);
    if (!node || !clean) return false;
    node.name = clean;
    this.save();
    return true;
  },

  /** Type un dossier (ou le dé-type avec `null`). Additif, idempotent. */
  setKind(id, kind) {
    const node = this.get(id);
    if (!node) return false;
    if (kind) node.kind = kind;
    else delete node.kind;
    this.save();
    return true;
  },

  /** VIS-15 B3 — type de SCÈNE au sens flux (accroche/legwork/action/
      sociale/décision/retombée), additif sur un nœud `run`/`scène`. Un nœud
      sans `sceneType` se rend en rectangle neutre dans le mode Flux ; ce
      champ n'a aucun effet ailleurs (pas lu par le reste de l'app). */
  setSceneType(id, type) {
    const node = this.get(id);
    if (!node) return false;
    if (type) node.sceneType = type;
    else delete node.sceneType;
    this.save();
    return true;
  },

  /** Clôture d'un run — le seul état de FIN de la timeline Campagne › Run ›
      Scène. Jusqu'ici un run s'ouvrait (`RunGen.toDossier`) et rien ne le
      fermait : le débrief RACONTAIT la fin sans la MARQUER, donc l'index
      montrait à jamais des runs joués il y a six mois comme s'ils étaient en
      cours.

      Arbitrage utilisateur (2026-07-31) : **c'est le débrief qui clôt** —
      aucun geste neuf à apprendre, et le MJ le fait déjà au bon moment
      (`Debrief._apply`). Voir `PLANS/DESIGN_VERBES_SCENE_CLOTURE.md` § 5.

      Champ ADDITIF `closedAt` (ISO), comme `sceneType` ou `chase: null` : un
      dossier écrit avant ce jour le lit `undefined`, ce que `isClosed` traite
      comme ouvert — aucune migration, pas de `SCHEMA_VERSION` à bouger.

      RÉVERSIBLE par construction : clore n'est pas détruire (on peut
      débriefer trop tôt, ou rouvrir une affaire). `closeRun(id, false)`
      rouvre en SUPPRIMANT le champ, jamais en posant un faux. */
  closeRun(id, closed = true) {
    const node = this.get(id);
    if (!node || node.kind !== "run") return false;
    if (closed) node.closedAt = new Date().toISOString();
    else delete node.closedAt;
    this.save();
    return true;
  },

  /** Un run est-il clos ? Faux pour tout ce qui n'est pas un run clos —
      campagne, scène, dossier de rangement, run encore ouvert. */
  isClosed(id) {
    const node = this.get(id);
    return !!(node && node.kind === "run" && node.closedAt);
  },

  /** Déplace un nœud sous un nouveau parent (null = racine). Refuse un
      cycle (se replacer sous soi-même ou l'un de ses descendants). */
  move(id, newParentId) {
    const node = this.get(id);
    if (!node) return false;
    if (id === newParentId) return false;
    if (newParentId && this.descendantIds(id).has(newParentId)) return false;
    node.parentId = newParentId || null;
    this.save();
    return true;
  },

  /** Ce que `remove(id)` va emporter : les nœuds à leur rang, et les
      enchaînements des autres nœuds qui y menaient. À rendre à `remettre`. */
  photo(id) {
    const partent = this.descendantIds(id);
    return {
      noeuds: this._tree.map((noeud, rang) => ({ noeud, rang })).filter(({ noeud }) => partent.has(noeud.id)),
      suites: this._tree
        .filter((d) => !partent.has(d.id) && (d.next || []).some((n) => partent.has(n)))
        .map((d) => ({ id: d.id, next: [...d.next], nextKind: { ...d.nextKind } })),
    };
  },
  remettre({ noeuds, suites }) {
    for (const { noeud, rang } of noeuds)
      if (!this.has(noeud.id)) this._tree.splice(Math.min(rang, this._tree.length), 0, noeud);
    // Le parent a pu partir entre-temps : à la racine plutôt qu'introuvable.
    for (const { noeud } of noeuds) if (noeud.parentId && !this.has(noeud.parentId)) noeud.parentId = null;
    for (const { id, next, nextKind } of suites) {
      const d = this.get(id);
      if (!d) continue;
      d.next = [...new Set([...next.filter((n) => this.has(n)), ...(d.next || [])])];
      if (Object.keys(nextKind).length) d.nextKind = { ...nextKind, ...d.nextKind };
    }
    this.save();
  },

  /** Supprime un nœud ET tous ses descendants. Renvoie l'ensemble des ids
      retirés pour que l'appelant purge l'appartenance côté collections. */
  remove(id) {
    const doomed = this.descendantIds(id);
    this._tree = this._tree.filter((d) => !doomed.has(d.id));
    // Intégrité VIS-16 : purge les arêtes de succession pointant vers un nœud retiré.
    for (const d of this._tree) {
      if (Array.isArray(d.next)) d.next = d.next.filter((n) => !doomed.has(n));
      for (const n of Object.keys(d.nextKind || {})) if (doomed.has(n)) delete d.nextKind[n];
    }
    this.save();
    return doomed;
  },

  /** La racine de l'arbre où vit `id` : c'est elle qui porte la mémoire de
      campagne (contacts grillés, faveurs). */
  rootOf(id) {
    let node = this.get(id);
    for (let i = 0; node && node.parentId && i < 50; i++) node = this.get(node.parentId);
    return node ? node.id : id;
  },

  /** Tous les nœuds, à plat (lecture). */
  all() {
    return this._tree;
  },

  /** id + tous ses descendants (parcours en profondeur). */
  descendantIds(id) {
    const out = new Set([id]);
    const walk = (pid) => {
      for (const child of this._tree.filter((d) => d.parentId === pid)) {
        if (!out.has(child.id)) {
          out.add(child.id);
          walk(child.id);
        }
      }
    };
    walk(id);
    return out;
  },

  /* ---- Migration des groupes historiques ----
     Transforme les groupes nommés, jusqu'ici cloisonnés par collection,
     en dossiers transverses. Les noms IDENTIQUES entre collections sont
     fusionnés en un seul dossier (« Run 1 » PNJ + « Run 1 » contacts →
     un dossier unique). Fonction PURE : ne touche ni Storage ni les
     collections ; elle renvoie de quoi appliquer la bascule.

     @param  byCollection { <collKey>: { <groupName>: [ids] } }
     @return { nodes, keyMap } où
       nodes  = arbre de dossiers à premier niveau
       keyMap = { <collKey>: { <groupName>: <dossierId> } } pour remapper
                les clés d'appartenance de chaque collection. */
  planMigration(byCollection) {
    const nameToId = {};
    const nodes = [];
    const keyMap = {};
    for (const [col, groups] of Object.entries(byCollection || {})) {
      keyMap[col] = {};
      for (const name of Object.keys(groups || {})) {
        if (name === "all") continue; // clé réservée, jamais un groupe réel
        let id = nameToId[name];
        if (!id) {
          id = Utils.uid();
          nameToId[name] = id;
          nodes.push({ id, name, parentId: null });
        }
        keyMap[col][name] = id;
      }
    }
    return { nodes, keyMap };
  },
};

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.Dossiers = Dossiers;
