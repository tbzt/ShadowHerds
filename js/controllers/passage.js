"use strict";

/* ============================================================
   PASSAGE — de l'étape prévue à la scène jouée. Le seul endroit qui le fait.
   ------------------------------------------------------------
   Jouer une étape : ranger la scène en cours, en ouvrir une à son nom, y faire
   entrer son casting et les PJ. Le MJ l'a demandé, on ne redemande rien ; le
   message dit qui est entré, et « Annuler » remet tout comme avant.
   Rien n'est possédé ici : la trame est à `ScenarioStore`, la scène à
   `Encounter`, l'arbre à `Dossiers`, le calcul de ce qui suit à `Suite`.
   Les boutons portent `data-action="suite-…"`, où qu'ils soient.
   ============================================================ */
import { EncounterStore } from "../core/encounterstore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { Utils, toast, toastAction, toastUndo } from "../core/utils.js";
import { Bilan } from "../rules/bilan.js";
import { Notebooks } from "../rules/notebooks.js";
import { Suite } from "../rules/suite.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { Equipe } from "../widgets/journal/equipe.js";
import { GraphProjections } from "../widgets/graph/graphprojections.js";
import { Dialog } from "../widgets/kit/dialog.js";
import { ListSheet } from "../widgets/kit/listsheet.js";
import { SceneMarge } from "../widgets/play/scenemarge.js";
import { TrameBlocs } from "../widgets/play/trameblocs.js";
import { Debrief } from "./debrief.js";
import { Encounter } from "./encounter.js";
import { PnjLookup } from "./pnjlookup.js";

const DUREE = 10000;
const court = (nom) => Utils.parseName(nom).alias || nom;
const liste = (noms, max = 4) =>
  noms.length > max ? `${noms.slice(0, max).join(", ")} et ${noms.length - max} autres` : noms.join(", ").replace(/, ([^,]*)$/, " et $1");

export const Passage = {
  init() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest('[data-action^="suite-"]');
      if (!el) return;
      const { action, run, node } = el.dataset;
      if (action === "suite-ouvrir") this.ouvrir(run);
      else if (action === "suite-jouer") this.jouer(run, node);
      else if (action === "suite-continuer") this.continuer(run, node);
      else if (action === "suite-libre") this.libre(run);
      else if (action === "suite-debrief") {
        Encounter.close();
        Debrief.open(run);
      }
    });
  },

  /** La modale de scène si elle est à l'écran. */
  _modale() {
    return document.querySelector("#encounter-overlay.open .modal");
  },

  /* ---- Lire ---- */
  _scenes(runId) {
    return [runId, ...Dossiers.scenesOf(runId).map((s) => s.id)].map((id) => ({ id, etapes: Encounter.etapesDe(id) }));
  },
  suite(runId) {
    const trame = ScenarioStore.byRun(runId);
    return { trame, ...Suite.de(trame, this._scenes(runId)) };
  },
  /** Le casting d'une étape, trié : qui entre, quel serveur, qui reste dehors. */
  _casting(noeud) {
    const entrent = [];
    const dehors = [];
    const serveurs = [];
    for (const id of noeud.castIds || []) {
      const loc = PnjLookup.locate(id);
      if (!loc) continue;
      const sort = Bilan.sort(PnjLookup.find(id));
      if (loc.type === "server") serveurs.push(id);
      else if (loc.type === "contact") dehors.push(`${court(loc.name)} (contact)`);
      else if (sort && ["mort", "arrete"].includes(sort.key)) dehors.push(`${court(loc.name)} (${sort.label.toLowerCase()})`);
      else entrent.push(id);
    }
    return { entrent, dehors, serveur: serveurs.length === 1 ? serveurs[0] : null };
  },
  /** « Combat. Gash et Knuckles y attendent. 2 indices. » Une décision dit le
      choix qui attend l'équipe. */
  detail(trame, noeud) {
    const noms = (noeud.castIds || []).map((id) => PnjLookup.locate(id)).filter(Boolean).map((l) => court(l.name));
    const n = Suite.indicesATrouver(trame, noeud.id);
    const type = GraphProjections.FLOW_TYPES[noeud.type]?.label || "";
    if (noeud.bang && !noms.length) return noeud.bang;
    return [
      type === noeud.title ? "" : type,
      noms.length ? `${liste(noms)} y ${noms.length > 1 ? "attendent" : "attend"}` : "Aucun PNJ prévu",
      n ? `${n} indice${n > 1 ? "s" : ""}` : "",
    ].filter(Boolean).join(". ") + ".";
  },
  /** Les PJ à emmener : ceux de la scène qu'on quitte, sinon de la dernière
      rangée du run, sinon l'équipe du run et de sa campagne. */
  _equipe(runId) {
    const vivante = Encounter.sceneStatus(runId) === "live";
    const cible = vivante ? null : Encounter.sceneTarget(runId);
    const etat = vivante ? Encounter.state : cible.status === "stashed" ? EncounterStore.readBundle(cible.id) : null;
    const pj = etat ? etat.combatants.filter((c) => Encounter.estPJ(c)) : [];
    if (pj.length) return pj;
    return Equipe.ids(runId).map((pnjId) => ({ pnjId }));
  },

  /* ---- Jouer ---- */
  async jouer(runId, noeudId) {
    const trame = ScenarioStore.byRun(runId);
    const noeud = trame && trame.sceneNodes.find((n) => n.id === noeudId);
    if (!noeud) return;
    const deja = Suite.sceneDe(noeudId, this._scenes(runId));
    await this._passer(runId, {
      nom: noeud.title || "Scène",
      type: noeud.type,
      sceneId: deja,
      etape: noeudId,
      trame,
      casting: deja ? null : this._casting(noeud),
    });
  },
  /** Les joueurs font autre chose : une scène hors trame. */
  async libre(runId) {
    const nom = await Dialog.prompt({
      title: "Scène libre",
      label: "Nom de la scène",
      placeholder: "ex. La rencontre au marché…",
      confirmLabel: "Jouer",
    });
    if (!nom || !nom.trim()) return;
    await this._passer(runId, { nom: nom.trim(), casting: { entrent: [], dehors: [], serveur: null } });
  },
  /** L'histoire avance, le lieu ne change pas. Un geste de scène : ↶ le défait. */
  continuer(runId, noeudId) {
    const trame = ScenarioStore.byRun(runId);
    if (!trame || Encounter.sceneStatus(runId) !== "live") return;
    ScenarioStore.patchRuntime(trame.id, { currentSceneId: noeudId });
    Encounter.jouerEtape(noeudId);
    this._rafraichir();
    // Qui attend à cette étape n'entre pas seul dans une scène déjà en cours.
    const noeud = trame.sceneNodes.find((n) => n.id === noeudId);
    const absents = this._casting(noeud).entrent.filter((id) => !Encounter._find(id));
    const titre = `Scène : ${noeud.title || "(sans titre)"}.`;
    if (!absents.length) return void toast(titre);
    toastAction(`${titre} ${liste(absents.map((id) => court(PnjLookup.locate(id).name)))} pas encore en scène.`, "Faire entrer", () => {
      Encounter.accueillir(absents.map((pnjId) => ({ pnjId })));
      this._rafraichir();
    }, DUREE);
  },

  async _passer(runId, { nom, type = null, sceneId = null, etape = null, trame = null, casting }) {
    const equipe = this._equipe(runId);
    const avant = this._photo(trame);
    const cree = sceneId ? null : Dossiers.add(nom, runId, "scene");
    const id = sceneId || cree.id;
    if (cree && type) Dossiers.setSceneType(id, type);
    avant.rangee = EncounterStore.bundleBrut(id);
    if (!(await Encounter.restore(id))) {
      if (cree) Dossiers.remove(id);
      return;
    }
    if (trame && etape) ScenarioStore.patchRuntime(trame.id, { currentSceneId: etape });
    const pj = casting ? equipe : [];
    const autres = (casting ? casting.entrent : []).filter((x) => !pj.some((c) => c.pnjId === x));
    Encounter.accueillir([...pj, ...autres.map((pnjId) => ({ pnjId }))], etape);
    if (casting && casting.serveur) await Encounter.linkServer(casting.serveur);
    DossierBar.select(id);
    DossierBar.render();
    Encounter.open();
    this._rafraichir();
    toastUndo(this._message(nom, pj.length, autres.length, casting), () => this._annuler(avant, id, !!cree), DUREE);
  },
  _message(nom, pj, n, casting) {
    if (!casting) return `« ${nom} » rouverte.`;
    const qui = [pj ? `${pj} PJ` : "", n ? `${n} PNJ` : ""].filter(Boolean).join(" et ");
    return `« ${nom} » : ${qui ? `${qui} en scène` : "personne en scène"}.${casting.dehors.length ? ` Pas entré : ${liste(casting.dehors)}.` : ""}`;
  },

  /* ---- Annuler ---- */
  _photo(trame) {
    const rt = (trame && trame.runtime) || {};
    const { currentSceneId, visitedIds } = structuredClone(rt);
    return {
      scene: Encounter.activeDossierId,
      rangement: EncounterStore.bundleBrut(Encounter.activeDossierId),
      etat: structuredClone(Encounter.state),
      ouverte: this._modale(),
      dossier: DossierBar.current,
      trameId: trame && trame.id,
      runtime: { currentSceneId, visitedIds },
    };
  },
  _annuler(avant, id, cree) {
    // La scène a pu changer encore depuis : on ne défait que ce passage-ci.
    if (Encounter.activeDossierId !== id) return void toast("Annulation impossible : une autre scène est ouverte.", "warning");
    if (avant.trameId) ScenarioStore.remettreRuntime(avant.trameId, avant.runtime);
    // Des notes déjà prises gardent leur scène ; sinon elle n'a pas existé.
    if (cree && !Notebooks.get(id)) {
      Dossiers.remove(id);
      EncounterStore.purge([id]);
    } else if (cree) EncounterStore.writeBundle(id, Encounter.state);
    else EncounterStore.remettreBundle(id, avant.rangee);
    EncounterStore.remettreBundle(avant.scene, avant.rangement);
    Encounter.reprendre(avant.scene, avant.etat);
    DossierBar.select(avant.dossier);
    DossierBar.render();
    if (!avant.ouverte) Encounter.close();
    this._rafraichir();
  },
  _rafraichir() {
    const p = document.getElementById("panel-play");
    if (p && p.classList.contains("active") && typeof Play !== "undefined") Play.render();
  },

  /* ---- Lancer un run ou une scène, d'où qu'on vienne ---- */
  /** Un run jamais joué qui a une trame commence par sa première étape. Le
      reste s'ouvre tel quel ; une scène vide propose ses convoqués. */
  async lancer(dossierId) {
    if (Dossiers.kindOf(dossierId) === "run" && Encounter.sceneTarget(dossierId).status === "none") {
      const { ouvertes } = this.suite(dossierId);
      if (ouvertes.length) return void (await this.jouer(dossierId, ouvertes[0].noeud.id));
    }
    if (await DossierBar.openRencontre(dossierId)) await this._embarquer(dossierId);
    this._rafraichir();
  },

  /** D2 — au lancement d'une scène VIDE, propose d'embarquer le casting
      convoqué (direct + hérité de la campagne, factions dépliées). Mêmes
      règles que les puces du Briefing : PNJ et PJ → en scène (`Encounter.add`),
      serveur → en jeu (`Encounter.linkServer`) s'il est le seul, contact →
      rien. Un seul choix (tout / rien) : le panneau « Ajouter » du tracker
      reste là pour trier finement. Silence total si la scène a déjà du monde
      ou si rien n'est convoqué — on n'interrompt que quand ça change quelque
      chose. Le choix ajoute sans toast par entité (le dialogue a déjà dit ce
      qu'il faisait). */
  async _embarquer(dossierId) {
    if (!dossierId || !Encounter.state || Encounter.state.combatants.length) return;
    const ids = DossierBar.convenedIds(dossierId, { includeAncestors: true });
    const fighters = [];
    const servers = [];
    for (const id of ids) {
      const loc = PnjLookup.locate(id);
      if (!loc) continue;
      if (loc.type === "pnj" || loc.type === "pj") fighters.push({ id, name: loc.name });
      else if (loc.type === "server") servers.push({ id, name: loc.name });
    }
    const server = servers.length === 1 && !Encounter.state.serverId ? servers[0] : null;
    if (!fighters.length && !server) return;
    const who = fighters.map((f) => Utils.parseName(f.name).alias || f.name).join(", ");
    const parts = [];
    if (fighters.length)
      parts.push(`PNJ prévus : ${who}.`);
    if (server) parts.push(`Le serveur « ${server.name} » sera mis en jeu.`);
    const choice = await Dialog.choose({
      title: "Qui entre en scène ?",
      message: parts.join(" "),
      options: [
        { label: fighters.length ? "Tous en scène" : "Mettre en jeu", value: "all", primary: true },
        { label: "Scène vide", value: "none" },
      ],
    });
    if (choice !== "all") return;
    if (fighters.length) Encounter.addMany(fighters.map((f) => f.id));
    if (server) await Encounter.linkServer(server.id);
  },

  /* ---- « Et ensuite ? » ---- */
  /** Une ligne par étape. `ici` : une scène de ce run tourne, on peut y rester. */
  ligneHtml(runId, trame, { noeud, arete = null, scene = null }, { ici = false, premiere = false, plus = "" } = {}) {
    const esc = Utils.escHtml;
    const tint = TrameBlocs.TINT[noeud.type];
    const data = `data-run="${runId}" data-node="${noeud.id}"`;
    return `<div class="suite-ligne">
      <div class="suite-corps">
        <span class="suite-nom"><span aria-hidden="true"${tint ? ` style="color:var(${tint})"` : ""}>${TrameBlocs.GLYPH[noeud.type] || "●"}</span> ${esc(noeud.title || "(sans titre)")}</span>
        ${scene ? `<span class="tampon tampon-petit">Joué</span>` : ""}<span class="suite-detail">${arete && arete.label ? `${esc(arete.label)}. ` : ""}${esc(this.detail(trame, noeud))}</span>
      </div>
      <div class="cluster suite-gestes">
        <button type="button" class="${premiere ? "btn-primary" : "btn-secondary"} btn-small" data-action="suite-jouer" ${data}>▶ ${scene ? "Rouvrir la scène" : "Jouer cette scène"}</button>
        ${ici ? `<button type="button" class="btn-secondary btn-small" data-action="suite-continuer" ${data}>Continuer ici</button>` : ""}${plus}
      </div>
    </div>`;
  },
  ouvrir(runId, titre = "Et ensuite ?") {
    const { trame, ouvertes, reste } = this.suite(runId);
    const ici = Encounter.sceneStatus(runId) === "live";
    const lignes = ouvertes.filter((o) => !(ici && o.scene === Encounter.activeDossierId));
    // Dans la scène, la feuille vit DANS sa modale (piège de focus, empilement).
    const modale = this._modale();
    if (modale) SceneMarge.fermer();
    // Au téléphone, un message resté là couvrirait le premier bouton.
    document.getElementById("toast").classList.remove("show");
    ListSheet.open(modale || document.body, titre, {
      html:
        (lignes.map((o, i) => this.ligneHtml(runId, trame, o, { ici, premiere: !i })).join("") ||
          `<p class="suite-fin">C'était la dernière scène.</p>`) + this.resteHtml(runId, trame, reste, { ici }),
      pied: `<button type="button" class="btn-secondary" data-action="suite-libre" data-run="${runId}">Scène libre</button><button type="button" class="btn-secondary" data-action="suite-debrief" data-run="${runId}">Débriefer</button>`,
    });
  },
  /** Les étapes pas encore accessibles : à portée, mais repliées. */
  resteHtml(runId, trame, reste, { ici = false, plus = () => "" } = {}) {
    if (!reste.length) return "";
    return `<details class="play-pli suite-reste" data-pli="suite-reste"><summary>${reste.length > 1 ? `${reste.length} autres scènes` : "1 autre scène"}</summary>${reste
      .map((noeud) => this.ligneHtml(runId, trame, { noeud }, { ici, plus: plus(noeud) }))
      .join("")}</details>`;
  },
  /** Une scène vient d'être rangée. Rend `false` si le run n'a pas de trame. */
  apresRangement(runId, nom) {
    const { trame } = this.suite(runId);
    if (!trame || !trame.sceneNodes.length) return false;
    this.ouvrir(runId, `« ${nom} » rangée. Et ensuite ?`);
    return true;
  },
};

window.Passage = Passage;
if (document.readyState === "complete") Passage.init();
else document.addEventListener("DOMContentLoaded", () => Passage.init(), { once: true });
