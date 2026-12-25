"use strict";

/* ============================================================
   FIL DE SCÈNE — ↶ défaire un geste, et retenir ce qui s'est joué.
   ------------------------------------------------------------
   Un seul observateur au lieu d'une annulation par geste. Tout ce qui change
   une scène finit par `Encounter._render` ; tout ce qui avance une trame est
   émis par `ScenarioStore`. On compare donc AVANT et APRÈS :
     · l'écart est le geste, qu'on empile (`Gestes`) ;
     · certains écarts sont des FAITS (quelqu'un tombe, un indice sort), qu'on
       écrit dans la scène (`state.faits`) : ils se rangent, s'exportent et se
       synchronisent avec elle, sans clé de plus.
   Un geste nouveau est donc couvert sans rien écrire ici.

   La photo lit la scène, les fiches de ses combattants et la partie jouée de
   la trame. Elle ignore les dés, les notes qu'on tape et le regard (focus).
   Clés : s:champ, c:id:champ, e:id:champ, a:id (avis),
   t:champ, k:qui:fait (qui le sait), ordre, d:id (dérivé).
   ============================================================ */
import { Gestes } from "../core/gestes.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { Avis } from "../rules/avis.js";
import { Bilan } from "../rules/bilan.js";
import { Savoir } from "../rules/savoir.js";
import { CardRenderer } from "../widgets/card/cardrenderer.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { ListSheet } from "../widgets/kit/listsheet.js";
import { UI } from "../widgets/kit/ui.js";
import { EncounterRenderer } from "../widgets/play/encounterrenderer.js";
import { SceneMarge } from "../widgets/play/scenemarge.js";
import { Dire } from "./dire.js";
import { Encounter } from "./encounter.js";
import { Parler } from "./parler.js";
import { PnjLookup } from "./pnjlookup.js";

const APPUI_LONG = 500;

/** Une note ou un regard changés entre-temps n'empêchent pas de défaire. */
const souple = (k) => k === "s:focusId" || k.startsWith("d:") || /^c:.*:note$/.test(k);

export const SceneFil = {
  _pile: Gestes.creer(),
  _photo: null,
  _ou: null, // la scène que décrit la pile
  _attend: false,

  init() {
    ScenarioStore.subscribe((e) => {
      if (e && e.kind === "runtime") this.observer();
    });
    // Ce qui a changé AILLEURS (une fiche éditée, une note) n'est pas à mettre
    // au compte du geste qui commence.
    const overlay = document.getElementById("encounter-overlay");
    const recaler = (e) => {
      if (!overlay.classList.contains("open") || /^(input|textarea|select)$/i.test(e.target.tagName)) return;
      this.recaler();
    };
    // À l'appui, pas au clic : la photo est prête quand le geste part.
    document.addEventListener("pointerdown", recaler, true);
    document.addEventListener("keydown", recaler, true);
    this._appuiLong(document.getElementById("encounter-annuler"));
  },

  /* ---- La photo ---- */
  _cleScene() {
    return `${App.edition}|${Encounter.activeDossierId || ""}`;
  },
  _trame() {
    const run = Encounter.activeDossierId && Dossiers.runOf(Encounter.activeDossierId);
    return (run && ScenarioStore.byRun(run)) || null;
  },
  _photographier() {
    const m = new Map();
    const st = Encounter.state;
    const ou = Parler.campagne(Encounter.activeDossierId);
    for (const [k, v] of Object.entries(st)) if (k !== "combatants") m.set(`s:${k}`, Gestes.figer(v));
    m.set("ordre", Gestes.figer(st.combatants.map((c) => c.pnjId)));
    for (const c of st.combatants) {
      for (const [k, v] of Object.entries(c)) m.set(`c:${c.pnjId}:${k}`, Gestes.figer(v));
      const pnj = PnjLookup.find(c.pnjId);
      if (pnj) for (const [k, v] of Object.entries(pnj)) m.set(`e:${c.pnjId}:${k}`, Gestes.figer(v));
      if (Avis.concerne(pnj)) m.set(`a:${c.pnjId}`, Parler.avisDe(pnj, ou));
      m.set(`d:${c.pnjId}`, Encounter._isDown(c));
    }
    const sc = this._trame();
    for (const [k, v] of Object.entries((sc && sc.runtime) || {})) m.set(`t:${k}`, Gestes.figer(v));
    for (const n of (sc && sc.infoNodes) || []) for (const e of Savoir.deFait(n.id)) m.set(`k:${e.from}:${n.id}`, Gestes.figer(e));
    return m;
  },

  /** Repartir de l'état présent sans rien empiler. */
  recaler() {
    if (!Encounter.state) return;
    if (this._attend) return this._constater(); // le geste d'avant, d'abord
    this._suivreScene();
    this._photo = this._photographier();
  },
  /** La scène vient d'être relue du stockage (démarrage, synchronisation). */
  repartir() {
    this._attend = false;
    this._ou = null;
    this._suivreScene();
    this._photo = this._photographier();
  },
  /** Autre scène ou autre édition : la pile ne parle plus de celle-ci. */
  _suivreScene() {
    const ou = this._cleScene();
    if (ou === this._ou) return false;
    this._ou = ou;
    this._pile.vider();
    this._photo = null;
    this.peindre();
    return true;
  },

  /** Une mutation vient d'avoir lieu. On attend la fin du geste : tout ce qu'il
      touche d'un même élan (round, initiative, Matrice) ne fait qu'une entrée. */
  observer() {
    if (this._attend || !Encounter.state) return;
    this._attend = true;
    // Après le clic, pas dedans : « Tour suivant » ne paie pas la comparaison.
    setTimeout(() => this._constater(), 0);
  },
  _constater() {
    if (!this._attend) return;
    this._attend = false;
    if (this._suivreScene() || !this._photo) {
      this._photo = this._photographier();
      return;
    }
    const avant = this._photo;
    let apres = this._photographier();
    const ecart = Gestes.ecart(avant, apres);
    if (![...ecart.keys()].some((k) => !souple(k))) {
      this._photo = apres;
      return;
    }
    const libelle = this._libelle(ecart, avant, apres);
    if (this._noterFaits(ecart)) apres = this._photographier();
    this._pile.pousser(libelle, Gestes.ecart(avant, apres));
    this._photo = apres;
    this.peindre();
  },

  /* ---- Nommer le geste ---- */
  _nom(id) {
    const c = Encounter._find(id);
    return (PnjLookup.find(id) || {}).name || (c && c.name) || "Quelqu'un";
  },
  _libelle(ecart, avant, apres) {
    const a = (k) => ecart.has(k);
    const lire = (m, k) => Gestes.rendre(m.get(k));
    if (a("ordre")) {
      const [x, y] = [lire(avant, "ordre"), lire(apres, "ordre")];
      const qui = (l, s) => (l.length > 1 ? `${l.length} personnages ${s}nt` : `${this._nomPhoto(l[0], avant, apres)} ${s}`);
      const [plus, moins] = [y.filter((i) => !x.includes(i)), x.filter((i) => !y.includes(i))];
      if (plus.length) return qui(plus, "entre");
      if (moins.length) return moins.length > 1 ? `${moins.length} personnages retirés` : `${qui(moins, "sort")}`;
    }
    if (a("s:round")) return "round suivant";
    if (a("s:pass")) return "passe suivante";
    if (a("s:register")) return lire(apres, "s:register") === "combat" ? "passage au combat" : "retour au social";
    const chute = [...ecart].filter(([k, [, v]]) => k.startsWith("d:") && v === true);
    if (chute.length === 1) {
      const id = chute[0][0].slice(2);
      return a(`c:${id}:fui`) ? `${this._nom(id)} a fui` : `${this._nom(id)}, hors de combat`;
    }
    const su = this._appris(ecart);
    if (su) return su.par ? `secret dit par ${su.par}` : "l'équipe a compris";
    const avis = [...ecart.keys()].find((k) => k.startsWith("a:"));
    if (avis) return `avis de ${this._nom(avis.slice(2))}`;
    const tient = [...ecart.keys()].find((k) => /^c:.*:delayed$/.test(k));
    if (tient) return `${this._nom(tient.slice(2, tient.lastIndexOf(":")))}, action retardée`;
    const cases = new Map();
    for (const [k, [x, y]] of ecart)
      if (/^e:.*Filled$/.test(k)) {
        const id = k.slice(2, k.lastIndexOf(":"));
        cases.set(id, (cases.get(id) || 0) + (y || 0) - (x || 0));
      }
    if (cases.size > 1) return `santé de ${cases.size} personnages`;
    if (cases.size) {
      const [id, n] = [...cases][0];
      return n > 0 ? `${this._nom(id)}, ${n} case${n > 1 ? "s" : ""} de blessure` : `${this._nom(id)}, soin`;
    }
    for (const [k, quoi] of [["t:revealedClueIds", "indice"], ["t:clockFills", "compte à rebours"], ["t:frontPortents", "opposition"], ["t:currentSceneId", "changement de scène"]])
      if (a(k)) return quoi;
    if (a("s:turnIndex")) return "tour suivant";
    if (a("s:chase")) return "poursuite";
    if (a("s:matrix") || a("s:serverId")) return "Matrice";
    if (a("ordre")) return "ordre de passage";
    if (a("s:motors")) return "type de scène";
    if (a("s:noise")) return "bruit";
    const perso = new Set([...ecart.keys()].filter((k) => /^[ce]:/.test(k)).map((k) => k.slice(2, k.lastIndexOf(":"))));
    const init = [...ecart.keys()].some((k) => /^c:.*:init$/.test(k));
    if (perso.size === 1) {
      const id = [...perso][0];
      if (a(`e:${id}:leviers`) || a(`e:${id}:flavor`)) return `${this._nom(id)}, personnalité`;
      return `${this._nom(id)}, ${init ? "initiative" : a(`e:${id}:statuses`) ? "état" : "action"}`;
    }
    return init ? "initiative" : "dernier geste";
  },
  /** Le secret sorti dans ce geste : `{ fait, par, equipe }`, ou null. Ce que
      sait l'équipe d'abord ; sinon ce qu'un présent vient d'entendre. */
  _appris(ecart) {
    const l = [...ecart].filter(([k, [, y]]) => k.startsWith("k:") && y).map(([, [x, y]]) => [Gestes.rendre(x), Gestes.rendre(y)]);
    const [, e] = l.find(([, y]) => y.temoins) || l.find(([x, y]) => y.joue && !(x && x.joue)) || [];
    return e && e.joue ? { fait: e.to, par: e.temoins && e.temoins.length ? this._derniereVoix(ecart, e) : e.par, equipe: !!e.temoins } : null;
  },
  /** Réentendu d'un autre : l'arête garde sa première source, le geste a la sienne. */
  _derniereVoix(ecart, e) {
    const avant = Gestes.rendre((ecart.get(`k:${e.from}:${e.to}`) || [])[0]);
    const neuf = avant && (e.temoins || []).find((t) => !(avant.temoins || []).includes(t));
    return neuf ? Dire.nomCourt(PnjLookup.find(neuf)) : e.par;
  },
  _nomPhoto(id, ...photos) {
    for (const m of photos) for (const k of [`e:${id}:name`, `c:${id}:name`]) if (m.get(k)) return m.get(k);
    return "Quelqu'un";
  },

  /* ---- Retenir les faits ---- */
  /** Rend `true` si la scène en a gagné ou perdu un. */
  _noterFaits(ecart) {
    const st = Encounter.state;
    const par = new Map((st.faits || []).map((f) => [f.cle, f]));
    let bouge = false;
    const round = (st.register || "combat") === "combat" ? st.round : 0;
    const poser = (cle, f) => {
      par.delete(cle); // le plus récent en queue
      par.set(cle, { cle, round, t: Date.now(), ...f });
      bouge = true;
    };
    for (const [k, [x, y]] of ecart) {
      if (!k.startsWith("d:") || y !== true || x === true) continue;
      const id = k.slice(2);
      const c = Encounter._find(id);
      if (!c) continue;
      poser(`gens:${id}`, {
        kind: c.fui ? "fuite" : "tombe",
        id,
        nom: this._nom(id),
        ...(Encounter.isPlayerCharacter(id) ? { pj: true } : {}),
        ...(c.kind === "matrix" ? { ci: true } : {}),
      });
    }
    for (const [k, [x, y]] of ecart) {
      // Entrer en scène ou en sortir ne change l'avis de personne.
      const id = k.slice(2);
      if (!k.startsWith("a:") || ecart.has(`e:${id}:id`)) continue;
      const deja = par.get(`avis:${id}`);
      const de = (deja ? deja.de : x) || null;
      if (de === (y || null)) bouge = par.delete(`avis:${id}`) || bouge;
      else poser(`avis:${id}`, { kind: "avis", id, nom: this._nom(id), de, vers: y || null });
    }
    const sc = this._trame();
    const lu = (k) => (ecart.get(k) || []).map((v) => Gestes.rendre(v));
    if (sc && ecart.has("t:revealedClueIds")) {
      const [x = [], y = []] = lu("t:revealedClueIds");
      for (const c of sc.clues || []) {
        const [av, ap] = [(x || []).includes(c.id), (y || []).includes(c.id)];
        if (ap && !av) poser(`indice:${c.id}`, { kind: "indice", id: c.id, nom: Bilan.texteIndice(sc, c) });
        else if (av && !ap) bouge = par.delete(`indice:${c.id}`) || bouge;
      }
    }
    // Après l'indice qu'il a donné : c'est le secret qu'on relit d'abord.
    const su = this._appris(ecart);
    const fait = su && sc && sc.infoNodes.find((n) => n.id === su.fait);
    if (fait) poser(`savoir:${fait.id}`, { kind: "savoir", id: fait.id, nom: Savoir.que(fait.fact), par: su.par, equipe: su.equipe });
    if (sc && ecart.has("t:clockFills")) {
      const [x, y] = lu("t:clockFills");
      for (const c of sc.clocks || []) {
        const [av, ap] = [(x || {})[c.id] || 0, (y || {})[c.id] || 0];
        if (av === ap) continue;
        if (ap) poser(`horloge:${c.id}`, { kind: "horloge", id: c.id, nom: c.title || "Compte à rebours", n: ap, max: c.segments });
        else bouge = par.delete(`horloge:${c.id}`) || bouge;
      }
    }
    if (sc && ecart.has("t:frontPortents")) {
      const [x, y] = lu("t:frontPortents");
      for (const d of (sc.fronts || []).flatMap((f) => f.dangers || [])) {
        const [av, ap] = [(x || {})[d.id] || 0, (y || {})[d.id] || 0];
        if (av === ap) continue;
        const p = (d.grimPortents || [])[ap - 1];
        if (ap) poser(`presage:${d.id}`, { kind: "presage", id: d.id, nom: (p && p.text) || p || d.impulse || "un cran de plus" });
        else bouge = par.delete(`presage:${d.id}`) || bouge;
      }
    }
    if (sc && ecart.has("t:currentSceneId")) {
      const n = sc.sceneNodes.find((s) => s.id === sc.runtime.currentSceneId);
      if (n) poser(`etape:${n.id}`, { kind: "etape", id: n.id, nom: n.title || "(sans titre)" });
    }
    if (!bouge) return false;
    st.faits = [...par.values()];
    Encounter.save();
    SceneMarge.faits(st.faits);
    return true;
  },

  /* ---- Défaire ---- */
  /** Défait les `n` derniers gestes. S'arrête, et le dit, si quelque chose a
      changé ailleurs : on ne remet jamais une vieille valeur par-dessus. */
  annuler(n = 1) {
    this._constater();
    let dernier = "";
    let faits = 0;
    let refus = "";
    while (faits < n) {
      const g = this._pile.dernier();
      if (!g) break;
      refus = this._refus(g.ecart);
      if (refus) break;
      this._pile.retirer();
      this._remettre(g.ecart);
      dernier = g.libelle;
      faits++;
    }
    if (faits) {
      EncounterRenderer._activeCardId = null;
      EncounterRenderer._narrativeFocusId = Encounter.state.focusId || null;
      Encounter._commit();
      this._attend = false; // ce rendu-là n'est pas un geste
      this._photo = this._photographier();
    }
    if (refus) this._pile.vider();
    this.peindre();
    if (refus) toast(refus, "warning");
    else if (faits) toast(faits > 1 ? `${faits} gestes annulés.` : `Annulé : ${dernier}.`);
  },
  _refus(ecart) {
    const cur = this._photographier();
    for (const [k, [avant, apres]] of ecart) {
      if (souple(k)) continue;
      if (k.startsWith("e:") && ecart.has(`${k.slice(0, k.lastIndexOf(":"))}:id`)) {
        // Entré ou sorti : la fiche est hors jeu. Supprimée depuis (esprit
        // renvoyé), elle ne revient pas en scène.
        if (k.endsWith(":id") && avant && !PnjLookup.find(avant)) return "Annulation impossible : cette fiche a été supprimée.";
        continue;
      }
      if (cur.get(k) !== apres) return "Annulation impossible : la scène a changé ailleurs depuis.";
    }
    return "";
  },
  _remettre(ecart) {
    const st = Encounter.state;
    const poser = (o, k, v) => {
      if (v === undefined) delete o[k];
      else o[k] = Gestes.rendre(v);
    };
    const par = new Map(st.combatants.map((c) => [c.pnjId, c]));
    const ordre = ecart.has("ordre") ? Gestes.rendre(ecart.get("ordre")[0]) : [...par.keys()];
    const revenus = new Set(ordre.filter((id) => !par.has(id)));
    for (const id of revenus) par.set(id, {});
    const fiches = new Set();
    const trame = {};
    const sus = new Set();
    for (const [k, [avant]] of ecart) {
      const champ = k.slice(k.lastIndexOf(":") + 1);
      const id = k.slice(2, k.lastIndexOf(":"));
      if (k.startsWith("s:")) poser(st, champ, avant);
      else if (k.startsWith("t:")) trame[champ] = Gestes.rendre(avant);
      else if (k.startsWith("k:")) {
        Savoir.remettre(id, champ, Gestes.rendre(avant) || null);
        sus.add(champ);
        const p = PnjLookup.find(id);
        if (p) for (const f of Parler._fiches(p)) UI.refreshEntityCard(f);
      }
      else if (k.startsWith("a:")) {
        const pnj = PnjLookup.find(champ);
        if (!pnj || ecart.has(`e:${champ}:id`)) continue;
        Parler.poser(pnj, avant || null);
        for (const f of Parler._fiches(pnj)) UI.refreshEntityCard(f);
      }
      else if (k.startsWith("c:")) {
        if (par.has(id) && (champ !== "note" || revenus.has(id))) poser(par.get(id), champ, avant);
      } else if (k.startsWith("e:")) {
        // Entré ou sorti de scène : sa fiche n'a pas bougé, seul le suivi.
        if (ecart.has(`e:${id}:id`)) continue;
        for (const copie of UI._entityCopies(id)) poser(copie, champ, avant);
        fiches.add(id);
      }
    }
    st.combatants = ordre.map((id) => par.get(id));
    for (const id of fiches) {
      UI.persistEntity(id);
      const pnj = PnjLookup.find(id);
      if (pnj) CardRenderer.refresh(pnj);
    }
    if (Object.keys(trame).length) ScenarioStore.remettreRuntime(this._trame().id, trame);
    for (const fait of sus) Dire.rafraichir(fait);
  },

  /* ---- Le bouton ---- */
  peindre() {
    const btn = document.getElementById("encounter-annuler");
    if (!btn) return;
    const g = this._pile.dernier();
    btn.disabled = !g;
    const dit = g ? `Annuler : ${g.libelle}` : "Rien à annuler";
    btn.title = dit;
    btn.setAttribute("aria-label", dit);
  },
  /** Appui long, clic droit ou touche Menu : les derniers gestes, pour en
      défaire plusieurs d'un coup. */
  _appuiLong(btn) {
    if (!btn) return;
    let minuteur = null;
    let ouvert = false;
    const lacher = () => clearTimeout(minuteur);
    const ouvrir = () => {
      lacher();
      ouvert = true;
      this.ouvrirListe();
    };
    btn.addEventListener("pointerdown", (e) => {
      ouvert = false;
      if (e.button === 0) minuteur = setTimeout(ouvrir, APPUI_LONG);
    });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(ev, lacher);
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (!ouvert) ouvrir();
    });
    // Le clic qui suit l'appui long ne doit pas défaire en plus.
    btn.addEventListener("click", (e) => {
      if (!ouvert) return;
      ouvert = false;
      if (!e.detail) return; // clavier : un vrai geste
      e.stopPropagation();
    });
  },
  ouvrirListe() {
    const l = this._pile.libelles();
    if (!l.length) return;
    const maj = (s) => s[0].toUpperCase() + s.slice(1);
    ListSheet.open(document.querySelector("#encounter-overlay .modal"), "Annuler jusqu'à", {
      html: l.map((t, i) => `<button type="button" class="list-sheet-ligne" data-action="geste-annuler" data-n="${i + 1}">↶ ${CardRenderer._esc(maj(t))}</button>`).join(""),
    });
  },
};

if (document.readyState === "complete") SceneFil.init();
else document.addEventListener("DOMContentLoaded", () => SceneFil.init(), { once: true });

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.SceneFil = SceneFil;
