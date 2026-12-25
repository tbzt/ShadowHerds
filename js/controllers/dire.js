"use strict";

/* ============================================================
   DIRE — un secret sort : qui l'a dit, qui l'a entendu, qui le sait déjà.
   ------------------------------------------------------------
   Les gestes et les phrases de `Savoir` là où l'on joue. Les lignes entrent dans
   le bloc `Parler`, parmi Veut, Craint, Cache ; « C'est dit » ouvre sa question
   sous la ligne ; « L'équipe a compris » vit avec le secret, dans la marge.
   L'app propose tous les présents et ne devine rien : le meneur retire qui
   n'écoutait pas. ↶ défait le tout (`SceneFil` photographie ces arêtes).

   Réservé au MJ, comme `Parler`.
   ============================================================ */
import { FactionStore } from "../core/factionstore.js";
import { RelationsStore } from "../core/relationsstore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { Utils, toast, toastUndo } from "../core/utils.js";
import { Avis } from "../rules/avis.js";
import { Projets } from "../rules/projets.js";
import { Savoir } from "../rules/savoir.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { UI } from "../widgets/kit/ui.js";
import { Encounter } from "./encounter.js";
import { Parler } from "./parler.js";
import { Play } from "./play.js";
import { PnjLookup } from "./pnjlookup.js";

const EQUIPE = "equipe";
const NOMS_VUS = 4; // au-delà, « et N autres »

export const Dire = {
  /** La question ouverte : { id, fait, sauf: Set, choix }. `sauf` = qui n'a PAS
      entendu : qui entre en scène entre-temps est donc compté. */
  _ouvert: null,

  init() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest('[data-action^="dire-"]');
      if (!el) return;
      const { fait, scenario, qui } = el.dataset;
      const id = el.closest("[data-parler]")?.dataset.id;
      const o = this._ouvert;
      switch (el.dataset.action) {
        case "dire-ouvrir":
          this._ouvert = { id, fait, sauf: new Set(), choix: false };
          this._peindre('[data-action="dire-noter"]');
          return document.querySelector("#encounter-overlay .dire")?.scrollIntoView({ block: "nearest" });
        case "dire-fermer":
          this._ouvert = null;
          return this._peindre(`[data-action="dire-ouvrir"][data-fait="${fait}"]`);
        case "dire-tous":
          Object.assign(o, { sauf: new Set(), choix: false });
          return this._peindre('[data-action="dire-tous"]');
        case "dire-equipe":
          Object.assign(o, { sauf: new Set(this._presents(o.id).map((p) => p.qui)), choix: false });
          return this._peindre('[data-action="dire-equipe"]');
        case "dire-choisir":
          o.choix = !o.choix;
          return this._peindre('[data-action="dire-choisir"]');
        case "dire-qui": {
          const ids = qui.split("|");
          const retirer = ids.every((x) => !o.sauf.has(x));
          for (const x of ids) o.sauf[retirer ? "add" : "delete"](x);
          return this._peindre(`[data-action="dire-qui"][data-qui="${CSS.escape(qui)}"]`);
        }
        case "dire-noter":
          return this.noter();
        case "dire-compris":
          return this.compris(scenario, fait);
      }
    });
  },

  /* ---- Lire ---- */
  /** Les trames qui comptent ici : celle du run en scène, sinon toutes celles
      de la campagne. */
  _trames(ou) {
    if (!ou) return [];
    if (ou.enScene) {
      const run = Encounter.activeDossierId && Dossiers.runOf(Encounter.activeDossierId);
      return [ScenarioStore.byRun(run)].filter(Boolean);
    }
    return ScenarioStore.all().filter((s) => s && s.runId && ou.portee.has(s.runId));
  },
  /** Ce qui est noté sur lui : `[{ sc, fait, lui, equipe, estTemoin }]`. */
  deLui(pnj, ou) {
    const qui = Parler._qui(pnj);
    const siennes = new Map(RelationsStore.edgesWhere({ from: qui, type: Savoir.TYPE }).map((e) => [e.to, e]));
    if (!siennes.size) return [];
    return this._trames(ou).flatMap((sc) =>
      (sc.infoNodes || [])
        .filter((f) => siennes.has(f.id) && String(f.fact || "").trim())
        .map((fait) => {
          const equipe = Savoir.equipe(ou.portee, fait.id);
          return { sc, fait, lui: siennes.get(fait.id), equipe, estTemoin: !!equipe && (equipe.temoins || []).includes(qui) };
        }),
    );
  },
  ecart(pnj, x) {
    return Savoir.ecart({ ...x, nom: this.nomCourt(pnj) });
  },
  /** Le mot de la liste des présents ; "" s'il n'y a pas d'écart. */
  marque(pnj) {
    if (!Avis.concerne(pnj)) return "";
    return this.deLui(pnj, Parler.contexte(pnj)).map((x) => Savoir.marque(x)).find(Boolean) || "";
  },
  nomCourt(pnj) {
    const { alias, family, full } = Utils.parseName(pnj && pnj.name);
    return alias || family || full || "Quelqu'un";
  },
  /** « , depuis la guérite » : où il l'a appris. */
  depuis(arete) {
    if (!arete.ou) return "";
    const t = Savoir.minuscule(arete.ou);
    return `, depuis ${t === arete.ou ? `« ${t} »` : t}`;
  },
  /** D'où l'équipe le tient, pour le débrief. */
  source(arete) {
    if (!arete.par) return ["Compris grâce aux indices", arete.ou].filter(Boolean).join(", ");
    return [`Dit par ${arete.par}`, arete.ou].filter(Boolean).join(", ");
  },

  /* ---- La question « Qui l'a entendu ? » ---- */
  /** Qui, en scène, peut avoir entendu : ni les PJ (l'équipe est un bloc), ni
      qui est à terre, ni lui-même. Un contact et son PNJ ne font qu'un. */
  _presents(saufId) {
    const moi = PnjLookup.find(saufId);
    const vus = new Set(moi ? [Parler._qui(moi)] : []);
    const out = [];
    for (const c of Encounter.state.combatants) {
      const pnj = PnjLookup.find(c.pnjId);
      if (!Avis.concerne(pnj) || Encounter._isDown(c)) continue;
      const qui = Parler._qui(pnj);
      if (vus.has(qui)) continue;
      vus.add(qui);
      out.push({ qui, pnj, nom: this.nomCourt(pnj) });
    }
    return out;
  },
  /** Les figurants d'un même nom (« Garde 1 », « Garde (copie) ») font une ligne. */
  _groupes(presents) {
    const m = new Map();
    for (const p of presents) {
      const base = p.nom.replace(/\s*(?:\(copie\)|\(?#?\d+\)?)(?=\s|$)/g, "").trim() || p.nom;
      if (!m.has(base)) m.set(base, []);
      m.get(base).push(p);
    }
    return [...m].map(([base, l]) => ({
      ids: l.map((p) => p.qui),
      nom: l.length < 2 ? l[0].nom : /^\p{L}+[^sxz\P{L}]$/u.test(base) ? `${l.length} ${base.toLowerCase()}s` : `${l.length} × ${base}`,
    }));
  },
  _entendu(o) {
    return this._presents(o.id).filter((p) => !o.sauf.has(p.qui));
  },
  /** « L'équipe, Sato et 5 gardes » ; "" si personne. `n` = accord du verbe. */
  enumerer(presents, equipe) {
    const g = this._groupes(presents);
    const noms = [...(equipe ? ["L'équipe"] : []), ...g.map((x) => x.nom)];
    if (noms.length > NOMS_VUS + 1) {
      const vus = g.slice(0, NOMS_VUS - (equipe ? 1 : 0));
      const reste = presents.length - vus.reduce((n, x) => n + x.ids.length, 0);
      noms.splice(NOMS_VUS, Infinity, `${reste} autres`);
    }
    const texte = noms.length < 2 ? noms.join("") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
    return { texte, n: presents.length + (equipe ? 1 : 0) };
  },
  questionHtml(pnj, faitId) {
    const o = this._ouvert;
    if (!o || o.id !== pnj.id || o.fait !== faitId) return "";
    const esc = Utils.escHtml;
    const presents = this._presents(o.id);
    const la = this._entendu(o);
    const equipe = !o.sauf.has(EQUIPE);
    const { texte, n } = this.enumerer(la, equipe);
    const mode = (action, label, on) => `<button type="button" class="avis-cran" data-action="${action}" aria-pressed="${on}">${label}</button>`;
    const coche = (ids, nom) => {
      const on = ids.every((x) => !o.sauf.has(x));
      return `<button type="button" class="dire-qui" data-action="dire-qui" data-qui="${esc(ids.join("|"))}" aria-pressed="${on}"><span aria-hidden="true">${on ? "✓" : "○"}</span><span>${esc(nom)}</span></button>`;
    };
    return `<div class="dire" role="group" aria-label="Qui l'a entendu ?">
      <p class="dire-t">Qui l'a entendu ?</p>
      <div class="dire-modes">${mode("dire-tous", "Tous les présents", !o.choix && equipe && la.length === presents.length)}${
        presents.length ? mode("dire-equipe", "L'équipe seulement", !o.choix && equipe && !la.length) + mode("dire-choisir", "Choisir", o.choix) : ""
      }</div>
      ${o.choix ? `<div class="dire-liste">${coche([EQUIPE], "L'équipe")}${this._groupes(presents).map((g) => coche(g.ids, g.nom)).join("")}</div>` : ""}
      <p class="dire-phrase">${texte ? `${esc(texte)} ${n > 1 ? "sauront" : "saura"}.` : "Personne n'est choisi."}</p>
      <div class="dire-modes">${texte ? `<button type="button" class="btn-primary" data-action="dire-noter">Noter</button>` : ""}<button type="button" class="btn-secondary" data-action="dire-fermer" data-fait="${esc(faitId)}">Annuler</button></div>
    </div>`;
  },

  /** Qui peut savoir quelque chose de cette trame : ceux des étapes, du casting
      du run et de ses scènes, et qui a déjà quelque chose de noté (une faction
      aussi). `[{ qui, nom, role }]`, dans un ordre qui ne bouge
      pas quand on note. */
  gens(sc) {
    const notes = (sc.infoNodes || []).flatMap((f) => Savoir.deFait(f.id)).filter((e) => !e.temoins).map((e) => e.from);
    const casting = sc.runId ? [...Dossiers.descendantIds(sc.runId)].flatMap((d) => DossierBar.convenedIds(d)) : [];
    const par = new Map();
    for (const id of [...sc.sceneNodes.flatMap((n) => n.castIds || []), ...casting, ...notes]) {
      const pnj = PnjLookup.find(id);
      if (pnj && !Avis.concerne(pnj)) continue;
      const qui = pnj ? Parler._qui(pnj) : id;
      const nom = pnj ? pnj.name : Projets.nom(id);
      if (nom && !par.has(qui)) par.set(qui, { qui, nom, role: pnj ? pnj.archetype || pnj.role || pnj.profession || "" : "Faction" });
    }
    return [...par.values()].map((p) => (p.role === p.nom ? { ...p, role: "" } : p));
  },

  /* ---- Après : ce qui s'est su dans un run ---- */
  /** `[{ sc, fait, equipe, entendu: [{ qui, nom }], factions: [{ cle, nom, sait }] }]` :
      les secrets sortis en jeu, et les factions dont l'un des leurs a entendu. */
  deRun(runId) {
    const sc = ScenarioStore.byRun(runId);
    const { portee } = Parler.campagne(runId);
    if (!sc) return [];
    return sc.infoNodes
      .filter((f) => String(f.fact || "").trim())
      .map((fait) => {
        const equipe = Savoir.equipe(portee, fait.id);
        const factions = new Map();
        const entendu = [];
        for (const e of Savoir.deFait(fait.id)) {
          const pnj = !portee.has(e.from) && e.joue && PnjLookup.find(e.from);
          if (!pnj) continue;
          const p = { qui: e.from, nom: this.nomCourt(pnj) };
          entendu.push(p);
          for (const f of Parler._fiches(pnj).flatMap((id) => FactionStore.factionsOf(id))) {
            const cle = Projets.cleDe(f);
            if (!factions.has(cle)) factions.set(cle, { cle, nom: Projets.nom(cle), sait: Savoir.sait(cle, fait.id), siens: [] });
            if (!factions.get(cle).siens.some((x) => x.qui === p.qui)) factions.get(cle).siens.push(p);
          }
        }
        return { sc, fait, equipe, entendu, factions: [...factions.values()].filter((f) => f.nom) };
      })
      .filter((x) => x.equipe || x.entendu.length);
  },
  phraseEquipe(x) {
    return `L'équipe sait ${Savoir.que(x.fait.fact)}`;
  },

  /* ---- Écrire ---- */
  noter() {
    const o = this._ouvert;
    const pnj = o && PnjLookup.find(o.id);
    const sc = o && this._trames({ enScene: true })[0];
    const fait = sc && sc.infoNodes.find((f) => f.id === o.fait);
    this._ouvert = null;
    if (!pnj || !fait) return this._peindre();
    const scene = Encounter.activeDossierId;
    const la = this._entendu(o);
    const equipe = !o.sauf.has(EQUIPE);
    const dit = { par: this.nomCourt(pnj), ou: Dossiers.nameOf(scene) || "" };
    if (equipe) {
      Savoir.apprendreEquipe(Parler.campagne(scene), fait.id, { ...dit, texte: fait.fact, temoins: [Parler._qui(pnj), ...la.map((p) => p.qui)] });
      // Ce qu'il avait à en dire, l'équipe l'a trouvé.
      const siens = new Set(Parler._fiches(pnj));
      for (const c of sc.clues)
        if (c.toInfoNode === fait.id && (c.viaContactIds || []).some((x) => siens.has(x)) && !ScenarioStore.isClueRevealed(sc, c.id))
          ScenarioStore.setClueRevealed(sc.id, c.id, true);
    }
    for (const p of la) Savoir.apprendre(p.qui, fait.id, dit);
    this.rafraichir(fait.id);
    const { texte, n } = this.enumerer(la, equipe);
    toast(`Noté : ${texte} ${n > 1 ? "savent" : "sait"}.`);
    document.querySelector("#encounter-active-card [data-parler] button")?.focus({ preventScroll: true });
  },
  /** Les indices ont suffi : personne ne le lui a dit. */
  compris(scId, faitId) {
    const sc = ScenarioStore.get(scId);
    const fait = sc && sc.infoNodes.find((f) => f.id === faitId);
    if (!fait || !sc.runId) return;
    const ou = Parler.campagne(sc.runId);
    if (Savoir.equipe(ou.portee, faitId)) return;
    const enScene = document.getElementById("encounter-overlay").classList.contains("open");
    Savoir.apprendreEquipe(ou, faitId, { ou: enScene ? Dossiers.nameOf(Encounter.activeDossierId) || "" : "", texte: fait.fact });
    this.rafraichir(faitId);
    // En scène, ↶ suffit ; ailleurs il n'y en a pas.
    if (enScene) return;
    toastUndo("Noté : l'équipe a compris.", () => {
      Savoir.remettre(Savoir.equipe(ou.portee, faitId)?.from, faitId, null);
      this.rafraichir(faitId);
    });
  },
  /** Sa part du secret, dans ses mots (ligne « Cache » de la fiche). */
  nommer(pnj, faitId, texte) {
    const a = Savoir.lire(Parler._qui(pnj), faitId);
    const fait = ScenarioStore.all().flatMap((s) => s.infoNodes || []).find((f) => f.id === faitId);
    if (!a || !fait) return;
    const t = texte.trim();
    Savoir.nommer(Parler._qui(pnj), faitId, t === Savoir.que(fait.fact) ? "" : t);
    this.rafraichir(faitId);
  },

  /* ---- Redessiner ---- */
  /** Les fiches de tous ceux que ce fait concerne, la scène et Jouer. */
  rafraichir(faitId) {
    for (const e of Savoir.deFait(faitId)) {
      const p = PnjLookup.find(e.from);
      if (p) for (const id of Parler._fiches(p)) UI.refreshEntityCard(id);
    }
    this._peindre();
    if (document.getElementById("panel-play")?.classList.contains("active")) Play.render();
  },
  _peindre(focus = "") {
    if (!Encounter.state) return;
    Encounter._rev++;
    Encounter._render();
    if (focus) document.querySelector(`#encounter-overlay [data-parler] ${focus}`)?.focus({ preventScroll: true });
  },
};

if (document.readyState === "complete") Dire.init();
else document.addEventListener("DOMContentLoaded", () => Dire.init(), { once: true });

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.Dire = Dire;
