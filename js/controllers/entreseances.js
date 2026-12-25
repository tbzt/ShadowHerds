"use strict";

/* ============================================================
   ENTRE DEUX SÉANCES — les factions de la campagne avancent, si le MJ le dit.
   ------------------------------------------------------------
   Une feuille ouverte depuis la page de campagne. Chaque faction croisée y a sa
   ligne : pourquoi elle bougerait (`Projets.factions`), et un choix qui part de
   « Rien ». Tout reste un brouillon jusqu'à « Valider » ; fermer n'écrit rien.
   Ce qui est validé part d'un bloc et s'annule d'un bloc : projet et avis
   (`ProjetStore`), un événement par pas dans la chronologie (`ChronicleStore`),
   le run né d'un projet abouti (`RunGen.lancerProjet`).

   Réservé au MJ. Contrôleur-feuille, même patron que `Debrief`.
   ============================================================ */
import { ChronicleStore } from "../core/chroniclestore.js";
import { FactionStore } from "../core/factionstore.js";
import { ProjetStore } from "../core/projetstore.js";
import { Utils } from "../core/utils.js";
import { Avis } from "../rules/avis.js";
import { CampaignView } from "../rules/campaignview.js";
import { Projets } from "../rules/projets.js";
import { ToposCatalog } from "../rules/toposcatalog.js";
import { WorldState } from "../rules/worldstate.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { FocusTrap } from "../widgets/kit/focustrap.js";
import { RunGen } from "./rungen.js";

const plat = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(les |le |la |l'|une |un )/, "").trim();

export const EntreSeances = {
  _el: null,
  _releaseTrap: null,
  _camp: null, // { id, racine, runs } — la même forme que la page de campagne
  _joues: [],
  _lignes: [], // [{ cle, nom, raisons, avant, p, geste, texte, neuve? }] : le brouillon
  _refaire: null,

  open(campagne, refaire) {
    this._camp = campagne;
    this._refaire = refaire;
    this._joues = CampaignView.runs(campagne).filter((r) => r.joue);
    this._lignes = Projets.factions(campagne.id, this._joues).map((f) => this._ligne(f));
    const overlay = this._ensure();
    this._rendre();
    overlay.classList.add("open");
    this._releaseTrap = FocusTrap.activate(overlay.querySelector(".modal"));
    requestAnimationFrame(() => {
      const el = overlay.querySelector(".seance-f button, .seance-ajout input");
      if (el) el.focus({ preventScroll: true });
      overlay.querySelector(".modal-body").scrollTop = 0;
    });
  },
  hide() {
    if (this._el) this._el.classList.remove("open");
    if (this._releaseTrap) this._releaseTrap();
    this._releaseTrap = null;
    this._lignes = [];
  },

  _ligne({ cle, nom, raisons = [], projet = null }, plus = {}) {
    const p = projet ? structuredClone(projet) : { but: "", etapes: [], fait: 0, avis: null };
    return { cle, nom, raisons, avant: projet, p, geste: "", texte: "", ...plus };
  },
  _trouver(cle) {
    return this._lignes.find((l) => l.cle === cle);
  },
  /** Les pas possibles d'une ligne. « Rien » est toujours là, et enfoncé au départ. */
  _gestes({ p }) {
    const lance = p.runId && Dossiers.has(p.runId);
    return [
      ...(p.but && p.etapes.length && !lance
        ? [
            ProjetStore.abouti(p) ? { key: "run", label: "En faire un run" } : { key: "avancer", label: "Avancer" },
            ...(p.fait ? [{ key: "reculer", label: "Reculer" }] : []),
          ]
        : []),
      { key: "autre", label: "Autre chose" },
      { key: "", label: "Rien" },
    ];
  },

  /* ---- Rendu ---- */
  _rendre() {
    const esc = Utils.escHtml;
    const neufs = Projets.sansReponse(this._camp.id, this._joues);
    const [vives, calmes] = [[], []];
    for (const l of this._lignes) (l.raisons.length || l.neuve || Projets.enCours(l.avant) ? vives : calmes).push(l);
    const noms = [
      ...Object.values(ToposCatalog.factions).map((f) => Projets.nom(f.key)),
      ...FactionStore.all().filter((f) => f && !f.anchor && f.campagne === this._camp.racine).map((f) => f.name),
    ].sort((a, b) => plat(a).localeCompare(plat(b)));
    this._el.querySelector("#seance-title").textContent = neufs.length ? "Entre deux séances" : "Factions";
    this._el.querySelector(".modal-body").innerHTML = `
      <p class="seance-tete">Rien ne bouge avant votre validation.</p>
      ${vives.map((l) => this._ligneHtml(l)).join("")}
      ${this._lignes.length ? "" : `<p class="seance-tete">Aucune faction croisée pour l'instant.</p>`}
      ${calmes.length ? `<details class="play-pli"${vives.length ? "" : " open"}><summary>${vives.length ? "Autres factions croisées" : "Factions croisées"} (${calmes.length})</summary>${calmes.map((l) => this._ligneHtml(l)).join("")}</details>` : ""}
      <form class="cluster seance-ajout">
        <input type="text" maxlength="80" autocomplete="off" list="seance-noms" placeholder="Une autre faction" aria-label="Nom d'une autre faction">
        <datalist id="seance-noms">${noms.map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
        <button type="submit" class="btn-secondary btn-small">Ajouter</button>
      </form>`;
  },
  _ligneHtml(l) {
    const esc = Utils.escHtml;
    const { p } = l;
    const abouti = ProjetStore.abouti(p);
    const suite = p.runId && Dossiers.nameOf(p.runId);
    const prochaine = abouti
      ? suite ? `Un run en est né : ${suite}.` : "Le projet aboutit."
      : p.etapes[p.fait] ? `Ensuite : ${p.etapes[p.fait]}` : "";
    const boutons = (attr, nom, choix, choisi) =>
      `<span class="debrief-choix" role="group" aria-label="${esc(nom)}">${choix
        .map((c) => `<button type="button" class="debrief-choix-btn" ${attr}="${c.key}" aria-pressed="${c.key === (choisi || "")}">${c.label}</button>`)
        .join("")}</span>`;
    const plan = Projets.duFront(l.cle, this._joues);
    const tirer = `<button type="button" class="btn-secondary btn-small" data-seance="tirer">${p.but ? "⟳ Un autre projet" : "＋ Tirer un projet"}</button>`;
    const reprendre = plan && plan.but !== p.but ? `<button type="button" class="btn-secondary btn-small" data-seance="reprendre">Reprendre son plan du run</button>` : "";
    const neuf = !p.but || suite || l.tire;
    return `<section class="seance-f" data-cle="${esc(l.cle)}">
      <div class="seance-haut"><h3 class="seance-nom">${esc(l.nom)}</h3>
      ${p.but ? `<p class="seance-but">${esc(p.but)}${p.etapes.length ? `, <span>${Projets.ou(p)}</span>` : ""}</p>` : ""}
      ${l.raisons.length ? `<p class="seance-pq">${esc(l.raisons.join(" "))}</p>` : ""}
      ${prochaine ? `<p class="seance-pq">${esc(prochaine)}</p>` : ""}
      ${neuf ? `<div class="cluster">${tirer}${reprendre}</div>` : ""}
      ${boutons("data-geste", `Que fait cette faction : ${l.nom}`, this._gestes(l), l.geste)}
      ${l.geste === "autre" ? `<input type="text" class="seance-texte" data-champ="texte" maxlength="400" autocomplete="off" placeholder="Ce qu'elle fait" aria-label="Ce que fait cette faction : ${esc(l.nom)}" value="${esc(l.texte)}">` : ""}</div>
      <details class="play-pli"${l.ouvert ? " open" : ""}><summary>${p.but ? "Modifier le projet, avis" : "Écrire un projet, avis"}${p.avis ? ` : ${Avis.label(p.avis)}` : ""}</summary>
        <label class="seance-champ">Projet<input type="text" data-champ="but" maxlength="160" autocomplete="off" value="${esc(p.but)}"></label>
        <label class="seance-champ">Étapes, une par ligne<textarea data-champ="etapes" rows="5">${esc(p.etapes.join("\n"))}</textarea></label>
        ${neuf ? "" : `<div class="cluster">${tirer}${reprendre}</div>`}
        <span class="seance-champ">Avis sur l'équipe</span>
        ${boutons("data-avis", `Avis sur l'équipe : ${l.nom}`, Avis.CRANS, p.avis)}
      </details>
    </section>`;
  },
  /** Redessine UNE ligne ; le clavier reprend sur `focus`. */
  _refaireLigne(l, focus) {
    const boite = [...this._el.querySelectorAll(".seance-f")].find((x) => x.dataset.cle === l.cle);
    if (!boite) return;
    l.ouvert = boite.querySelector("details").open;
    boite.outerHTML = this._ligneHtml(l);
    const neuve = [...this._el.querySelectorAll(".seance-f")].find((x) => x.dataset.cle === l.cle);
    const el = focus && neuve.querySelector(focus);
    if (el) el.focus({ preventScroll: true });
  },

  /* ---- Le brouillon ---- */
  _clic(btn) {
    const l = this._trouver(btn.closest(".seance-f").dataset.cle);
    if (!l) return;
    const { geste, avis, seance } = btn.dataset;
    if (geste !== undefined) {
      l.geste = geste;
      this._refaireLigne(l, geste === "autre" ? '[data-champ="texte"]' : `[data-geste="${geste}"]`);
    } else if (avis) {
      l.p.avis = l.p.avis === avis ? null : avis; // retoucher l'avis choisi le retire
      this._refaireLigne(l, `[data-avis="${avis}"]`);
    } else if (seance) {
      const neuf = seance === "tirer" ? Projets.tirer(l.cle, l.p.but) : Projets.duFront(l.cle, this._joues);
      l.p = { avis: l.p.avis, ...neuf };
      l.tire = true; // on peut relancer sans rien déplier
      this._caler(l);
      this._refaireLigne(l, `[data-seance="${seance}"]`);
    }
  },
  /** Un pas que le projet ne permet plus redevient « Rien ». */
  _caler(l) {
    if (!this._gestes(l).some((g) => g.key === l.geste)) l.geste = "";
  },
  _saisir(champ) {
    const l = this._trouver(champ.closest(".seance-f")?.dataset.cle);
    if (!l) return;
    if (champ.dataset.champ === "texte") l.texte = champ.value;
    else if (champ.dataset.champ === "but") {
      l.p.but = champ.value.trim();
      delete l.p.objectif; // il répondait à l'ancien but
    } else {
      l.p.etapes = champ.value.split("\n").map((x) => x.trim()).filter(Boolean);
      l.p.fait = Math.min(l.p.fait, l.p.etapes.length);
    }
  },
  _ajouter(form) {
    const champ = form.querySelector("input");
    const nom = champ.value.trim();
    if (!nom) return champ.focus();
    const canon = Object.values(ToposCatalog.factions).find((f) => plat(f.nom) === plat(nom));
    const sienne = !canon && FactionStore.all().find((f) => f && f.campagne === this._camp.racine && plat(f.name) === plat(nom));
    const cle = canon ? canon.key : sienne ? Projets.cleDe(sienne) : `neuve:${plat(nom)}`;
    let l = this._trouver(cle);
    if (!l) {
      l = this._ligne({ cle, nom: Projets.nom(cle) || nom }, { neuve: true });
      this._lignes.unshift(l);
    }
    l.neuve = true; // même déjà croisée, elle remonte en tête
    this._rendre();
    const boite = [...this._el.querySelectorAll(".seance-f")].find((x) => x.dataset.cle === cle);
    boite.scrollIntoView({ block: "nearest" });
    boite.querySelector("button").focus({ preventScroll: true });
  },

  /* ---- Validation ---- */
  _valider() {
    const camp = this._camp;
    const refaire = this._refaire;
    const defaire = [];
    let bouge = 0;
    let runs = [];
    // Un « Autre chose » laissé vide ne dit rien : on le montre, on ne devine pas.
    const muet = this._lignes.find((l) => l.geste === "autre" && !l.texte.trim());
    if (muet) return this._refaireLigne(muet, '[data-champ="texte"]');

    for (const l of this._lignes) {
      const { p } = l;
      const texte = l.texte.trim();
      // Des étapes sans but ne font pas un projet.
      if (!p.but) Object.assign(p, { etapes: [], fait: 0, runId: undefined });
      if (l.geste === "avancer") p.fait++;
      if (l.geste === "reculer") p.fait--;
      const etat = (x) => (x && (x.but || x.avis) ? JSON.stringify([x.but, x.etapes, x.fait, x.avis || null, x.runId || null]) : "");
      const change = etat(p) !== etat(l.avant);
      if (!change && !["run", "autre"].includes(l.geste)) continue;
      bouge++;
      let { cle } = l;
      if (cle.startsWith("neuve:")) {
        const f = FactionStore.create({ name: l.nom, campagne: camp.racine });
        cle = f.id;
        defaire.push(() => FactionStore.remove(f.id));
      }
      if (l.geste === "run") {
        const faction = WorldState.factionDe(camp.id, cle) || FactionStore.get(cle);
        const run = RunGen.lancerProjet(camp.id, { cle, nom: l.nom, factionId: faction && faction.id, projet: p });
        if (run) {
          p.runId = run.id;
          runs.push(run);
          defaire.push(() => RunGen.retirerRun(run.id));
        }
      }
      if (change || l.geste === "run") {
        const avant = ProjetStore.poser(camp.id, cle, p);
        defaire.push(() => ProjetStore.poser(camp.id, cle, avant));
      }
      const dit = Projets.phrase(l.nom, l.geste, p, texte);
      const ev = dit && ChronicleStore.ajouter(camp.id, { texte: dit });
      if (ev) defaire.push(() => ChronicleStore.retirer(ev.id));
    }
    // Répondu : la question ne revient pas pour ces runs, même si rien ne bouge.
    const neufs = Projets.sansReponse(camp.id, this._joues);
    for (const r of neufs) {
      const avant = Projets.repondre(camp.id, r);
      defaire.push(() => Projets.repondre(camp.id, r, avant));
    }
    this.hide();
    if (!defaire.length) return;
    refaire();
    const dit = runs.length
      ? `« ${runs[0].name} » est prêt dans Tous les runs.`
      : bouge ? `${bouge} faction${bouge > 1 ? "s" : ""} mise${bouge > 1 ? "s" : ""} à jour.` : "Rien n'a bougé.";
    toastUndo(dit, () => {
      for (const f of defaire.reverse()) f();
      refaire();
    }, 10000);
  },

  /** « En faire un run », depuis la page de campagne : un seul projet abouti. */
  enRun(campagne, cle, refaire) {
    const p = ProjetStore.trouver(campagne.id, cle);
    if (!ProjetStore.abouti(p)) return null;
    const faction = WorldState.factionDe(campagne.id, cle) || FactionStore.get(cle);
    const run = RunGen.lancerProjet(campagne.id, { cle, nom: Projets.nom(cle), factionId: faction && faction.id, projet: p });
    if (!run) return null;
    ProjetStore.poser(campagne.id, cle, { ...p, runId: run.id });
    toastUndo(`« ${run.name} » est prêt.`, () => {
      ProjetStore.poser(campagne.id, cle, p);
      RunGen.retirerRun(run.id);
      refaire();
    }, 10000);
    return run;
  },

  _ensure() {
    if (this._el) return this._el;
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay seance-overlay";
    overlay.id = "seance-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "seance-title");
    overlay.innerHTML = `
      <div class="modal seance-modal">
        <div class="cluster modal-header">
          <span class="modal-title" id="seance-title">Entre deux séances</span>
          <button class="modal-close" data-seance-action="fermer" aria-label="Fermer">✕</button>
        </div>
        <div class="modal-body"></div>
        <div class="cluster cluster--end modal-footer">
          <button class="btn-secondary" data-seance-action="fermer">Annuler</button>
          <button class="btn-primary" data-seance-action="valider">Valider</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) return this.hide();
      const pied = e.target.closest("[data-seance-action]");
      if (pied) return pied.dataset.seanceAction === "valider" ? this._valider() : this.hide();
      const btn = e.target.closest(".seance-f button");
      if (btn) this._clic(btn);
    });
    overlay.addEventListener("input", (e) => {
      const { champ } = e.target.dataset;
      if (champ) this._saisir(e.target);
      if (!["but", "etapes"].includes(champ)) return;
      // Le projet écrit à la main change les pas possibles. Dès la frappe : au
      // sortir du champ, le bouton visé disparaîtrait sous le doigt.
      const boite = e.target.closest(".seance-f");
      const l = this._trouver(boite.dataset.cle);
      this._caler(l);
      const tmp = document.createElement("div");
      tmp.innerHTML = this._ligneHtml(l);
      boite.querySelector(".seance-haut").replaceWith(tmp.querySelector(".seance-haut"));
    });
    overlay.addEventListener("submit", (e) => {
      e.preventDefault();
      this._ajouter(e.target);
    });
    // En capture : Échap ferme la feuille, pas la scène ouverte derrière.
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !overlay.classList.contains("open")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.hide();
      },
      true,
    );
    this._el = overlay;
    return overlay;
  },
};

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.EntreSeances = EntreSeances;
