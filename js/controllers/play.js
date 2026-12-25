"use strict";

/* ============================================================
   PLAY — panneau « Jouer ». Vue dédiée de la colonne
   Campagne › Run › Scène, pendant « monde Jouer » du hub
   « monde Créer ». Ne crée AUCUNE donnée : projette `Dossiers`
   (campagnes ❖ + runs ◆) + l'état vivant (`App.context.scene`,
   `Encounter`) en liste d'accès rapide.

   Doctrine `DOCTRINE_CAMPAGNE_RUN_SCENE.md` : « Naviguer = choisir
   parmi ce qui est vivant ». Chaque run offre Reprendre la scène
   (si vivante/rangée), Focus (→ hub filtré), Voir le topos (prep).
   Délégation `data-action` (aucun onclick), neutre par édition.
   ============================================================ */
import { BriefingPanel } from "../widgets/play/briefingpanel.js";
import { CampaignView } from "../rules/campaignview.js";
import { EntreSeances } from "./entreseances.js";
import { CampaignPage } from "../widgets/play/campaignpage.js";
import { JobsPage } from "../widgets/play/jobspage.js";
import { RunPage } from "../widgets/play/runpage.js";
import { Equipe } from "../widgets/journal/equipe.js";
import { Characters } from "./characters.js";
import { CardPeek } from "../widgets/card/cardpeek.js";
import { Debrief } from "./debrief.js";
import { Dialog } from "../widgets/kit/dialog.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { EncounterStore } from "../core/encounterstore.js";
import { ProjetStore } from "../core/projetstore.js";
import { Projets } from "../rules/projets.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { Encounter } from "./encounter.js";
import { Passage } from "./passage.js";
import { PnjLookup } from "./pnjlookup.js";
import { RunGen } from "./rungen.js";
import { ScenarioCastPicker } from "../widgets/kit/scenariocastpicker.js";
import { RepetitionBloc } from "../widgets/play/repetitionbloc.js";
import { TrameBlocs } from "../widgets/play/trameblocs.js";
import { Utils } from "../core/utils.js";

export const Play = {
  _wired: false,

  initPanel() {
    this._index = false;
    this._wire();
    this.render();
  },

  _wire() {
    if (this._wired) return;
    this._wired = true;
    // S2a — live bidirectionnel : le cockpit reflète toute mutation de trame.
    if (typeof ScenarioStore !== "undefined") ScenarioStore.subscribe(() => this._onScenarioChange());
    const panneau = document.getElementById("panel-play");
    panneau.addEventListener("input", (e) => {
      if (e.target.closest(".jobs")) this._saisie[e.target.dataset.champ] = e.target.value;
      else CampaignPage.saisir(e.target);
    });
    panneau.addEventListener("change", (e) => {
      if (e.target.dataset.champ === "nom" && e.target.closest(".jobs")) this._nommerCampagne();
    });
    // Un menu ⋯ se referme dès qu'on touche autre chose, ou l'une de ses lignes.
    document.addEventListener("click", (e) => {
      for (const m of document.querySelectorAll("#play-content .run-menu[open]"))
        if (!m.contains(e.target) || e.target.closest("button")) m.open = false;
    });
    panneau.addEventListener("submit", (e) => {
      if (CampaignPage.valider(e.target, () => this.render())) e.preventDefault();
    });
    panneau.addEventListener("click", (e) => {
      const el = e.target.closest("[data-action]");
      if (!el) return;
      const id = el.dataset.dossier;
      // Avancer la trame, monter une horloge, cocher un indice : gestes partagés
      // avec la marge MJ de la scène.
      if (TrameBlocs.geste(el, () => this.render())) return;
      if (CampaignPage.geste(el, () => this.render())) return;
      switch (el.dataset.action) {
        case "play-resume":
          // Rouvrir, ou lancer : `Passage` choisit la première étape si le run a
          // une trame, et rien n'est jamais écrasé (`Encounter.restore`).
          if (Dossiers.kindOf(id) === "run") this._jouer(id);
          else Passage.lancer(id);
          break;
        case "play-return":
          // Revenir au suivi d'une scène VIVANTE : ouvrir, jamais restaurer.
          Encounter.open();
          break;
        case "play-close":
          // La moitié manquante de la porte : Jouer savait ouvrir une scène,
          // pas la refermer (`close-rencontre` ne vivait qu'au menu ⋯ de la
          // barre de dossiers et au pied de carte de topos). Même méthode que
          // ces deux surfaces — Jouer n'ajoute aucune logique : `closeRencontre`
          // range le bundle (stash), remet le filtre du journal, ferme le
          // tracker et tend la perche « Débriefer » (VIS-7) sur un run.
          DossierBar.closeRencontre(id);
          this.render();
          break;
        case "play-campagne-nouvelle":
          this._choisir(null);
          break;
        case "play-preparer":
          this._choisir(id);
          break;
        case "play-job":
          this._prendre(this._jobs.liste[+el.dataset.job]);
          break;
        case "play-job-blanc":
          this._prendre(null);
          break;
        case "play-jobs-autres":
          this._jobs = null;
          this.render();
          document.querySelector('#play-content [data-action="play-jobs-autres"]')?.focus({ preventScroll: true });
          break;
        case "play-changer-job":
          this._choisir(Dossiers.get(id).parentId, id);
          break;
        case "play-choix-retour":
          this._choix = null;
          this.render();
          break;
        case "play-index":
          DossierBar.select("all");
          this._index = true;
          this.render();
          break;
        case "play-jouer":
          this._jouer(id);
          break;
        case "play-renommer":
          this._renommer(id);
          break;
        case "run-indice":
          RunPage.ajouterIndice(el);
          break;
        case "play-pj-nouveau":
          Characters.promptAddLight().then(() => this.render());
          break;
        case "play-enter":
          // Le Pont (maquette « Cockpit vivant ») — taper un run dans l'index
          // l'ENTRE ici : il devient le run courant (App.context via
          // DossierBar.select, SANS changer de panneau), donc `render()` le sort
          // en tête en poste de commandement (son Briefing). « On tape, on est au
          // briefing » — plus d'éjection vers Ombres portées.
          this._entrer(id);
          break;
        case "play-seance":
          EntreSeances.open(this._campagneDe(Dossiers.get(id)), () => this.render());
          break;
        case "play-projet-run":
          this._projetEnRun(id, el.dataset.cle);
          break;
        case "play-cockpit-tab":
          // Onglets du cockpit (jalons) — bascule la partie affichée EN PLEIN.
          // État d'UI transitoire, scopé au run (pas de donnée de jeu, pas de
          // Storage) : re-rendu + scroll doux vers le poste.
          this._cockpitTab = { run: id, tab: el.dataset.tab };
          this.render();
          break;
        case "play-relations-graph":
          // VIS-15 B4 — le graphe scopé au run (convenedIds), même lentille que le Hub.
          GraphView.open({
            memberIds: DossierBar.convenedIds(id),
            portee: id,
            title: `Liens — ${(Dossiers.get(id) || {}).name || "run"}`,
          });
          break;
        case "play-front-coach-ok":
          // Lot C — « Compris » : le MJ a vu l'explication du Front une fois.
          if (typeof Storage !== "undefined") Storage.setGlobal(this._FRONT_COACH_KEY, true);
          this.render();
          break;
        case "play-trame-link": {
          // Lier une trame existante au run ; aucune → ouvrir l'atelier pour créer.
          if (typeof ScenarioStore === "undefined") break;
          const trames = ScenarioStore.all();
          if (!trames.length) {
            if (typeof ScenarioGraph !== "undefined") ScenarioGraph.open();
            break;
          }
          Dialog.choose({
            title: "Prendre les scènes d'un autre schéma",
            message: "Lequel ?",
            options: trames.map((t) => ({ value: t.id, label: t.title })),
          }).then((scId) => {
            if (!scId) return;
            ScenarioStore.setRunId(scId, id);
            ScenarioCastPicker.joindre(scId);
          });
          break;
        }
        case "play-trame-open":
          if (typeof ScenarioGraph !== "undefined") ScenarioGraph.open(el.dataset.scenario);
          break;
        case "play-trame-cast":
          // S2b — caster l'étape courante (picker mince → castIds ; le re-render
          // vient de l'abonnement quand une case est cochée).
          if (typeof ScenarioCastPicker !== "undefined" && el.dataset.scenario && el.dataset.node)
            ScenarioCastPicker.open(el.dataset.scenario, el.dataset.node, el);
          break;
        case "play-trame-toscene": {
          // Tous ceux qu'attend l'étape jouée, d'un geste.
          Encounter.addMany(this._attendus(App.context.scene).filter((x) => PnjLookup.locate(x).type !== "server"));
          this.render();
          break;
        }
        case "play-notes":
          // Notes de CE run : poser le contexte sur le run (App.context.dossier
          // = carnet courant) puis DÉLÉGUER au Notepad — le poste de commandement
          // n'édite jamais les notes lui-même (source unique Notebooks).
          DossierBar.select(id);
          Notepad.open();
          break;
        case "play-add-scene": {
          // VIS-16 étape 2 — ajouter une scène à CE run depuis Jouer, sans
          // quitter le run (pas de select). Création déléguée à Dossiers ; les
          // noms de scène ne sont PLUS uniques (appartenance par id, 1-bis).
          // Re-rend la barre + Jouer pour faire apparaître la scène.
          const runId = id;
          Dialog.prompt({
            title: "Nouvelle scène",
            label: "Nom de la scène",
            placeholder: "ex. La rencontre au marché…",
            confirmLabel: "Créer",
          }).then((name) => {
            if (!name || !name.trim()) return;
            if (Dossiers.add(name.trim(), runId, "scene")) {
              if (typeof DossierBar !== "undefined") DossierBar.render();
              this.render();
            }
          });
          break;
        }
        case "play-debrief":
          // VIS-7 — clore la boucle : « qu'est-ce que ce run a laissé ? ».
          // Délégué à Debrief (paie/karma/réputation → Campaign, retombées →
          // Notebooks). Jouer ne possède aucune de ces données.
          Debrief.open(id);
          break;
        case "play-briefing":
          this._ouvrirBriefing(RunGen.assurerTopos(id).id);
          break;
        case "play-map":
          // VIS-8 étape 3 — plan tactique procédural (gratuit). Délégué à
          // RunGen.showMap (MapGen → lightbox Portrait). Aucune donnée ici.
          RunGen.showMap(el.dataset.id);
          break;
        case "play-scene-map":
          // VIS-16 étape 2b — plan de lieu PROCÉDURAL de la scène (lu/écrit sur
          // le nœud scène, verrou B). Délégué à RunGen.showSceneMap.
          RunGen.showSceneMap(el.dataset.id);
          break;
        case "play-plan":
          // VIS-8 étape 3 — ambiance IA (opt-in). Délégué à RunGen.generatePlan ;
          // le bouton `el` sert de cible de spinner (géré par Pollinations).
          RunGen.generatePlan(el.dataset.id, el);
          break;
        case "play-cast-consult": {
          // VIS-14 — coup d'œil intra-Jouer : PNJ/PJ/contact s'ouvrent en
          // OVERLAY (CardPeek, que CardRenderer sait rendre) SANS quitter Jouer,
          // et prev/next feuillette le casting consultable. Le serveur, hors
          // CardRenderer, garde la révélation Hub classique (Palette.reveal) —
          // on ne touche que le chemin des fiches. Les frères = les fiches
          // consultables rendues, dans leur ordre d'affichage (serveurs exclus).
          const cid = el.dataset.id;
          const loc = PnjLookup.locate(cid);
          if (loc && loc.type !== "server") {
            // Un même participant est rendu en nom ET en puce : `Set`.
            const siblings = [
              ...new Set(
                [
                  ...document
                    .getElementById("play-content")
                    .querySelectorAll('[data-action="play-cast-consult"]'),
                ].map((b) => b.dataset.id),
              ),
            ]
              .filter((sid) => {
                const l = PnjLookup.locate(sid);
                return l && l.type !== "server";
              });
            CardPeek.open(cid, { siblings });
          } else {
            Palette.reveal(cid);
          }
          break;
        }
        case "play-cast-convoke":
          // Fil B / Option C — convoquer une entité ou une faction sur ce run
          // depuis le Briefing, sans quitter Jouer. Délégué à ConvokePicker
          // (Dossiers.convoke/unconvoke) ; le picker re-rend Jouer après toggle.
          if (typeof ConvokePicker !== "undefined") ConvokePicker.open(id, el);
          break;
        case "play-cast-toscene":
          // Envoyer un participant préparé dans la scène vivante — délégué à
          // Encounter.add (toast interne, dédup). Re-rendu pour l'état « en scène ».
          Encounter.add(el.dataset.id);
          this.render();
          break;
        case "play-cast-server":
          // Mettre un serveur cible EN JEU : moteur Matrice de la scène. Délégué
          // à Encounter.linkServer, seul propriétaire de l'état d'intrusion
          // (Failsafe : un fait, une source). Async (confirm éventuel) → re-rendu
          // après résolution pour faire apparaître l'horloge d'intrusion.
          Promise.resolve(Encounter.linkServer(el.dataset.id)).then(() => this.render());
          break;
        case "play-matrix":
          // Horloge d'intrusion → ouvre le tiroir Matrice (détail par édition :
          // Surveillance/DIEU/CI), sans le dupliquer ici.
          Encounter.openMatrixDrawer();
          break;
        case "play-presence":
          // Présence d'un participant (RA/RV/astral) — état de scène, posé sur
          // le combattant. `data-next` déjà calculé au rendu (défaut de capacité).
          Encounter.setPresence(el.dataset.id, el.dataset.next);
          this.render();
          break;
        // « Voir le topos » et les CTA d'état vide passent par le data-action
        // global `show-panel` (app.js) — rien à intercepter ici.
      }
    });
  },

  /** Re-rend LE CASTING (blocs `[data-cast]` : les PNJ et l'opposition du run, et
      le pli de chaque scène, qui en hérite) sans reconstruire tout Jouer. C'est le chemin des coches du ConvokePicker :
      `render()` entier faisait clignoter le panneau et déplaçait le bouton
      « ＋ Casting » sous le popover ouvert (D4, CODIR 2026-09-03). Repli sur
      `render()` si le bloc n'est pas à l'écran. */
  refreshCast(scopeId) {
    const box = document.getElementById("play-content");
    const esc = window.CSS && CSS.escape ? CSS.escape(String(scopeId)) : scopeId;
    if (!box || !box.querySelector(`[data-cast="${esc}"]`)) return void this.render();
    const plis = this._plisOuverts(box);
    for (const b of box.querySelectorAll("[data-cast]"))
      b.outerHTML = b.matches("details")
        ? this._castPliHtml(b.dataset.cast)
        : RunPage[`${b.dataset.part}Html`](b.dataset.cast, this._noms);
    this._rouvrirPlis(box, plis);
  },

  /** Les plis ouverts survivent au re-rendu : envoyer quelqu'un en scène depuis
      un casting déplié ne doit pas le refermer sous la main. */
  _plisOuverts(box) {
    return new Set([...box.querySelectorAll("details[data-pli][open]")].map((d) => d.dataset.pli));
  },
  _rouvrirPlis(box, plis) {
    for (const d of box.querySelectorAll("details[data-pli]"))
      if (plis.has(d.dataset.pli)) d.open = true;
  },

  /** Une campagne et ses runs, tels que `CampaignView` les lit. */
  _campagneDe(camp) {
    return {
      id: camp.id,
      name: camp.name,
      pj: Characters.data.all,
      enScene: Encounter.activeDossierId && Dossiers.descendantIds(camp.id).has(Encounter.activeDossierId) ? Encounter.state : null,
      racine: Dossiers.rootOf(camp.id),
      runs: Dossiers.runsOf(camp.id).map((r) => ({
        id: r.id,
        name: r.name,
        cote: Dossiers.coteOf(r.id)?.text || "",
        closedAt: r.closedAt || "",
      })),
    };
  },

  /** La page de campagne : Jouer fournit les runs et la reprise de scène, le
      reste est à `CampaignPage`. */
  _campagneHtml(camp) {
    const esc = CardRenderer._esc;
    const campagne = this._campagneDe(camp);
    const { runs } = campagne;

    // Ce qui tourne, sinon la dernière scène rangée, sinon le premier run ouvert.
    const cibles = runs.map((r) => ({ run: r, cible: Encounter.sceneTarget(r.id) }));
    const ouverts = cibles.filter((c) => !c.run.closedAt);
    const rangee = ouverts
      .filter((c) => c.cible.status === "stashed" && c.cible.stash.count)
      .sort((a, b) => b.cible.stash.rangeeLe - a.cible.stash.rangeeLe)[0];
    const ici = cibles.find((c) => c.cible.status === "live") || rangee || ouverts[0] || null;

    let reprise = `<p class="camp-reprise-etat">${runs.length ? "Tous les runs sont clos." : "Aucun run pour l'instant."}</p>`;
    if (ici) {
      const { run, cible } = ici;
      const scene = cible.id !== run.id ? Dossiers.nameOf(cible.id) : "";
      const st = Encounter.state;
      const etat =
        cible.status === "live"
          ? `En cours, round ${st.round}`
          : cible.stash
            ? this._stashNote(cible.stash)
            : "Pas encore lancée.";
      reprise = `<div class="cluster camp-reprise">
        <div class="camp-reprise-quoi">
          <div class="camp-reprise-nom">${run.cote ? `${esc(run.cote)} · ` : ""}${CampaignPage._runBtn(run.id, run.name)}${scene ? ` · ${esc(scene)}` : ""}</div>
          <p class="camp-reprise-etat">${etat}</p>
        </div>
        <span class="cluster">${this._sceneActions(cible, { primary: true, closeId: run.id })}</span>
      </div>`;
    }
    const page = CampaignPage.html(
      { ...campagne, courant: ici ? ici.run.id : null },
      reprise + `<div class="cluster camp-preparer">${this._preparerBtn(camp.id, !ici)}</div>`,
      this._menuHtml([
        ["play-seance", "Entre deux séances", `data-dossier="${camp.id}"`],
        ["camp-liens", "Liens entre PNJ"],
        ["play-notes", "Mes notes", `data-dossier="${camp.id}"`],
        ["play-renommer", "Renommer", `data-dossier="${camp.id}"`],
      ]),
    );
    const tous = runs.length
      ? `<details class="play-pli camp-runs" data-pli="camp-runs"><summary>Tous les runs (${runs.length})</summary>${runs.map((r) => this._runRow(Dossiers.get(r.id))).join("")}</details>`
      : "";
    return page + tous;
  },

  /* ---- Choisir un job ---- */
  /* `_choix` : on choisit un job pour `camp` (`null` = campagne à créer), à la
     place du run `remplace` s'il y en a un. `depuis` : quitter le contexte où
     l'on était abandonne le choix. */
  _choix: null,
  _jobs: null,
  _saisie: { nom: "", joueurs: "" },
  _choisir(camp, remplace = null) {
    this._choix = { camp, remplace, depuis: App.context.dossier };
    this._saisie = { nom: "", joueurs: "" };
    this.render();
    this._haut();
    document.querySelector("#play-content .jobs input, #play-content .jobs button")?.focus({ preventScroll: true });
  },
  _jobsHtml(camp, autres = "") {
    const nb = camp ? Dossiers.runsOf(camp.id).length : 0;
    const cle = camp ? camp.id : "";
    if (!this._jobs || this._jobs.cle !== cle) this._jobs = { cle, liste: RunGen.proposer(camp && camp.id) };
    return JobsPage.html({
      nom: this._saisie.nom || (camp ? camp.name : ""),
      joueurs: this._saisie.joueurs,
      neuve: !nb,
      jobs: this._jobs.liste,
      projets: camp && !(this._choix && this._choix.remplace)
        ? ProjetStore.deCampagne(camp.id).filter((p) => ProjetStore.abouti(p) && !p.runId).map((p) => ({ campagne: camp.id, cle: p.cle, but: p.but, nom: Projets.nom(p.cle) }))
        : [],
      retour: `<button type="button" class="linklike" data-action="play-choix-retour">Retour</button>`,
      autres,
    });
  },
  /** Le nom est gardé dès qu'on quitte le champ : la campagne existe alors. */
  _nommerCampagne() {
    const nom = this._saisie.nom.trim();
    const id = this._jobs.cle;
    if (!nom) return;
    if (id) Dossiers.rename(id, nom);
    else {
      const d = Dossiers.add(nom, null, "campaign");
      this._choix = null;
      this._jobs.cle = d.id;
      DossierBar.select(d.id);
    }
    DossierBar.render();
  },
  /** Le job choisi (`null` : page blanche) devient un run. « Changer de job »
      le défait : pas de message par-dessus « Jouer ». */
  async _prendre(topos) {
    const { remplace = null } = this._choix || {};
    if (remplace && RunGen.retouche(remplace)) {
      const ok = await Dialog.confirm({
        title: "Changer de job",
        message: `« ${Dossiers.nameOf(remplace)} » sera supprimé avec ses PNJ, et vos modifications avec lui.`,
        confirmLabel: "Changer de job",
        danger: true,
      });
      if (!ok) return;
    }
    let id = this._jobs.cle || null;
    if (!id) id = Dossiers.add(this._saisie.nom.trim() || "Nouvelle campagne", null, "campaign").id;
    const pj = this._saisie.joueurs.split(",").map((n) => n.trim()).filter(Boolean);
    const connus = Characters.data.all;
    for (const n of pj) {
      const deja = connus.find((p) => [p.name, Utils.parseName(p.name).alias].some((x) => x && x.toLowerCase() === n.toLowerCase()));
      if (deja) Equipe.rejoindre(deja.id, id);
      else Characters.addLight(n, id);
    }
    const run = topos ? RunGen.runDepuis(topos, id) : Dossiers.add(RunGen.SANS_NOM, id, "run");
    if (!run) return;
    if (remplace) RunGen.retirerRun(remplace);
    this._choix = null;
    this._jobs = null;
    this._saisie = { nom: "", joueurs: "" };
    this._entrer(run.id);
  },

  /** « Jouer » : la scène en cours, sinon la dernière rangée, sinon la première.
      Un run préparé avant la 1.257 reçoit ses scènes à ce moment-là. */
  _jouer(runId) {
    const cible = Encounter.sceneTarget(runId);
    if (cible.status === "live") return void Encounter.open();
    if (cible.status === "none") RunGen.completer(runId);
    Passage.lancer(cible.status === "none" ? runId : cible.id);
  },
  async _renommer(id) {
    const nom = await Dialog.prompt({ title: "Renommer", label: "Nom", value: Dossiers.nameOf(id), confirmLabel: "Renommer" });
    if (!nom || !nom.trim()) return;
    Dossiers.rename(id, nom.trim());
    DossierBar.refresh();
    this.render();
  },
  /** Le menu ⋯ : `[action, libellé, attributs]`, les lignes vides sautent. */
  _menuHtml(lignes) {
    return `<details class="run-menu"><summary aria-label="Autres gestes" title="Autres gestes">⋯</summary><div class="run-menu-liste">${lignes
      .filter(Boolean)
      .map(([action, mot, attrs = ""]) => `<button type="button" data-action="${action}" ${attrs}>${mot}</button>`)
      .join("")}</div></details>`;
  },
  _haut() {
    document.getElementById("content").scrollTop = 0;
  },

  _TITRE: `<div class="cluster panel-title">Campagnes</div>`,

  render() {
    const box = document.getElementById("play-content");
    // La page porte déjà le texte qu'on vient d'y écrire (`RunPage`).
    if (!box || TrameBlocs.enCours) return;
    const campaigns = Dossiers.roots().filter((d) => d.kind === "campaign");
    // Runs hors campagne : racines typées `run`, OU runs dont le parent n'est
    // pas une campagne (dossier neutre).
    const seuls = Dossiers.list().filter((d) => d.kind === "run" && !(d.parentId && Dossiers.kindOf(d.parentId) === "campaign"));

    const focus = App.context.dossier ? Dossiers.get(App.context.dossier) : null;
    if (this._choix && (this._choix.depuis !== App.context.dossier || (this._choix.camp && !Dossiers.has(this._choix.camp)))) this._choix = null;
    // Une CAMPAGNE choisie montre sa page, même si une scène tourne : la page y
    // ramène d'un bouton. Une seule campagne : c'est elle.
    const heros = focus && focus.kind === "campaign" ? null : Dossiers.get(this._currentRunId());
    const page = heros ? null : focus && focus.kind === "campaign" ? focus : !seuls.length && campaigns.length === 1 ? campaigns[0] : null;

    const plis = this._plisOuverts(box);
    if (this._choix) box.innerHTML = this._jobsHtml(this._choix.camp && Dossiers.get(this._choix.camp));
    else if (!campaigns.length && !seuls.length) box.innerHTML = this._jobsHtml(null);
    else if (heros) box.innerHTML = this._runCommandHtml(heros);
    else if (page) {
      const autres = this._autresHtml(campaigns.filter((c) => c.id !== page.id), seuls);
      box.innerHTML = Dossiers.runsOf(page.id).length ? this._campagneHtml(page) + autres : this._jobsHtml(page, autres);
    } else box.innerHTML = this._TITRE + this._indexHtml(campaigns, seuls) + this._nouvelleBtn;
    this._rouvrirPlis(box, plis);
  },
  _nouvelleBtn: `<div class="cluster play-nouveau"><button class="btn-quiet btn-small" data-action="play-campagne-nouvelle">＋ Campagne</button></div>`,
  _indexHtml(campaigns, seuls) {
    return (
      campaigns.map((c) => this._bridgeHtml(c, Dossiers.runsOf(c.id))).join("") +
      (seuls.length ? this._sectionHtml("Runs hors campagne", `${seuls.length}`, seuls.map((r) => this._runRow(r)).join("")) : "")
    );
  },
  /** Sous la page d'une campagne : les autres, repliées. */
  _autresHtml(campaigns, seuls) {
    const n = campaigns.length + seuls.length;
    return n
      ? `<details class="play-pli camp-runs" data-pli="autres-campagnes"><summary>Autres campagnes</summary>${this._indexHtml(campaigns, seuls)}${this._nouvelleBtn}</details>`
      : this._nouvelleBtn;
  },

  /** Le run « courant » qui mérite le poste de commandement : le contexte
      choisi par le MJ d'abord (`App.context.dossier` s'il pointe un run),
      sinon le run qui porte la scène vivante (`App.context.scene`). `null` si
      aucun contexte de run — l'écran reste alors le simple index. */
  _currentRunId() {
    const ctx = typeof App !== "undefined" && App.context;
    if (!ctx) return null;
    // `runOf` : une SCÈNE en focus ou vivante (VIS-16) résout son run — sans
    // ça, le poste de commandement disparaissait dès qu'on jouait au niveau
    // scène (`hero.kind === "run"` échouait sur un id de scène).
    const fromFocus = ctx.dossier ? Dossiers.runOf(ctx.dossier) : null;
    if (fromFocus) return fromFocus;
    return ctx.scene && !this._index ? Dossiers.runOf(ctx.scene) : null;
  },

  _sectionHtml(title, count, inner) {
    return `<div class="hub-section">
      <div class="cluster hub-section-head">
        <span class="hub-section-title">${title}</span>
        <span class="hub-section-count">${count}</span>
      </div>
      ${inner}
    </div>`;
  },

  /** B1 — Le Pont : la campagne rendue en POSTE D'AIGUILLAGE de runs (peau
      froide, niveau timeline « campagne » de la maquette « Cockpit vivant »).
      C'est le pendant froid du Cockpit chaud : mêmes rangées `_runRow`, mais la
      campagne devient un tableau d'aiguillage où le run vivant est SURÉLEVÉ +
      pulsant (classe `is-live`/`is-stashed` portée par `_runRow`). Aucune donnée,
      aucune branche d'édition : projection de `Dossiers.children` + état vivant. */
  _bridgeHtml(camp, runs) {
    const inner = runs.length
      ? runs.map((r) => this._runRow(r)).join("")
      : `<div class="play-empty-note">${this._preparerBtn(camp.id)}</div>`;
    const count = `${runs.length} run${runs.length > 1 ? "s" : ""}`;
    return `<div class="play-bridge">
      <div class="cluster play-bridge-head">
        <span class="play-bridge-icon" aria-hidden="true">❖</span>
        <button class="play-bridge-title camp-lien" data-action="play-enter" data-dossier="${camp.id}" title="Ouvrir la page de la campagne">${CardRenderer._esc(camp.name)}</button>
        <span class="play-bridge-count">${count}</span>
      </div>
      <div class="play-bridge-runs">${inner}</div>
    </div>`;
  },

  /** Les gestes d'une scène. Vivante : revenir (ouvrir le suivi) ou fermer —
      jamais `play-resume`, qui passe par `restore`. Sinon : rouvrir ou lancer.
      `primary` : une seule action pleine par écran, c'est l'appelant qui sait. */
  _sceneActions({ id, status }, { primary = false, closeId = id } = {}) {
    const main = primary ? "btn-primary" : "btn-secondary";
    const cote = Dossiers.coteOf(id);
    const nom = CardRenderer._esc(`${cote ? `${cote.text}, ` : ""}${Dossiers.nameOf(id) || "?"}`);
    if (status === "live")
      return `<button class="${main} btn-small" data-action="play-return" data-dossier="${id}" title="Revenir à « ${nom} »">Jouer</button><button class="btn-secondary btn-small" data-action="play-close" data-dossier="${closeId}" title="Fermer (ranger) « ${nom} »">Fermer la scène</button>`;
    return `<button class="${main} btn-small" data-action="play-resume" data-dossier="${id}" title="Jouer « ${nom} »">Jouer</button>`;
  },

  /** Le suivi vient de se fermer : ce que Jouer projette (round, présents, à
      faire entrer) a pu bouger dessous. Rend le focus au bouton équivalent. */
  onTrackerClosed() {
    const panel = document.getElementById("panel-play");
    if (!panel || !panel.classList.contains("active")) return;
    const f = document.activeElement;
    const el = f && panel.contains(f) ? f.closest("[data-action]") : null;
    const cles = el && [el.dataset.action, "play-return"];
    this.render();
    const next = cles && cles.map((a) => panel.querySelector(`[data-action="${a}"]`)).find(Boolean);
    if (next) next.focus();
  },

  /** Une ligne de run : nom + badge « en cours » si sa scène est vivante, +
      actions (Reprendre / Focus / Voir le topos). L'état vivant/rangé dérive
      d'`App.context.scene` et d'`Encounter` — jamais recopié sur le dossier.
      V4 (cockpit) : la Scène — le seul niveau où le temps tourne — n'est plus
      réduite à un badge. Le run VIVANT projette son état (round/passe + moteur
      + pouls du roster) ; le run RANGÉ affiche un résumé statique du bundle.
      Projection LECTURE SEULE (garde-fou K8) : rien n'est muté ici. */
  _runRow(run) {
    // Un seul prédicat pour « vivante / rangée » (Encounter.sceneStatus) —
    // partagé avec le poste de commandement, la carte de topos et la barre
    // de dossiers : un run dont une scène tourne est vivant ici aussi.
    const cible = Encounter.sceneTarget(run.id);
    const { status } = cible;
    const live = status === "live";
    const stashed = status === "stashed";
    const closed = Dossiers.isClosed(run.id);
    // Le run CLOS le dit avant tout le reste : sans ça, l'index montrait un run
    // joué il y a six mois exactement comme un run de ce soir.
    const liveBadge = live
      ? `<span class="play-live" title="Scène en cours"><span class="tb-crumb-live" aria-hidden="true"></span>En cours</span>`
      : closed
        ? `<span class="play-run-closed" title="Run débriefé et clos">✓ Clos</span>`
        : "";
    const resumeBtn = this._sceneActions(cible, { closeId: run.id });
    // Corps projeté : le vivant a la priorité (scène active) ; sinon le résumé
    // rangé ; sinon rien (run préparé sans scène encore jouée).
    const body = live ? this._liveSceneHtml() : stashed ? this._stashSummaryHtml(cible) : "";

    return `<div class="play-run${live ? " is-live vif" : stashed ? " is-stashed" : ""}${closed ? " is-closed" : ""}">
      <div class="cluster play-run-head">
        <button class="play-run-name" data-action="play-enter" data-dossier="${run.id}" title="Ouvrir « ${CardRenderer._esc(run.name)} » ici — poste de commandement">
          <span class="play-run-icon" aria-hidden="true">◆</span>${CardRenderer._esc(run.name)}
        </button>
        ${liveBadge}
        <span class="play-run-actions">${resumeBtn}</span>
      </div>
      ${body}
    </div>`;
  },

  /** Cockpit — projection de la scène VIVANTE (celle d'`App.context.scene`,
      qui EST `Encounter.state` : le tracker est mono-scène active). Round/passe
      + glyphe de moteur + une barre de vie par combattant, via les accesseurs
      neutres du module (`_rows()[].gauge`, `combatModel`) et `CardRenderer.lifeBar`
      — jamais de branche d'édition, aucune mutation. Vide si la scène n'a pas
      encore de combattant (repli sur la seule ligne de titre). */
  _liveSceneHtml() {
    const st = Encounter.state;
    if (!st || !st.combatants.length) return "";
    const rows = Encounter._rows();
    const passLabel = st.pass > 1 ? ` · P${st.pass}` : "";
    // Préréglage de moteurs de la scène (state.motors, neutre) — le glyphe
    // réutilise le vocabulaire établi (⚔ Combat / ⚡ Matrice), pas d'invention.
    const combat = (st.motors || ["combat"]).includes("combat");
    // Grammaire commune avec l'horloge d'intrusion : GAUCHE = moteur (⚔/⚡),
    // DROITE = pendule (round·passe). Mêmes classes `.play-motor-name/-bits`
    // que `_matrixClockHtml` → les deux lignes se lisent pareil.
    const social = combat && Encounter.register() === "social";
    const motorName = social ? "❝ Scène sociale" : combat ? "⚔ Combat" : "⚡︎ Matrice";
    const strip = rows
      .map((r) => {
        const plein = r.pnj?.name || r.name || "?";
        const name = CardRenderer._esc((social && Utils.parseName(plein).alias) || plein);
        // Une conversation montre comment chacun se tient, pas ses moniteurs.
        const bar = social
          ? `<span class="play-fighter-attitude">${CardRenderer._esc(CardRenderer.attitudeLine(r.pnj))}</span>`
          : CardRenderer.lifeBar(r.gauge, "play-life");
        return `<div class="cluster play-fighter"><span class="play-fighter-name">${name}</span>${bar}${this._presenceToggleHtml(r)}</div>`;
      })
      .join("");
    return `<div class="play-scene">
      <div class="cluster play-motor-line play-scene-meta">
        <span class="play-motor-name">${motorName}</span>
        ${social ? "" : `<span class="play-motor-bits"><span class="play-motor-clock">Round ${st.round}${passLabel}</span></span>`}
      </div>
      <div class="play-roster">${strip}</div>
    </div>`;
  },

  /** Contrôle de présence (RA/RV/astral) d'un participant, PILOTÉ PAR LA
      CAPACITÉ (décision utilisateur) : pas de projection astrale sans magie,
      un Éveillé ne va pas en RV, un esprit est astral de base ; RA = état off
      implicite. Détection par champs NEUTRES (type/attrs.MAG/spells/powers —
      posés à l'identique par les 4 modules) : aucune branche d'édition.
      `null` = pas de présence (CI native Matrice, drone, véhicule, ligne
      ad-hoc). Retourne `{ mode, def }` : `mode` = bascule spéciale proposée,
      `def` = état par défaut si le MJ n'a rien posé. */
  _presenceFor(r) {
    if (r.kind === "matrix") return null;
    const p = r.pnj;
    if (!p || p._adhoc || p.kind === "drone" || p.kind === "vehicule") return null;
    if (p.type === "spirit") return { mode: "astral", def: "astral" };
    // CODIR D10 (2026-09-04) : « RV » était offert à tout combattant de chair.
    // Au livre, la RV exige une interface neurale directe ET un module sim
    // (SR5 p.222 « Interface neurale directe » ; SR6 p.277 « Module sim ») —
    // ou la Résonance. C'est l'ÉDITION qui sait lire ça sur la fiche
    // (`presenceModes`, les quatre modules) : astral si éveillé, RV si la
    // fiche porte de quoi s'y brancher, rien pour la chair (RA implicite).
    const modes = App.getEditionModule(p.edition).presenceModes(p);
    if (modes.astral) return { mode: "astral", def: "ar" };
    if (modes.vr) return { mode: "vr", def: "ar" };
    return null;
  },

  /** Rend la bascule de présence d'une ligne : un seul bouton, le mode
      pertinent (RV ou Astral) ; allumé quand le participant y est. Le clic pose
      `data-next` (calculé ici selon le défaut de capacité — un esprit part
      allumé) → `Encounter.setPresence`. Vide si l'entité n'a pas de présence. */
  _presenceToggleHtml(r) {
    const pt = this._presenceFor(r);
    if (!pt) return "";
    const current = r.presence || pt.def;
    const on = current === pt.mode;
    const label = pt.mode === "astral" ? "Astral" : "RV";
    const next = on ? "ar" : pt.mode;
    const title = on
      ? `${label} — taper pour repasser en RA`
      : `Taper : passe en ${label}`;
    return `<button class="play-presence is-${pt.mode}${on ? " is-on" : ""}" data-action="play-presence" data-id="${r.pnjId}" data-next="${next}" title="${title}" aria-pressed="${on}">${label}</button>`;
  },

  /** Cockpit — résumé STATIQUE d'une rencontre rangée (pas de projection
      vivante : le bundle n'est pas restauré). Lu via l'accesseur propriétaire
      `EncounterStore.summary` (le format de clé du stash reste privé à
      ce store — prohibition n°2). */
  _stashSummaryHtml({ stash }) {
    if (!stash) return "";
    return `<div class="play-scene is-stashed">
      <span class="play-stash-note">${this._stashNote(stash)}</span>
    </div>`;
  },
  _stashNote(s) {
    const s_ = s.count > 1 ? "s" : "";
    return s.social ? `Rangée · ${s.count} présent${s_}` : `Rangée · ${s.count} combattant${s_} · round ${s.round}`;
  },

  /** « En jeu » — la scène visée en tête d'écran : son nom, ses gestes, puis ce
      qui s'y passe (vivante) ou où on l'a laissée (rangée). */
  _enjeuSceneHtml(run, cible) {
    const live = cible.status === "live";
    const corps = live
      ? this._liveSceneHtml() || `<p class="play-stash-note">Personne en scène.</p>`
      : `<p class="play-stash-note">${cible.stash ? this._stashNote(cible.stash) : "Pas encore lancée."}</p>`;
    return `<section class="play-enjeu${live ? " is-live vif" : ""}">
      <div class="cluster play-scene-head">
        <span class="play-scene-name">${CardRenderer._esc(Dossiers.nameOf(cible.id) || "?")}</span>
        <span class="cluster play-scene-tools">${this._sceneActions(cible, { primary: true, closeId: run.id })}</span>
      </div>
      ${corps}
    </section>`;
  },

  /** Ceux que l'étape JOUÉE par cette scène attend et qui n'y sont pas encore.
      L'étape est celle que la scène a notée : une scène libre n'attend
      personne, même si la trame en est restée quelque part. */
  _attendus(sceneId) {
    const trame = ScenarioStore.byRun(Dossiers.runOf(sceneId));
    const etape = trame && trame.sceneNodes.find((n) => n.id === Encounter.etapesDe(sceneId).at(-1));
    return this._dehors((etape && etape.castIds) || []);
  },
  /** Parmi ces fiches, celles qui peuvent entrer et ne sont pas en scène. */
  _dehors(ids) {
    const la = new Set([...((Encounter.state && Encounter.state.combatants) || []).map((c) => c.pnjId), ...Encounter.activeMatrixServerIds()]);
    return [...new Set(ids)].filter((x) => {
      const loc = PnjLookup.locate(x);
      return loc && loc.type !== "contact" && !la.has(x);
    });
  },

  /** Faire entrer quelqu'un, à un tap (⚔ / ⚡︎). D'abord ceux que l'étape
      attend ; le reste du casting du run est replié, sans passer pour attendu. */
  _entrantsHtml({ id, status }) {
    if (status !== "live") return "";
    const ici = this._attendus(id);
    const ailleurs = this._dehors(DossierBar.convenedIds(id, { includeAncestors: true })).filter((x) => !ici.includes(x));
    const puces = (ids) => `<div class="cluster play-cast-chips">${ids.map((x) => this._entityChipHtml(x)).join("")}</div>`;
    if (!ici.length && !ailleurs.length) return "";
    // Sans trame, personne n'est attendu nulle part : le casting reste à un tap.
    if (!ScenarioStore.byRun(Dossiers.runOf(id))) {
      const reste = ailleurs.slice(15);
      return `<section class="play-cast play-entrants">
        <div class="play-bloc-t">Pas encore en scène</div>${puces(ailleurs.slice(0, 15))}
        ${reste.length ? `<details class="play-pli" data-pli="entrants"><summary>${reste.length} de plus</summary>${puces(reste)}</details>` : ""}
      </section>`;
    }
    const entrent = ici.filter((x) => PnjLookup.locate(x).type !== "server");
    return `<section class="play-cast play-entrants">
      ${ici.length ? `<div class="cluster play-bloc-t">Attendus ici${entrent.length > 1 ? `<button type="button" class="btn-secondary btn-small" data-action="play-trame-toscene">Envoyer en scène</button>` : ""}</div>${puces(ici)}` : ""}
      ${ailleurs.length ? `<details class="play-pli" data-pli="entrants"><summary>Ailleurs dans le run (${ailleurs.length})</summary>${puces(ailleurs)}</details>` : ""}
    </section>`;
  },

  /** V4-b — Poste de commandement du run COURANT : un seul lieu pour la
      séance. Empile scène vivante (cockpit V4) + topos condensé + casting
      préparé + accès aux notes. Tout est PROJETÉ/DÉLÉGUÉ (RunGen, DossierBar,
      Encounter, Notebooks via Notepad) — Jouer n'est propriétaire d'aucune de
      ces données (garde-fous Kernel/Failsafe). */
  _runCommandHtml(run) {
    const cible = Encounter.sceneTarget(run.id);
    // ONGLETS — les jalons Préparation · En jeu · Clôture deviennent la
    // NAVIGATION entre les 4 parties (Briefing / Combat|Matrice / Clôture),
    // chacune affichée EN PLEIN. L'état LIVE est l'onglet par défaut ; le MJ peut
    // prévisualiser les autres. `_cockpitTab` = état d'UI transitoire, scopé au
    // run (pas de la donnée de jeu, pas de Storage). Le header + sa couleur
    // d'état suivent l'onglet (prépa froid · combat accent · matrice vert ·
    // clôture or) — toujours 0 branche d'édition (tout via `--state`).
    const liveState = this._cockpitState(run); // cold|social|combat|matrix (réel)
    // Rien ne tourne : l'onglet montre où l'on reprendra, pas un combat.
    const enjeuMotor = liveState === "cold" ? "attente" : liveState;
    const defaultTab = liveState === "cold" ? "prep" : "enjeu";
    const saved = this._cockpitTab && this._cockpitTab.run === run.id ? this._cockpitTab.tab : null;
    const tab = ["prep", "enjeu", "close"].includes(saved) ? saved : defaultTab;
    const headState = tab === "close" ? "close" : enjeuMotor;

    const trame = typeof ScenarioStore !== "undefined" ? ScenarioStore.byRun(run.id) : null;
    let body;
    if (tab === "prep") {
      // Avant la première scène, il n'y a qu'une page : pas d'onglets.
      const joue = cible.status !== "none" || Dossiers.scenesOf(run.id).length > 0 || Dossiers.isClosed(run.id);
      return `<div class="play-command is-prep">
        ${this._runBarreHtml(run)}
        ${joue ? this._cockpitJalonsHtml(run, tab) : ""}
        ${RunPage.html(run.id, this._noms)}
        ${trame || joue ? `<details class="play-pli run-pli" data-pli="run-scenes"${joue ? " open" : ""}><summary>Scènes</summary>${this._scenesHtml(run, cible)}</details>` : ""}
        ${trame && trame.sceneNodes.length ? `<details class="play-pli run-pli" data-pli="run-repetition"><summary>Et s'ils…</summary>${RepetitionBloc.html(trame)}</details>` : ""}
        <div class="cluster run-pied">
          <button type="button" class="btn-primary" data-action="play-jouer" data-dossier="${run.id}">Jouer</button>
          ${!joue && run.parentId && ((RunGen.forDossier(run.id)[0] || {}).pose || run.name === RunGen.SANS_NOM) ? `<button type="button" class="linklike" data-action="play-changer-job" data-dossier="${run.id}">Changer de job</button>` : ""}
        </div>
      </div>`;
    } else if (tab === "close") {
      // Clôture : le bilan en plein.
      body = this._clotureHtml(run.id);
    } else {
      // En jeu : le roster (la star) d'abord + la barre de trame + Horloges/Fronts.
      const drawers = [];
      if (trame && (trame.clocks || []).length)
        drawers.push(this._drawerHtml("Horloges", this._pressionSummary(trame), TrameBlocs.horlogesHtml(trame, { bare: true }), true));
      // Indices de la scène courante (+ flottants) — aide-mémoire d'enquête + coche « révélé ».
      const secrets = trame ? TrameBlocs.secrets(trame) : [];
      if (secrets.length)
        // Ouvert par défaut (comme Horloges) : le re-render de l'abonnement, après
        // une coche « révélé », ne replie pas le tiroir en cours d'usage.
        drawers.push(this._drawerHtml("Indices", TrameBlocs.indicesResume(trame, TrameBlocs.indices(trame)), TrameBlocs.indicesHtml(trame, secrets), true));
      if (trame && (trame.fronts || []).length) {
        // Lot C — coachmark « C'est quoi un Front ? » PROACTIF une fois.
        const teach = !this._frontCoachSeen();
        const frontsBody = (teach ? this._frontCoachHtml() : "") + TrameBlocs.frontsHtml(trame, { bare: true });
        drawers.push(this._drawerHtml("Fronts", TrameBlocs.frontsResume(trame), frontsBody, teach));
      }
      body =
        this._enjeuSceneHtml(run, cible) +
        this._matrixClockHtml() +
        this._entrantsHtml(cible) +
        (trame ? this._trameBarHtml(run, trame) : "") +
        (drawers.length ? `<div class="play-drawers">${drawers.join("")}</div>` : "");
    }

    return `<div class="rang">
      ${this._margeHtml(run, headState)}
      <div class="play-command is-${headState}">
        ${this._cockpitHeadHtml(run)}
        ${this._cockpitJalonsHtml(run, tab)}
        ${body}
      </div>
    </div>`;
  },

  /** Le retour à la campagne, et le menu ⋯ du run. */
  _runBarreHtml(run) {
    const esc = CardRenderer._esc;
    const parent = run.parentId ? Dossiers.get(run.parentId) : null;
    const d = `data-dossier="${run.id}"`;
    const t = RunGen.forDossier(run.id)[0];
    const trame = ScenarioStore.byRun(run.id);
    const ia = t && t.planUtile && typeof Settings !== "undefined" && Settings.getPortraitSettings().enabled;
    return `<div class="cluster run-barre">
      ${parent && parent.kind === "campaign" ? `<button type="button" class="linklike" data-action="play-enter" data-dossier="${parent.id}">${esc(parent.name)}</button>` : `<button type="button" class="linklike" data-action="play-index">Campagnes</button>`}
      ${this._menuHtml([
        ["play-briefing", "Donner aux joueurs", d],
        t && t.planUtile && ["play-map", "Plan des lieux", `data-id="${t.id}"`],
        ia && (t.planUrl ? ["", "Image du lieu", `data-portrait-preview="${esc(t.planUrl)}" data-portrait-caption="${esc(t.lieu || "")}"`] : ["play-plan", "Image du lieu (IA)", `data-id="${t.id}"`]),
        trame ? ["play-trame-open", "Schéma des scènes", `data-scenario="${trame.id}"`] : ScenarioStore.all().length > 0 && ["play-trame-link", "Prendre les scènes d'un autre schéma", d],
        ["play-relations-graph", "Liens entre PNJ", d],
        ["play-notes", "Mes notes", d],
        ["play-renommer", "Renommer", d],
      ])}
    </div>`;
  },
  /** Des noms qu'on touche pour ouvrir la fiche. */
  _noms(ids) {
    const esc = CardRenderer._esc;
    return ids
      .map((id) => PnjLookup.locate(id) && `<button type="button" class="play-nom" data-action="play-cast-consult" data-id="${id}">${esc(PnjLookup.locate(id).name)}</button>`)
      .filter(Boolean)
      .join(", ");
  },

  /** À CHAUD — la bande trame COMPACTE : fil PARCOURU (passé, linéaire) + étape
      courante + « Et ensuite ? » (la feuille de `Passage`) + le moment
      clé en vedette. Glanceable : le roster reste la star, juste dessous. */
  _trameBarHtml(run, sc) {
    if (!sc) return "";
    const esc = CardRenderer._esc;
    const head = `<div class="cluster play-trame-head">
      <span class="play-trame-title">${esc(sc.title)}</span>
      
    </div>`;
    const curId = sc.runtime && sc.runtime.currentSceneId;
    const cur = curId && sc.sceneNodes.find((n) => n.id === curId);
    if (!cur)
      return `<div class="play-trame">${head}<div class="cluster play-trame-body">${TrameBlocs.ensuite(sc) || `<span class="play-trame-note">Trame sans étape.</span>`}</div></div>`;
    const g = TrameBlocs.GLYPH[cur.type] || "●";
    const tint = TrameBlocs.TINT[cur.type];
    const tintBar = tint ? ` style="--tint:var(${tint})"` : "";
    const tintG = tint ? ` style="color:var(${tint})"` : "";
    const bang = cur.bang
      ? `<p class="play-trame-bang" data-arrow="${cur.arrow || ""}"><span class="play-trame-bang-arrow" aria-hidden="true">${cur.arrow === "hope" ? "↑" : cur.arrow === "fear" ? "↓" : "◆"}</span> ${esc(cur.bang)}</p>`
      : "";
    return `<div class="play-trame is-bar"${tintBar}>${head}
      <div class="cluster play-trame-bar">
        ${TrameBlocs.retour(sc)}${this._trailHtml(sc)}
        <span class="play-trame-cur-glyph" aria-hidden="true"${tintG}>${g}</span>
        <span class="play-trame-cur-title">${esc(cur.title || "(sans titre)")}</span>
        ${TrameBlocs.ensuite(sc)}
      </div>
      ${cur.body ? `<p class="play-trame-cur-body">${esc(cur.body)}</p>` : ""}
      ${bang}
    </div>`;
  },

  /** Le fil PARCOURU (runtime `ScenarioStore.visited`) rendu en glyphes de type —
      linéaire par construction : le passé effectivement joué, pas le plan (qui
      est un graphe branché ; l'avenir vit dans « Et ensuite ? »). */
  _trailHtml(sc) {
    const path = ScenarioStore.visited(sc);
    if (!path || path.length < 2) return "";
    const sep = '<span class="play-trail-sep" aria-hidden="true">›</span>';
    const parts = path
      .slice(0, -1)
      .map((nid) => {
        const n = sc.sceneNodes.find((x) => x.id === nid);
        if (!n) return "";
        const tint = TrameBlocs.TINT[n.type];
        return `<span class="play-trail-g"${tint ? ` style="color:var(${tint})"` : ""}>${TrameBlocs.GLYPH[n.type] || "●"}</span>`;
      })
      .filter(Boolean);
    return parts.length ? `<span class="play-trame-trail" title="Chemin parcouru">${parts.join(sep)}${sep}</span>` : "";
  },

  /** Un tiroir `<details>` — disclosure natif (affordance au repos + clavier ;
      son état ouvert survit aux ± grâce au patch-in-place). */
  _drawerHtml(word, sum, inner, open) {
    return `<details class="play-drawer"${open ? " open" : ""}>
      <summary class="cluster"><span class="play-drawer-word">${word}</span><span class="play-drawer-sum">${sum}</span><span class="play-drawer-chev" aria-hidden="true">▸</span></summary>
      <div class="play-drawer-body">${inner}</div>
    </details>`;
  },

  /** Résumé glanceable des Horloges (compte + la plus chaude) pour le sommaire du tiroir. */
  _pressionSummary(sc) {
    const clocks = sc.clocks || [];
    let top = null;
    for (const c of clocks) {
      const fill = ScenarioStore.clockFill(sc, c.id);
      const ratio = c.segments ? fill / c.segments : 0;
      if (!top || ratio > top.ratio) top = { title: c.title, fill, seg: c.segments, ratio };
    }
    return top ? `${clocks.length} · ${CardRenderer._esc(top.title || "horloge")} ${top.fill}/${top.seg}` : `${clocks.length}`;
  },

  _FRONT_COACH_KEY: "cockpit_front_coach_seen",
  _frontCoachSeen() {
    return typeof Storage !== "undefined" && Storage.getGlobal(this._FRONT_COACH_KEY, false) === true;
  },
  /** Lot C — le coachmark première rencontre : enseigne « Front » sans jargon.
      « Compris » pose le drapeau global (via Storage — prohibition n°2) → il ne
      revient plus. Proactif « une fois » : le tiroir Fronts s'ouvre tant que non vu. */
  _frontCoachHtml() {
    return `<div class="cluster play-front-coach">
      <span class="play-front-coach-i" aria-hidden="true">ⓘ</span>
      <div class="play-front-coach-txt"><b>Un Front</b>, c'est un danger organisé — souvent une faction — qui avance vers une catastrophe, étape par étape. À vous de le ralentir.
        <button class="btn-secondary btn-small" data-action="play-front-coach-ok">Compris</button></div>
    </div>`;
  },

  /* ============================================================
     INDICES en cockpit — le calque d'enquête (◇ Indices de l'atelier) à la
     TABLE : les indices de la scène courante + les flottants (révélables
     partout), chacun cochable « révélé » (état de PARTIE, `setClueRevealed`,
     qui émet → l'abonnement re-rend). Aide-mémoire pour la règle des 3 indices.
     ============================================================ */
  /** Abonnement live à ScenarioStore : quand Jouer est visible et qu'une trame
      change (bifurcation au cockpit OU édition à l'atelier), re-projeter le
      poste. Debounce léger : coalesce les salves (frappe de titre à l'atelier).
      Guardé sur le panneau actif → 0 travail quand Jouer est masqué. */
  _onScenarioChange() {
    // Un ± local peint le DOM en place (feel joué + état ouvert des tiroirs
    // préservé) et pose ce drapeau le temps de la mutation : on n'écrase pas son
    // travail par un re-render complet. Les changements EXTERNES (atelier) ne le
    // posent pas → re-render normal.
    if (TrameBlocs.enCours) return;
    const panel = document.getElementById("panel-play");
    if (!panel || !panel.classList.contains("active")) return;
    clearTimeout(this._trameRenderT);
    this._trameRenderT = setTimeout(() => this.render(), 60);
  },

  /** B1 — l'ÉTAT de la coquille Cockpit, dérivé de champs NEUTRES (aucune
      branche d'édition) : `cold` au repos · `combat` quand une scène de ce run
      tourne avec un moteur de combat · `matrix` quand la scène est pilotée par
      la Matrice (preset sans combat, ou serveur en jeu). Précédence combat >
      Matrice : quand le roster ET une intrusion tournent, la coquille reste
      chaude (le combat prend l'écran, maquette « Cockpit — Combat »). */
  _cockpitState(run) {
    const live = Encounter.sceneStatus(run.id) === "live";
    if (!live) return "cold";
    const motors = (Encounter.state && Encounter.state.motors) || ["combat"];
    if (motors.includes("combat")) return Encounter.register() === "social" ? "social" : "combat";
    if (motors.includes("matrix") || Encounter.matrixMotorSummary().length) return "matrix";
    return "combat";
  },

  /** B1 — la barre d'état de la coquille : une pastille (pulse en live, piloté
      CSS) + un libellé qui dit le moment d'un coup d'œil. Lecture seule, projetée
      d'`Encounter`/`App.context` — Jouer ne possède rien. */
  /** La MARGE du poste (DESIGN-SYSTEM § 5) : cote, état, compteurs. Tout ce qui
      SITUE la partie, à la même place sur chaque écran. La cote est celle de la
      scène vivante si elle appartient à ce run, sinon celle du run. */
  _margeHtml(run, state) {
    const esc = CardRenderer._esc;
    const glyph = { combat: "⚔", social: "❝", matrix: "⚡︎", close: "✓" }[state] || "◈";
    const name = { combat: "Combat", social: "Scène sociale", attente: "En pause", matrix: "Matrice", close: "Débriefing" }[state] || "Préparation";
    const live = App.context.scene;
    const cote = Dossiers.coteOf(live && Dossiers.runOf(live) === run.id ? live : run.id);
    return `<div class="marge play-marge is-${state}">
      ${cote ? `<span class="cote" title="${esc(cote.title)}">${esc(cote.text)}</span>` : ""}
      <span class="pch-state"><span class="pch-dot" aria-hidden="true"></span><span aria-hidden="true">${glyph}</span>${name}</span>
      ${this._cockpitCells(run, state)}
    </div>`;
  },
  /** Le HEADER du cockpit : le run, sa campagne, et le carnet. L'action de
      scène vit avec la scène, pas ici. */
  _cockpitHeadHtml(run) {
    const esc = CardRenderer._esc;
    const parent = run.parentId && typeof Dossiers !== "undefined" ? Dossiers.get(run.parentId) : null;
    const camp =
      parent && parent.kind === "campaign"
        ? `<button class="camp-lien" data-action="play-enter" data-dossier="${parent.id}" title="Ouvrir la page de la campagne">❖ ${esc(parent.name)}</button>`
        : "◆ hors campagne";
    return `<div class="cluster play-cockpit-head">
      <span class="pch-run"><span class="panel-title pch-name">${esc(run.name)}</span><span class="pch-camp">${camp}</span></span>
      <span class="cluster pch-tools"><button class="btn-secondary btn-small" data-action="play-notes" data-dossier="${run.id}" title="Ouvrir le carnet de ce run">✎ Notes</button></span>
    </div>`;
  },
  /** Compteurs de la marge, par partie active. */
  _cockpitCells(run, state) {
    const cell = (n, l) => `<span class="pch-cell"><span class="l">${l}</span> <span class="n">${n}</span></span>`;
    const st = Encounter.state;
    if (state === "combat") {
      return cell(st ? st.round : 1, "Round") + cell(st && st.pass ? st.pass : 1, "Passe") + cell(st ? st.combatants.length : 0, "En scène");
    }
    if (state === "social") return cell(st ? st.combatants.length : 0, "Présents");
    if (state === "matrix") {
      const s = Encounter.matrixMotorSummary();
      const turn = s.reduce((m, x) => Math.max(m, x.turn || 0), 0);
      const ic = s.reduce((a, x) => a + (x.activeIC || 0), 0);
      return cell(turn || 1, "Tour") + cell(ic, "CI") + cell(s.length, s.length > 1 ? "Serveurs" : "Serveur");
    }
    return "";
  },
  /** Les jalons = ONGLETS cliquables (Préparation · En jeu · Clôture) : taper
      bascule la partie affichée EN PLEIN (`play-cockpit-tab`) ; l'onglet actif
      est surligné. « En jeu » montre le moteur live (Combat ou Matrice). */
  _cockpitJalonsHtml(run, tab) {
    return `<div class="cluster play-cockpit-jalons" role="tablist">${[["prep", "Préparation"], ["enjeu", "En jeu"], ["close", "Débriefing"]]
      .map(([id, label]) => `<button class="play-jalon${id === tab ? " is-now" : ""}" role="tab" aria-selected="${id === tab}" data-action="play-cockpit-tab" data-dossier="${run.id}" data-tab="${id}">${label}</button>`)
      .join("")}</div>`;
  },

  /** Clôture (§4.2) — le débrief comme un BILAN qui fait plaisir (couleur d'état
      OR). Le détail chiffré (paie/karma/réputation/retombées → `Campaign` +
      `Notebooks`) reste la propriété de `Debrief` (VIS-7) : ici on MONTRE ce que
      le run a laissé côté fiction, puis on invite au bilan.

      Le titre promettait « ce que ce run a laissé » et affichait quatre
      étiquettes littérales qui ne lisaient AUCUNE donnée — un run joué six
      heures et un run vide y étaient identiques. Ce n'était ni un vide primo ni
      un vide filtré (DESIGN-SYSTEM § 6.7) mais du décor, et le décor apprend à
      l'œil à ne plus regarder la zone. On lit désormais `WorldState.beatsForRun`
      — PULL pur, même appel que `Debrief._beatsHtml` (`debrief.js:162`), donc
      zéro donnée neuve, zéro store, aucune branche d'édition.

      Classes `.debrief-beat*` RÉUTILISÉES telles quelles (sélecteurs globaux,
      non scopés à la modale) : même objet, même peau des deux côtés — le design
      system interdit une classe neuve quand un composant existant convient.

      Trois états distincts, jamais confondus : des beats → on les liste ·
      une trame liée mais rien de traversé → on dit quoi faire pour en produire ·
      aucune trame → on le dit et on rappelle les axes du débrief (le run reste
      débriefable, `Debrief` gère l'équipe vide). Le CTA est toujours présent :
      clore est le geste de fin de run, même sur un run peu joué. */
  _clotureHtml(runId) {
    const esc = CardRenderer._esc;
    const beats = typeof WorldState !== "undefined" ? WorldState.beatsForRun(runId) : [];
    const moments = beats.length
      ? `<ul class="stack debrief-beats">${beats
        .map((b) => {
          const tone = b.arrow === "hope" ? "is-hope" : b.arrow === "fear" ? "is-fear" : "";
          const glyph = b.arrow === "hope" ? "↑" : b.arrow === "fear" ? "↓" : "◆";
          const scene = b.title ? `<span class="debrief-beat-scene">${esc(b.title)}</span>` : "";
          const bang = b.bang ? `<span class="debrief-beat-bang">${esc(b.bang)}</span>` : "";
          return `<li class="cluster debrief-beat ${tone}"><span class="debrief-beat-arrow" aria-hidden="true">${glyph}</span> ${scene}${scene && bang ? " — " : ""}${bang}</li>`;
        })
        .join("")}</ul>`
      : "";
    const corps = Debrief.resumeHtml(runId) + moments || `<p class="play-stash-note">Rien de noté pour l'instant.</p>`;

    return `<div class="play-cloture">
      <div class="play-cloture-head">Ce que ce run a laissé</div>
      ${corps}
      <div class="cluster play-cloture-cta">
        <button class="btn-primary btn-small" data-action="play-debrief" data-dossier="${runId}" title="Débrief : ce que ce run a laissé (paie, karma, réputation, retombées)">✓ Faire le débrief</button>
        <span class="play-cloture-note">Versé au carnet et au registre.</span>
      </div>
      ${this._seanceHtml(runId)}
    </div>`;
  },

  /** Le run est clos : les factions de sa campagne ont peut-être bougé. */
  _seanceHtml(runId) {
    let n = Dossiers.isClosed(runId) && Dossiers.get(runId);
    while (n && n.kind !== "campaign") n = n.parentId ? Dossiers.get(n.parentId) : null;
    return n ? CampaignPage._seanceHtml(n.id, CampaignView.faits(this._campagneDe(n)).aRepondre) : "";
  },

  /** Horloge d'intrusion (V4-b · b) : projette le moteur Matrice de la scène —
      un serveur en jeu affiche son état de pression (alerte, tour, CI déployées)
      d'un coup d'œil, sans ouvrir le tiroir. Champs NEUTRES uniquement
      (`Encounter.matrixMotorSummary`) ; le détail par édition (Surveillance/DIEU)
      reste au tiroir. Tap = ouvrir le tiroir Matrice. Vide hors intrusion. */
  _matrixClockHtml() {
    const servers = Encounter.matrixMotorSummary();
    if (!servers.length) return "";
    const lines = servers
      .map((s) => {
        // Même grammaire que la ligne Combat : GAUCHE = moteur (⚡ serveur),
        // DROITE = pendule (alerte · tour · CI). Classes `.play-motor-*` partagées.
        const bits = [
          s.alerted
            ? `<span class="play-mx-alert">⚠ Alerte</span>`
            : `<span class="play-motor-clock">Lié</span>`,
        ];
        if (s.turn > 0) bits.push(`<span class="play-motor-clock">Tour ${s.turn}</span>`);
        if (s.activeIC > 0)
          bits.push(`<span class="play-motor-clock">${s.activeIC} CI</span>`);
        return `<button class="cluster play-motor-line play-mx-row" data-action="play-matrix" title="Ouvrir le tiroir Matrice (Surveillance, CI, marks)">
          <span class="play-motor-name">⚡︎ ${CardRenderer._esc(s.name)}</span>
          <span class="play-motor-bits">${bits.join("")}</span>
        </button>`;
      })
      .join("");
    return `<div class="stack play-matrix">${lines}</div>`;
  },

  /** Le briefing joueurs du topos : Jouer réunit ce que le panneau ne connaît
      pas (nom du run, campagne, casting) ; RunGen persiste. Casting : les PNJ
      et contacts, jamais les PJ ni les serveurs. */
  _ouvrirBriefing(id) {
    const topos = RunGen.trouver(id);
    if (!topos) return;
    const run = Dossiers.get(topos.dossierId);
    const parent = run && run.parentId ? Dossiers.get(run.parentId) : null;
    const cote = Dossiers.coteOf(topos.dossierId);
    const gens = [...this._inheritedConvokes(topos.dossierId), ...Dossiers.convokesOf(topos.dossierId).filter(Boolean)]
      .filter((c) => c.ref === "entity" && ["pnj", "contact"].includes(PnjLookup.locate(c.id)?.type))
      .map((c) => ({ id: c.id, nom: this._castNom(c) }));
    BriefingPanel.open({
      topos,
      gens,
      contexte: {
        titre: run ? run.name : "",
        campagne: parent && parent.kind === "campaign" ? parent.name : "",
        cote: cote ? cote.text : "",
        plan: !!topos.planUtile,
      },
      planSvg: () => RunGen.planJoueurs(id),
      edition: App.editionModule.id,
      fontes: App.editionModule.briefingFontes,
      onChange: (reglages) => RunGen.setBriefing(id, reglages),
    });
  },

  /** Les PUCES d'un casting, RENDUES PAR RÉFÉRENCE (Fil B · §4.2). Le run/scène
      convoque le Monde (`node.convokes`) : une Faction reste UNE unité, dépliée,
      les entités directes sont des puces, et ce que les ancêtres convoquent
      descend en « hérité » (grisé). Chaque membre : tap = consulter ; PNJ/PJ
      portent ⚔ « envoyer en scène », serveurs ⚡︎ « mettre en jeu ». Toujours
      dans un pli : au repos l'écran dit des noms (`_castingHtml`) ou un écart. */
  _castPucesHtml(scopeId) {
    const direct = Dossiers.convokesOf(scopeId).filter(Boolean);
    const inScene = new Set(
      ((Encounter.state && Encounter.state.combatants) || []).map((c) => c.pnjId),
    );
    const ctx = { inScene, inMatrix: new Set(Encounter.activeMatrixServerIds()) };
    // Ordre spec §4.2 : [hérité] [Factions directes] [entités directes].
    return (
      this._inheritedConvokes(scopeId).map((c) => this._castRefChip(c, { ...ctx, inherited: true })).join("") +
      ["faction", "entity"]
        .map((ref) => direct.filter((c) => c.ref === ref).map((c) => this._castRefChip(c, ctx)).join(""))
        .join("")
    );
  },
  /** « ＋ Casting » (→ ConvokePicker). UN SEUL par nœud à l'écran : le picker
      s'ancre sur lui après chaque coche (`ConvokePicker._trigger`). */
  _convoquerBtn(scopeId) {
    return `<button class="play-cast-convoke" data-action="play-cast-convoke" data-dossier="${scopeId}" title="Qui peut apparaître dans « ${CardRenderer._esc(Dossiers.nameOf(scopeId) || "?")} » : une fiche ou une faction">＋ Casting</button>`;
  },
  /** VIS-15 B4 — le graphe des relations scopé au casting. */
  _liensBtn(scopeId) {
    return `<button class="btn-secondary btn-small" data-action="play-relations-graph" data-dossier="${scopeId}" title="Voir les liens du casting en graphe">◈ Liens</button>`;
  },
  /** Nom court d'une ref de casting : l'alias, sinon le nom ; "" si elle ne
      résout plus rien. */
  _castNom(c) {
    if (c.ref === "faction") {
      const f = typeof FactionStore !== "undefined" ? FactionStore.get(c.id) : null;
      return f ? f.name || "Faction" : "";
    }
    const loc = PnjLookup.locate(c.id);
    return loc ? Utils.parseName(loc.name).alias || loc.name : "";
  },

  /** Le casting d'une SCÈNE : elle hérite de tout celui du run, donc sa ligne ne
      dit que l'ÉCART (« Même casting, + 2 : Slash, Nail »). Déplié : tout le
      monde, et de quoi convoquer sur elle seule. */
  _castPliHtml(sceneId) {
    const plus = Dossiers.convokesOf(sceneId).filter(Boolean).map((c) => this._castNom(c)).filter(Boolean);
    const herite = this._inheritedConvokes(sceneId).some((c) => this._castNom(c));
    const noms = CardRenderer._esc(plus.slice(0, 4).join(", ")) + (plus.length > 4 ? "…" : "");
    const dit = herite
      ? plus.length ? `Même casting, + ${plus.length} : ${noms}` : "Même casting"
      : plus.length ? noms : "Personne au casting";
    return `<details class="play-pli" data-cast="${sceneId}" data-pli="cast-${sceneId}">
      <summary>${dit}</summary>
      <div class="cluster play-cast-chips">${this._castPucesHtml(sceneId)}${this._convoquerBtn(sceneId)}${herite || plus.length ? this._liensBtn(sceneId) : ""}</div>
    </details>`;
  },

  /** Les convokes HÉRITÉS d'un nœud : ceux de ses ancêtres (campagne au-dessus du
      run), dédupliqués contre les convokes directs (le direct l'emporte). Refs
      brutes (pas aplaties) pour rendre une Faction héritée comme telle. */
  _inheritedConvokes(scopeId) {
    if (typeof Dossiers === "undefined") return [];
    const seen = new Set((Dossiers.convokesOf(scopeId) || []).map((c) => `${c.ref}:${c.id}`));
    const out = [];
    let node = Dossiers.get(scopeId);
    node = node && node.parentId ? Dossiers.get(node.parentId) : null;
    for (let i = 0; node && i < 50; i++) {
      for (const c of Dossiers.convokesOf(node.id)) {
        if (!c) continue;
        const k = `${c.ref}:${c.id}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(c);
      }
      node = node.parentId ? Dossiers.get(node.parentId) : null;
    }
    return out;
  },

  /** Une puce de casting depuis un convoke (ref entité → chip, ref faction →
      chip dépliable). Point d'entrée unique du rendu par référence. */
  _castRefChip(c, opts) {
    if (!c) return "";
    if (c.ref === "faction") return this._factionChipHtml(c.id, opts);
    if (c.ref === "entity") return this._entityChipHtml(c.id, opts);
    return "";
  },

  /** Une puce d'ENTITÉ (PNJ/PJ/contact/serveur). Résolution neutre par
      `PnjLookup.locate` (nom + type, 0 branche d'édition) ; l'action dépend du
      type : ⚔ scène (PNJ/PJ) · ⚡︎ Matrice (serveur) · rien (contact). Sert les
      entités directes ET les membres d'une Faction. `inherited` la grise. */
  _entityChipHtml(id, { inScene, inMatrix, inherited } = {}) {
    const loc = typeof PnjLookup !== "undefined" ? PnjLookup.locate(id) : null;
    if (!loc) return "";
    const mode = { pnj: "scene", pj: "scene", contact: null, server: "server" }[loc.type];
    const name = CardRenderer._esc(loc.name);
    let action = "";
    if (mode === "scene") {
      action =
        inScene && inScene.has(id)
          ? `<span class="play-cast-in" title="Déjà en scène">en scène</span>`
          : `<button class="play-cast-add" data-action="play-cast-toscene" data-id="${id}" title="Envoyer « ${name} » en scène" aria-label="Envoyer en scène">⚔</button>`;
    } else if (mode === "server") {
      action =
        inMatrix && inMatrix.has(id)
          ? `<span class="play-cast-in" title="Serveur en jeu dans la scène">⚡︎ en jeu</span>`
          : `<button class="play-cast-add" data-action="play-cast-server" data-id="${id}" title="Mettre « ${name} » en jeu (moteur Matrice)" aria-label="Mettre en jeu (Matrice)">⚡︎</button>`;
    }
    const cls = inherited ? "play-cast-chip is-inherited" : "play-cast-chip";
    const inhTitle = inherited ? ' title="Au casting de la campagne"' : "";
    return `<span class="${cls}"${inhTitle}><button class="play-cast-name" data-action="play-cast-consult" data-id="${id}" title="Consulter « ${name} »">${name}</button>${action}</span>`;
  },

  /** Une puce de FACTION convoquée : `<details>` natif (0 handler inline, chevron
      piloté par `[open]` — patron `.wn-more` de VIS-6). Le résumé = pastille
      couleur + nom + compte de membres ; le corps déplie les membres (chips
      d'entité, avec leur ⚔/⚡︎). Restaure l'identité perdue par l'aplatissement. */
  _factionChipHtml(factionId, { inScene, inMatrix, inherited } = {}) {
    const f = typeof FactionStore !== "undefined" ? FactionStore.get(factionId) : null;
    if (!f) return "";
    const name = CardRenderer._esc(f.name || "Faction");
    const members = Array.isArray(f.members) ? f.members : [];
    const dot = `<span class="play-cast-fdot"${f.color ? ` style="background:${CardRenderer._esc(f.color)}"` : ""}></span>`;
    const inh = inherited ? `<span class="play-cast-inh">hérité</span>` : "";
    const body = members
      .map((id) => this._entityChipHtml(id, { inScene, inMatrix }))
      .filter(Boolean)
      .join("");
    const cls = inherited ? "play-cast-faction is-inherited" : "play-cast-faction";
    return `<details class="${cls}" open>
      <summary class="play-cast-fsum">${dot}<span class="play-cast-fname">${name}</span><span class="play-cast-fcount">${members.length}</span>${inh}<span class="play-cast-fchev" aria-hidden="true">▾</span></summary>
      <div class="cluster play-cast-fmembers">${body || `<span class="play-cast-fempty">Faction vide</span>`}</div>
    </details>`;
  },

  /** VIS-16 étape 2 — les SCÈNES d'un run, une ligne chacune : sa cote, son nom,
      où elle en est, l'écart de son casting. L'action pleine de l'écran est
      « Jouer », au pied de la page. Un run sans scène, ou dont la rencontre se joue
      à son propre niveau, a sa ligne à lui. Dessous, les étapes de la trame
      qu'on peut jouer ; le reste de la trame est replié. Tout est projeté. */
  _scenesHtml(run, cible) {
    const { trame, ouvertes, reste } = Passage.suite(run.id);
    const suites = ouvertes.filter((o) => !o.scene); // une étape jouée EST sa scène
    // Un run jamais lancé qui a une trame commence par sa première étape : sa
    // scène à lui n'a pas de ligne.
    const etapeDAbord = cible.id === run.id && cible.status === "none" && suites.length > 0;
    const caste = (noeud) =>
      `<button type="button" class="btn-secondary btn-small" data-action="play-trame-cast" data-scenario="${trame.id}" data-node="${noeud.id}" title="Choisir qui attend à cette étape">＋ Casting</button>`;
    const ici = cible.status === "live";
    const lignes = suites
      .map((o, i) => Passage.ligneHtml(run.id, trame, o, { ici, plus: caste(o.noeud) }))
      .join("");
    const scenes = Dossiers.scenesOf(run.id);
    const rangee = (n) => this._sceneRowHtml(n, cible, run.id);
    const auRun = cible.id === run.id && !etapeDAbord ? rangee(run) : "";
    return `<div class="play-scenes">
      ${auRun}${scenes.map(rangee).join("")}
      ${lignes ? `<h3 class="suite-titre">${trame.runtime && trame.runtime.currentSceneId ? "Et ensuite ?" : "Pour commencer"}</h3>${lignes}` : ""}
      ${Passage.resteHtml(run.id, trame, reste, { ici, plus: caste })}
      <button class="btn-secondary btn-small" data-action="play-add-scene" data-dossier="${run.id}" title="Ajouter une scène à ce run">＋ Nouvelle scène</button>
    </div>`;
  },
  _sceneRowHtml(node, cible, runId) {
    const esc = CardRenderer._esc;
    const id = node.id;
    const visee = id === cible.id;
    const status = visee ? cible.status : Encounter.sceneStatus(id);
    const live = status === "live";
    const auRun = id === runId;
    const cote = auRun ? null : Dossiers.coteOf(id);
    const st = Encounter.state;
    const etat = live
      ? `En cours · ${st.combatants.length} en scène${Encounter.register() === "social" ? "" : ` · round ${st.round}`}`
      : status === "stashed" ? this._stashNote(EncounterStore.summary(id)) : "";
    const nom = esc(node.name);
    return `<div class="play-scene-row${live ? " is-live vif" : ""}">
      <div class="cluster play-scene-head">
        ${cote ? `<span class="play-scene-cote" title="${esc(cote.title)}">${esc(cote.text.split(" · ").pop())}</span>` : ""}
        <span class="play-scene-name">${auRun ? "Scène du run" : nom}</span>
        <span class="cluster play-scene-tools">
          ${this._sceneActions({ id, status }, { closeId: visee ? runId : id })}
          ${auRun ? "" : `<button class="btn-icon-tiny" data-action="play-scene-map" data-id="${id}" title="Plan de lieu de « ${nom} »" aria-label="Plan de lieu">▦</button><button class="btn-icon-tiny" data-action="play-notes" data-dossier="${id}" title="Carnet de « ${nom} »" aria-label="Carnet">✎</button>`}
        </span>
      </div>
      ${etat ? `<p class="play-stash-note">${etat}</p>` : ""}
      ${auRun ? "" : this._castPliHtml(id)}
    </div>`;
  },

  _preparerBtn(campId, primary = false) {
    return `<button class="${primary ? "btn-primary" : "btn-secondary"} btn-small" data-action="play-preparer" data-dossier="${campId}">＋ Préparer un run</button>`;
  },
  _projetEnRun(campId, cle) {
    const run = EntreSeances.enRun(this._campagneDe(Dossiers.get(campId)), cle, () => this.render());
    if (run) this._entrer(run.id);
  },
  _entrer(id) {
    this._choix = null;
    this._index = false;
    DossierBar.select(id);
    this.render();
    this._haut();
  },
};

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.Play = Play;
