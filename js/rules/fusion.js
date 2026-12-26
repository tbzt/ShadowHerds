"use strict";

/* ============================================================
   FUSION — réunir deux versions des données d'une édition.
   ------------------------------------------------------------
   Pur : reçoit deux paquets `{ clé: valeur }`, n'écrit rien. Ce qui n'existe que
   d'un côté s'ajoute ; ce qui s'additionne (carnets, membres, convocations) est
   réuni ; ce qui DIFFÈRE est nommé (`ecarts`) et tranché par le meneur
   (`choix` : Set des écarts où l'autre version l'emporte). Sans choix, celle
   d'ici reste.
   ============================================================ */
import { Savoir } from "./savoir.js";

const LISTES = {
  characters_all: "PJ",
  shadows_all: "PNJ",
  contacts_all: "Contact",
  servers_all: "Serveur",
  dossiers: "Dossier",
  scenarios: "Schéma",
  gen_runs: "Job",
  entity_factions: "Faction",
  campaign_projects: "Projet",
  campaign_events: "Événement",
  places: "Lieu",
  scenario_templates: "Modèle de scènes",
  entity_relations: "Lien",
};
const NOEUDS = { campaign: "Campagne", run: "Run", scene: "Scène" };
/** Champs qui s'additionnent : jamais un désaccord. */
const UNIS = { dossiers: ["convokes", "next"], entity_factions: ["members"] };
/** Ce qui rattache à un dossier. Un run supprimé ici et revenu de l'autre côté
    retrouve son job et ses scènes, que la suppression avait déliés. */
const ATTACHES = { gen_runs: ["dossierId", "dossierName"], scenarios: ["runId"], places: ["campaignId"] };
/** Dates techniques : deux versions qui ne diffèrent que par là sont égales. */
const TUS = ["creeLe", "rangeeLe"];
/** Ce qui a bougé, dit au meneur. Le reste se regroupe sous « réglages ». */
const CHAMPS = {
  name: "nom", nom: "nom", title: "titre", player: "joueur", notes: "notes", note: "notes", texte: "texte",
  physFilled: "blessures", stunFilled: "blessures", monitors: "blessures", states: "états", etats: "états",
  equip: "équipement", augs: "implants", skills: "compétences", attrs: "attributs", spells: "sorts", powers: "pouvoirs",
  traits: "traits", tags: "étiquettes", portrait: "portrait", loyalty: "loyauté", connection: "influence", weight: "avis ou loyauté",
  runtime: "avancée de la partie", sceneNodes: "scènes", clues: "indices", infoNodes: "indices", clocks: "comptes à rebours", fronts: "opposition",
  closedAt: "terminé ou non", parentId: "rangement", but: "but", etapes: "étapes", fait: "avancée", avis: "avis", destin: "sort",
  combatants: "présents", round: "round", faits: "faits marquants",
  cache: "ce qu'il cache",
};

/** Le même contenu donne le même texte, quel que soit l'ordre des champs. */
const texte = (v) =>
  JSON.stringify(v, (k, x) =>
    TUS.includes(k)
      ? undefined
      : x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.keys(x).sort().map((c) => [c, x[c]]))
        : x,
  );
const sans = (o, champs) => Object.fromEntries(Object.entries(o).filter(([k]) => !champs.includes(k)));
const cleDe = (x) => (x && typeof x === "object" ? JSON.stringify(x) : x);
const union = (a, b) => [...new Map([...(a || []), ...(b || [])].map((x) => [cleDe(x), x])).values()];
/** Deux appareils ont pu créer le même lien, chacun avec son id. */
const memeLien = (a, b) => a.from === b.from && a.to === b.to && a.type === b.type;
/** Deux « qui le sait » se réunissent d'eux-mêmes, sauf deux secrets rédigés
    autrement : cela, le meneur tranche. */
const estSavoir = (x) => x.type === Savoir.TYPE;

export const Fusion = {
  /** `[{ cle, id, sorte, nom, diffs: [mot] }]` : ce que les deux ont changé. */
  ecarts(ici, autre) {
    const out = [];
    const nommer = this._noms(ici, autre);
    for (const [cle, sorte] of Object.entries(LISTES)) {
      const la = Array.isArray(ici[cle]) ? ici[cle] : [];
      const parId = new Map(la.map((x) => [x && x.id, x]));
      for (const x of Array.isArray(autre[cle]) ? autre[cle] : []) {
        if (!x || x.kind === "regle") continue; // « Réglé » n'a rien à lire
        const y = parId.get(x.id) || (cle === "entity_relations" && la.find((z) => z && memeLien(x, z)));
        if (!y) continue;
        if (estSavoir(x) && (!x.cache || !y.cache || x.cache === y.cache)) continue;
        const tus = [...(UNIS[cle] || []), ...(cle === "entity_relations" ? ["id"] : [])];
        const [a, b] = [sans(this._rattacher(cle, y, x, ici, autre), tus), sans(x, tus)];
        if (texte(a) === texte(b)) continue;
        out.push({ cle, id: y.id, sorte: (cle === "dossiers" && NOEUDS[y.kind]) || sorte, nom: nommer(cle, y, x), diffs: this._diffs(a, b) });
      }
    }
    const scenes = ici.encounter_by_dossier || {};
    for (const [id, b] of Object.entries(autre.encounter_by_dossier || {}))
      if (scenes[id] && texte(scenes[id]) !== texte(b))
        out.push({ cle: "encounter_by_dossier", id, sorte: "Scène rangée", nom: nommer("dossier", { id }), diffs: this._diffs(scenes[id], b) });
    const [v, w] = [ici.encounter_current, autre.encounter_current];
    if (this._peuplee(v) && this._peuplee(w) && texte(v) !== texte(w))
      out.push({ cle: "encounter_current", id: "", sorte: "Scène en cours", nom: "", diffs: this._diffs(v, w) });
    return out;
  },
  _rattacher(cle, y, x, ici, autre) {
    const [lien, ...suite] = ATTACHES[cle] || [];
    const la = (p) => (Array.isArray(p.dossiers) ? p.dossiers : []).some((d) => d && d.id === x[lien]);
    if (!lien || y[lien] || !x[lien] || la(ici) || !la(autre)) return y;
    return { ...y, ...Object.fromEntries([lien, ...suite].map((c) => [c, x[c]])) };
  },
  _peuplee: (s) => !!(s && Array.isArray(s.combatants) && s.combatants.length),
  _diffs(a, b) {
    const mots = new Set();
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (texte(a[k]) !== texte(b[k])) mots.add(CHAMPS[k] || "réglages");
    const l = [...mots].filter((m) => m !== "réglages");
    return l.length ? l.slice(0, 4) : ["réglages"];
  },
  _noms(ici, autre) {
    const noms = new Map();
    for (const src of [autre, ici])
      for (const cle of Object.keys(LISTES))
        for (const x of Array.isArray(src[cle]) ? src[cle] : []) if (x && x.id) noms.set(x.id, this._nom(x));
    return (cle, y, x) => {
      if (cle === "entity_relations") return [y.from, y.to].map((id) => noms.get(id)).filter(Boolean).join(" et ") || "Sans nom";
      const a = noms.get(y.id) || "Sans nom";
      const b = x && this._nom(x);
      return b && b !== a ? `${a} / ${b}` : a;
    };
  },
  _nom(x) {
    const t = x.name || x.nom || x.title || x.label || x.but || x.type || x.texte || x.cle || "Sans nom";
    return t.length > 70 ? t.slice(0, 70).trimEnd() + "…" : t;
  },
  cleEcart: (e) => `${e.cle}:${e.id}`,

  /** Rend les clés à écrire, réunies. `ici` n'est pas modifié. */
  unir(ici, autre, choix = new Set()) {
    const out = {};
    const prend = (cle, id) => choix.has(`${cle}:${id}`);
    for (const cle of Object.keys(LISTES)) {
      if (!Array.isArray(autre[cle])) continue;
      const l = Array.isArray(ici[cle]) ? [...ici[cle]] : [];
      const rang = new Map(l.map((x, i) => [x && x.id, i]));
      for (const x of autre[cle]) {
        if (!x) continue;
        let i = rang.has(x.id) ? rang.get(x.id) : -1;
        if (i < 0 && cle === "entity_relations") i = l.findIndex((y) => y && memeLien(x, y));
        if (i < 0) {
          rang.set(x.id, l.length);
          l.push(x);
          continue;
        }
        const y = this._rattacher(cle, l[i], x, ici, autre);
        const autreGagne = prend(cle, y.id);
        let garde = autreGagne ? { ...x, id: y.id } : { ...y };
        if (cle === "entity_relations" && estSavoir(x)) garde = Savoir.unir(garde, autreGagne ? y : x);
        for (const c of UNIS[cle] || []) if (x[c] || y[c]) garde[c] = union(y[c], x[c]);
        l[i] = garde;
      }
      out[cle] = l;
    }
    if (autre.encounter_by_dossier) {
      const m = { ...(ici.encounter_by_dossier || {}) };
      for (const [id, b] of Object.entries(autre.encounter_by_dossier)) if (!m[id] || prend("encounter_by_dossier", id)) m[id] = b;
      out.encounter_by_dossier = m;
    }
    if (autre.notebooks && autre.notebooks.entries) {
      const n = ici.notebooks && ici.notebooks.entries ? ici.notebooks : { version: 1, entries: {} };
      const entries = { ...n.entries };
      for (const [id, doc] of Object.entries(autre.notebooks.entries)) entries[id] = this.carnets(entries[id] || "", doc || "");
      out.notebooks = { ...n, entries };
    }
    // La scène en cours est un état unique : celle d'ici n'est remplacée que
    // vide, ou sur demande.
    if (autre.encounter_current && (!this._peuplee(ici.encounter_current) || prend("encounter_current", ""))) out.encounter_current = autre.encounter_current;
    return out;
  },

  /** Deux textes, l'un sous l'autre. Ce qu'ils ont en commun, au début et à la
      fin, n'est écrit qu'une fois ; si l'un contient déjà l'autre, il suffit
      (refaire la même fusion ne répète rien). */
  carnets(a, b) {
    const contient = (grand, petit) => {
      let i = 0;
      for (const ligne of grand) if (i < petit.length && ligne === petit[i]) i++;
      return i === petit.length;
    };
    const [x, y] = [a.trimEnd().split("\n"), b.trimEnd().split("\n")];
    if (!b.trim() || contient(x, y)) return a;
    if (!a.trim() || contient(y, x)) return b;
    let d = 0;
    while (d < x.length && d < y.length && x[d] === y[d]) d++;
    let f = 0;
    while (f < x.length - d && f < y.length - d && x[x.length - 1 - f] === y[y.length - 1 - f]) f++;
    const fin = f ? x.slice(-f) : [];
    return [...x.slice(0, d), ...x.slice(d, x.length - f), "", "*Autre version :*", ...y.slice(d, y.length - f), ...fin].join("\n");
  },
};

// Pont couche 2 (voir PLANS/PLAN_MODULES_ES.md).
window.Fusion = Fusion;
