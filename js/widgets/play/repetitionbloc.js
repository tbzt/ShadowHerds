"use strict";

/* ============================================================
   RÉPÉTITION BLOC — « Et s'ils… » : six boutons, une réponse à la fois.
   ------------------------------------------------------------
   Le même bloc dans l'atelier, la Préparation et la marge de scène ; l'hôte
   donne le titre. Trois réponses sont écrites (`Affaire.suites`, ou le texte du
   MJ dans `trame.reponses`), trois sont calculées (`Repetition`). Un indice se
   répare d'un geste et « Annuler » le remet : tout passe par `ScenarioStore`.

   L'état (question ouverte, qui meurt) est une hypothèse : en mémoire, par
   trame, jamais enregistré. Il est le même d'un écran à l'autre.
   Réservé au MJ : ni briefing, ni écran joueurs.
   ============================================================ */
import { ScenarioStore } from "../../core/scenariostore.js";
import { Utils } from "../../core/utils.js";
import { Affaire } from "../../rules/affaire.js";
import { Bilan } from "../../rules/bilan.js";
import { Leviers } from "../../rules/leviers.js";
import { Repetition } from "../../rules/repetition.js";
import { Savoir } from "../../rules/savoir.js";
import { Dossiers } from "../journal/dossiers.js";
import { TrameBlocs } from "./trameblocs.js";

const esc = (s) => Utils.escHtml(s);
const NOMBRES = ["Aucun indice", "Un indice", "Deux indices", "Trois indices", "Quatre indices"];
const compte = (n) => NOMBRES[n] || `${n} indices`;
const coupe = (t, n = 60) => (t.length > n ? t.slice(0, n - 2).replace(/\s\S*$/, "") + "…" : t);
const ligne = (t) => `<p>${esc(t)}</p>`;
const mot = (t) => `<p class="rep-mot">${t}</p>`;

export const RepetitionBloc = {
  _etats: new Map(),
  _etat(id) {
    if (!this._etats.has(id)) this._etats.set(id, { q: null, morts: new Set() });
    return this._etats.get(id);
  },

  init() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest('[data-action^="rep-"]');
      const hote = el && el.closest("[data-repetition]");
      if (hote) this._geste(el, hote);
    });
    document.addEventListener("input", (e) => {
      const hote = e.target.matches(".rep-champ") && e.target.closest("[data-repetition]");
      if (hote) this._etat(hote.dataset.repetition).brouillon = e.target.value;
    });
  },

  /* ---- Réunir ---- */
  /** L'affaire dont cette trame est née, si le run la porte encore. */
  _affaire(sc) {
    const t = sc.templateOrigin === Affaire.MODELE.key && sc.runId && RunGen.forDossier(sc.runId)[0];
    return t && t.affaire ? t : null;
  },
  /** Ce que `Repetition` attend, lu à l'instant. `gens` : ceux qui comptent
      d'abord ; `autres` = combien, à la fin, ne donnent ni ne savent rien. */
  _lire(sc) {
    const topos = this._affaire(sc);
    const faits = sc.infoNodes || [];
    const portee = sc.runId ? Dossiers.descendantIds(Dossiers.rootOf(sc.runId)) : null;
    const roles = new Map(topos ? topos.affaire.gens.filter((g) => g.pnjId).map((g) => [g.pnjId, g.role]) : []);
    const clefs = [
      ...roles.keys(),
      ...(sc.clues || []).flatMap((c) => c.viaContactIds || []),
      ...faits.flatMap((f) => Savoir.deFait(f.id).map((a) => a.from)),
    ];
    const tous = [...new Set([...clefs, ...sc.sceneNodes.flatMap((n) => n.castIds || [])])];
    const siens = new Set(clefs);
    const gens = tous
      .map((id) => this._personne(id, faits, roles.get(id)))
      .filter(Boolean)
      .map((g) => ({ ...g, compte: siens.has(g.id) }));
    return {
      topos, gens,
      autres: gens.filter((g) => !g.compte).length,
      faits: faits.map((f) => ({ id: f.id, fact: f.fact || "(fait sans texte)", su: !!portee && !!Savoir.equipe(portee, f.id) })),
      indices: (sc.clues || []).map((c) => ({
        id: c.id, fait: c.toInfoNode, texte: c.description || "Indice à décrire",
        par: (c.viaContactIds || []).filter((id) => gens.some((g) => g.id === id)),
        trouve: ScenarioStore.isClueRevealed(sc, c.id),
        fragile: this._fragile(c, topos),
      })),
      ...(topos ? { genre: topos.objectif, ...Affaire.camps(topos) } : {}),
    };
  },
  _personne(id, faits, role) {
    const ou = PnjLookup.locate(id);
    if (!ou || !["pnj", "contact"].includes(ou.type)) return null;
    const pnj = PnjLookup.find(id);
    return {
      id, nom: ou.name, role,
      metier: pnj.archetype || pnj.profession || "",
      cede: Leviers.lire(pnj, "cede"),
      croit: faits.filter((f) => (Savoir.lire(id, f.id) || {}).etat === "croit").map((f) => f.id),
      parti: (Bilan.sort(pnj) || {}).key === "mort",
    };
  },
  /** Le feu l'emporte : posé quelque part, et pas dans le réseau. Un indice
      flottant n'est nulle part, donc à l'abri. */
  _fragile(c, topos) {
    if (!(c.anchorSceneNodes || []).length) return false;
    const i = topos && topos.affaire.indices.find((q) => (c.description || "").endsWith(q.texte));
    return !i || i.mode !== "pirater";
  },

  /* ---- Dessiner ---- */
  html(sc) {
    return `<div class="rep" data-repetition="${sc.id}">${this._corps(sc)}</div>`;
  },
  _corps(sc) {
    const st = this._etat(sc.id);
    const x = this._lire(sc);
    const q = Repetition.QUESTIONS.find((k) => k.cle === st.q);
    return `${st.avant && this._annulable(sc, st.avant) ? `<div class="cluster rep-annuler" role="status"><span>${esc(st.avant.dit)}</span><button type="button" class="btn-secondary btn-small" data-action="rep-annuler">Annuler</button></div>` : ""}
      <div class="rep-questions" role="group" aria-label="Et s'ils…">${Repetition.QUESTIONS.map(
        (k) => `<button type="button" class="rep-q" data-action="rep-question" data-cle="${k.cle}" aria-pressed="${k.cle === st.q}">${k.label}</button>`,
      ).join("")}</div>
      ${q ? `<div class="rep-reponse" aria-live="polite">${q.ecrite ? this._ecrite(sc, x, st) : this._calculee(x, st)}</div>` : ""}`;
  },

  _reponse(sc, x, cle) {
    const sienne = (sc.reponses || {})[cle];
    if (sienne) return sienne.split(/\n+/);
    const s = x.topos && Affaire.suites(x.topos);
    return s ? s[cle].map((t) => this._renommer(t, x.topos.affaire.gens)) : null;
  },
  /** Ces réponses se relisent du tirage : un PNJ renommé y prend son nom actuel. */
  _renommer(texte, gens) {
    for (const g of gens) {
      const nom = ((g.pnjId && PnjLookup.find(g.pnjId)) || {}).name;
      if (!nom || nom === g.nom) continue;
      const dernier = (n) => n.split(" ").at(-1);
      texte = texte.replaceAll(g.nom, () => nom).replaceAll(dernier(g.nom), () => dernier(nom));
    }
    return texte;
  },
  _ecrite(sc, x, st) {
    const r = this._reponse(sc, x, st.q);
    if (st.ed) {
      const texte = st.brouillon ?? (r || []).join("\n");
      return `<label class="rep-mot">Votre réponse
        <textarea class="rep-champ" rows="5">${esc(texte)}</textarea></label>
        <div class="cluster"><button type="button" class="btn-primary btn-small" data-action="rep-garder">Garder</button><button type="button" class="btn-secondary btn-small" data-action="rep-fermer">Fermer</button></div>`;
    }
    const bouton = (t) => `<div class="cluster"><button type="button" class="btn-secondary btn-small" data-action="rep-ecrire">${t}</button></div>`;
    if (!r) return ligne("Rien d'écrit pour ce run.") + bouton("Écrire une réponse");
    const sienne = !!(sc.reponses || {})[st.q];
    return (sienne ? r.map(ligne).join("") : `${ligne(r[0])}${mot("Ça repart")}${ligne(r[1])}`) + bouton("Réécrire");
  },

  _calculee(x, st) {
    if (st.q === "tuent" && !x.gens.length) return ligne("Aucun PNJ dans ce run.");
    const r = Repetition.calculer(x, st.q, st.morts);
    const nu = x.faits.length < 2;
    const tient = r.tient.length || r.parlent.length
      ? mot("Tient") +
        r.tient.map((e) => ligne(nu ? `${compte(e.reste)} ${e.reste > 1 ? "mènent" : "mène"} encore à la vérité.` : `« ${coupe(e.fait.fact, 90)} » : ${compte(e.reste).toLowerCase()}.`)).join("") +
        (st.q === "brulent" && r.parlent.length ? ligne(`Peuvent encore parler : ${r.parlent.map((g) => g.nom).join(", ")}.`) : "")
      : "";
    const casse = r.perdus.length || r.suites.length || r.indices.length
      ? mot("Casse") +
        r.perdus.map((e) => `<p><b>${esc(nu ? "L'équipe ne peut plus découvrir l'intrigue." : `« ${coupe(e.fait.fact, 90)} » : plus aucun indice.`)}</b></p>`).join("") +
        r.suites.map(ligne).join("") + this._liste(x, r.indices) + r.reparer.map((q) => this._reparer(q, r.reparer.length > 1)).join("")
      : "";
    if (st.q === "tuent") return this._qui(x, st) + (st.morts.size || r.indices.length ? tient + casse : "");
    if (st.q === "brulent") return x.indices.length ? tient + (casse || mot("Casse") + ligne("Rien. Aucun indice ne dépend d'un lieu.")) : ligne("Aucun indice dans ce run.");
    return `${mot("Peuvent encore les aider")}${
      r.aident.slice(0, 5).map((g) => `<p><b>${esc(g.nom)}</b>${g.metier ? `, ${esc(this._bas(g.metier))}` : ""}, si ${esc(g.cede)}.</p>`).join("") || ligne("Personne.")
    }${mot("Hors de portée pour l'instant")}${r.dehors.length ? this._liste(x, r.dehors) : ligne("Aucun indice : tout s'apprend ailleurs.")}`;
  },
  /** « Garde de nuit » se lit « garde de nuit » ; « SIN volé » reste. */
  _bas: (m) => (/^\p{Lu}\p{Ll}/u.test(m) ? m[0].toLowerCase() + m.slice(1) : m),
  _nom: (x, id) => (x.gens.find((g) => g.id === id) || {}).nom || "",
  _liste(x, l) {
    return `<ul class="rep-indices">${l
      .map((i) => `<li>${esc(i.texte)}${i.par.length ? `<small>par ${esc(i.par.map((id) => this._nom(x, id)).join(", "))}</small>` : ""}</li>`)
      .join("")}</ul>`;
  },
  _qui(x, st) {
    const b = (g) =>
      `<button type="button" class="rep-qui" data-action="rep-mort" data-id="${esc(g.id)}" aria-pressed="${g.parti || st.morts.has(g.id)}"${g.parti ? ' disabled title="Déjà mort ou parti"' : ""}>${esc(g.nom)}</button>`;
    const n = x.gens.length - x.autres;
    const reste = x.gens.slice(n);
    const premiers = `<div class="cluster rep-gens">${x.gens.slice(0, n).map(b).join("")}</div>`;
    return mot("Qui ?") + (n ? premiers : "") +
      (reste.length ? `<details class="play-pli"${st.autres || !n ? " open" : ""}><summary>${reste.length} de plus, sans indice</summary><div class="cluster rep-gens">${reste.map(b).join("")}</div></details>` : "");
  },
  _reparer({ indice: i, gens }, plusieurs) {
    const poser = i.par.length ? `<button type="button" class="btn-secondary btn-small" data-action="rep-poser" data-indice="${i.id}">Le laisser sur place</button>` : "";
    if (!gens.length && !poser) return "";
    return `${mot(plusieurs ? `Réparer : ${esc(coupe(i.texte))}` : "Réparer")}<div class="cluster">${gens
      .map((g) => `<button type="button" class="btn-secondary btn-small" data-action="rep-donner" data-indice="${i.id}" data-id="${esc(g.id)}">Donner à ${esc(Repetition.court(g.nom))}</button>`)
      .join("")}${poser}</div>`;
  },

  /* ---- Les gestes ---- */
  _geste(el, hote) {
    const sc = ScenarioStore.get(hote.dataset.repetition);
    if (!sc) return;
    const st = this._etat(sc.id);
    const { cle, id, indice } = el.dataset;
    let cible = null;
    const ecrire = (fn) => {
      // Jouer se redessine en différé et rendrait le focus à la page.
      const muet = !!hote.closest("#panel-play");
      TrameBlocs.enCours = muet || TrameBlocs.enCours;
      try { fn(); } finally { if (muet) TrameBlocs.enCours = false; }
    };
    switch (el.dataset.action) {
      case "rep-question":
        st.q = st.q === cle ? null : cle;
        Object.assign(st, { ed: false, brouillon: undefined });
        cible = `[data-cle="${cle}"]`;
        break;
      case "rep-mort":
        st.morts[st.morts.has(id) ? "delete" : "add"](id);
        st.autres = !!el.closest("details");
        cible = `[data-action="rep-mort"][data-id="${CSS.escape(id)}"]`;
        break;
      case "rep-donner":
      case "rep-poser":
        ecrire(() => this._deplacer(sc, st, indice, id));
        cible = '[data-action="rep-annuler"]';
        break;
      case "rep-annuler":
        ecrire(() => this._annuler(sc, st));
        cible = `[data-cle="${st.q || "refuse"}"]`;
        break;
      case "rep-ecrire":
        Object.assign(st, { ed: true, brouillon: undefined });
        cible = ".rep-champ";
        break;
      case "rep-fermer":
        Object.assign(st, { ed: false, brouillon: undefined });
        cible = '[data-action="rep-ecrire"]';
        break;
      case "rep-garder": {
        const texte = hote.querySelector(".rep-champ").value.trim();
        const avant = (sc.reponses || {})[st.q] || "";
        const proposee = !avant && (this._reponse(sc, this._lire(sc), st.q) || []).join("\n");
        Object.assign(st, { ed: false, brouillon: undefined });
        // Relue sans y toucher : elle reste celle de l'affaire.
        if (texte !== avant && texte !== proposee) {
          const { q } = st;
          st.avant = { cle: q, avant, apres: texte, dit: texte ? "Réponse enregistrée." : "Réponse retirée." };
          ecrire(() => ScenarioStore.setReponse(sc.id, q, texte));
        }
        cible = '[data-action="rep-ecrire"]';
      }
    }
    this.rafraichir(sc.id, hote, cible);
  },
  /** L'indice passe à quelqu'un d'autre, ou reste sur place : ses étapes le
      suivent. */
  _deplacer(sc, st, clueId, qui) {
    const c = sc.clues.find((k) => k.id === clueId);
    if (!c) return;
    const nom = (id) => Repetition.court((PnjLookup.locate(id) || { name: "" }).name);
    const de = (c.viaContactIds || []).map(nom).filter(Boolean).join(" et ");
    const etapes = sc.sceneNodes.filter((n) => (qui ? (n.castIds || []).includes(qui) : n.type === "repérage")).map((n) => n.id);
    const deja = (c.anchorSceneNodes || []).filter((id) => etapes.includes(id));
    const flottant = !(c.anchorSceneNodes || []).length && qui;
    const apres = {
      description: qui ? Repetition.donner(c.description, de) : Repetition.laisser(c.description, de),
      viaContactIds: qui ? [qui] : [],
      anchorSceneNodes: flottant || !etapes.length ? [...(c.anchorSceneNodes || [])] : deja.length ? deja : [etapes[0]],
    };
    const avant = { description: c.description, viaContactIds: [...(c.viaContactIds || [])], anchorSceneNodes: [...(c.anchorSceneNodes || [])] };
    st.avant = { clue: c.id, avant, apres, dit: qui ? `Indice donné à ${PnjLookup.locate(qui).name}.` : "Indice laissé sur place." };
    ScenarioStore.updateClue(sc.id, c.id, structuredClone(apres));
  },
  /** « Annuler » ne vaut que si rien n'a changé depuis. */
  _annulable(sc, a) {
    if (a.cle) return ((sc.reponses || {})[a.cle] || "") === a.apres;
    const c = (sc.clues || []).find((k) => k.id === a.clue);
    return !!c && Object.entries(a.apres).every(([k, v]) => JSON.stringify(c[k]) === JSON.stringify(v));
  },
  _annuler(sc, st) {
    const a = st.avant;
    st.avant = null;
    if (!a || !this._annulable(sc, a)) return;
    if (a.cle) ScenarioStore.setReponse(sc.id, a.cle, a.avant);
    else ScenarioStore.updateClue(sc.id, a.clue, a.avant);
  },

  /** Repeint partout où le bloc de cette trame est à l'écran. L'hôte d'origine
      a pu être remplacé par son écran : on le retrouve par sa zone. */
  rafraichir(id, hote, cible) {
    const sc = ScenarioStore.get(id);
    const zone = hote && hote.isConnected ? hote : null;
    const blocs = [...document.querySelectorAll(`[data-repetition="${id}"]`)];
    for (const b of blocs) b.innerHTML = this._corps(sc);
    const la = zone || blocs.find((b) => b.offsetParent);
    if (la && cible) la.querySelector(cible)?.focus({ preventScroll: cible !== '[data-action="rep-annuler"]' });
  },
};

if (document.readyState === "complete") RepetitionBloc.init();
else document.addEventListener("DOMContentLoaded", () => RepetitionBloc.init(), { once: true });

// Pont couche 4 (migration modules ES) — retiré en fin de migration.
window.RepetitionBloc = RepetitionBloc;
