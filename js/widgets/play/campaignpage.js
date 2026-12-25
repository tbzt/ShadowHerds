"use strict";

/* ============================================================
   CAMPAIGN PAGE — la campagne en un écran, affichée par Jouer quand elle est
   le contexte. Page de LECTURE : où en est-on, qui nous en veut, ce qui est en
   suspens, puis la chronologie. Les faits viennent de `CampaignView` ; ici, le
   HTML et trois gestes : régler un fait, ajouter un événement, le placer.
   La reprise de scène reste à Jouer, qui passe son HTML (`reprise`).
   ============================================================ */
import { ChronicleStore } from "../../core/chroniclestore.js";
import { RelationsStore } from "../../core/relationsstore.js";
import { CampaignView } from "../../rules/campaignview.js";
import { CardRenderer } from "../card/cardrenderer.js";
import { GraphView } from "../graph/graphview.js";
import { DossierBar } from "../journal/dossierbar.js";
import { Dossiers } from "../journal/dossiers.js";
import { Equipe } from "../journal/equipe.js";
import { Mentions } from "../journal/mentions.js";

const MAX = 5; // au-delà, le bloc se replie
const LONG = 220; // au-delà, un débrief se replie

export const CampaignPage = {
  _faits: null,
  /* La saisie survit à un re-rendu (une trame qui bouge redessine Jouer). */
  _saisie: { texte: "", fiction: "", id: null },

  html(campagne, reprise) {
    if (this._campagne !== campagne.id) this._vider();
    this._campagne = campagne.id;
    this._enScene = campagne.enScene;
    this._pj = campagne.pj;
    const f = (this._faits = CampaignView.faits(campagne));
    const esc = CardRenderer._esc;
    const clos = campagne.runs.filter((r) => r.closedAt).length;
    const n = campagne.runs.length;
    return `<div class="camp" data-campagne="${esc(campagne.id)}">
      <div class="cluster play-cockpit-head">
        <span class="pch-run"><span class="panel-title camp-titre">${esc(campagne.name)}</span>
          <span class="pch-camp">❖ Campagne${n ? `, ${clos} run${clos > 1 ? "s" : ""} clos sur ${n}` : ""}</span></span>
        <span class="cluster pch-tools"><button class="btn-secondary btn-small" data-action="play-seance" data-dossier="${esc(campagne.id)}" title="Leurs projets et leur avis sur l'équipe">⚑ Factions</button><button class="btn-secondary btn-small" data-action="camp-liens" title="Voir qui est lié à qui, et où">◈ Liens</button><button class="btn-secondary btn-small" data-action="play-notes" data-dossier="${esc(campagne.id)}" title="Ouvrir le carnet de la campagne">✎ Notes</button></span>
      </div>
      <section class="camp-ou" aria-label="Où en est-on">${reprise}${this._dernierHtml(f.dernier)}${this._seanceHtml(campagne.id, f.aRepondre)}</section>
      ${this._equipeHtml(campagne)}
      <div class="camp-duo">
        ${this._blocHtml("hostiles", "Qui nous en veut", f.hostiles, "Personne pour l'instant.")}
        ${this._blocHtml("suspens", "En suspens", f.suspens, "Rien en suspens.")}
      </div>
      ${this._reglesHtml(f.regles)}
      ${this._chronoHtml(f.chronologie)}
    </div>`;
  },

  _dernierHtml(r) {
    if (!r) return "";
    const esc = CardRenderer._esc;
    return `<p class="camp-dernier">Dernier run ${r.closedAt ? "clos" : "débriefé"} : ${this._runBtn(r.id, r.name)}${r.quand ? `, ${esc(this._date(r.quand))}` : ""}</p>`;
  },

  _seanceHtml(id, n) {
    if (!n) return "";
    return `<div class="cluster camp-seance"><p>${n > 1 ? `${n} factions ont` : "1 faction a"} une raison de bouger.</p><button class="btn-secondary btn-small" data-action="play-seance" data-dossier="${CardRenderer._esc(id)}">Entre deux séances</button></div>`;
  },

  /* ---- L'équipe ---- */
  /** Une phrase, puis la liste au toucher : jamais une rangée de noms. */
  _equipeHtml({ id, enScene, pj }) {
    const esc = CardRenderer._esc;
    const dedans = new Set(Equipe.ids(id));
    const eux = pj.filter((p) => dedans.has(p.id));
    const vus = Equipe.vus(id, enScene);
    const aRattacher = eux.length ? [] : pj.filter((p) => vus.has(p.id));
    const autres = Equipe.ailleurs(id);
    const nouveau = `<button class="btn-secondary btn-small" data-action="play-pj-nouveau">＋ PJ</button>`;
    const ligne = (p) => {
      const la = dedans.has(p.id);
      const fige = la && !Equipe.enPropre(p.id, id);
      const dit = fige ? "par sa faction" : la ? "dans l'équipe" : vus.has(p.id) ? "déjà vu en scène" : autres.has(p.id) ? "dans une autre campagne" : "";
      return `<li><button type="button" class="camp-pj" data-action="camp-pj" data-id="${esc(p.id)}" aria-pressed="${la}"${fige ? " disabled" : ""}><span class="camp-pj-coche" aria-hidden="true">${la ? "✓" : ""}</span><span class="camp-fait-nom">${esc(p.name)}</span><span class="camp-fait-pq">${dit}</span></button></li>`;
    };
    const noms = eux.map((p) => esc(p.name)).join(", ");
    const vide = !eux.length
      ? `<div class="cluster camp-equipe-vide">${aRattacher.length ? `<button class="btn-secondary btn-small" data-action="camp-pj-vus">Rattacher ${esc(this._et(aRattacher.map((p) => p.name)))}</button>` : nouveau}</div>`
      : "";
    return `<section class="camp-equipe" data-bloc="equipe" aria-label="L'équipe">
      ${pj.length
        ? `<details class="play-pli" data-pli="camp-equipe"><summary><span class="camp-equipe-qui"><b>L'équipe</b> ${noms || "personne pour l'instant"}</span> <span class="camp-equipe-mot">Modifier</span></summary><ul class="camp-liste">${pj.map(ligne).join("")}</ul>${eux.length || aRattacher.length ? nouveau : ""}</details>`
        : `<p class="camp-equipe-qui"><b>L'équipe</b> personne pour l'instant</p>`}
      ${vide}
    </section>`;
  },
  _et(noms) {
    return noms.join(", ").replace(/, ([^,]*)$/, " et $1");
  },

  /* ---- Les deux listes ---- */
  _blocHtml(cle, titre, faits, vide) {
    const tete = faits.slice(0, MAX).map((f) => this._faitHtml(f)).join("");
    const reste = faits.slice(MAX);
    return `<section class="camp-bloc" data-bloc="${cle}">
      <h2 class="play-bloc-t" tabindex="-1">${titre}</h2>
      ${tete ? `<ul class="camp-liste">${tete}</ul>` : `<p class="camp-vide">${vide}</p>`}
      ${reste.length ? `<details class="play-pli" data-pli="camp-${cle}"><summary>${reste.length} de plus</summary><ul class="camp-liste">${reste.map((f) => this._faitHtml(f)).join("")}</ul></details>` : ""}
    </section>`;
  },
  _faitHtml(f, regle = false) {
    const esc = CardRenderer._esc;
    const geste = f.cle
      ? `<button class="btn-secondary btn-small camp-regler" data-action="camp-regler" data-cle="${esc(f.cle)}" data-trace="${regle ? "" : esc(String(f.trace))}" aria-label="${regle ? "Remettre" : "Marquer réglé"} : ${esc(f.nom)}">${regle ? "Remettre" : "Réglé"}</button>`
      : "";
    const run = f.lancer && !regle ? `<button class="btn-secondary btn-small" data-action="play-projet-run" data-dossier="${esc(this._campagne)}" data-cle="${esc(f.lancer)}">En faire un run</button>` : "";
    return `<li class="camp-fait">
      <span class="camp-fait-corps"><span class="camp-fait-nom">${f.runId ? this._runBtn(f.runId, f.nom) : esc(f.nom)}</span>
      <span class="camp-fait-pq">${esc(f.pourquoi)}</span></span>${run || geste ? `<span class="cluster camp-fait-gestes">${run}${geste}</span>` : ""}
    </li>`;
  },
  _reglesHtml(faits) {
    if (!faits.length) return "";
    return `<details class="play-pli camp-regles" data-pli="camp-regles"><summary>Réglé (${faits.length})</summary><ul class="camp-liste">${faits.map((f) => this._faitHtml(f, true)).join("")}</ul></details>`;
  },
  _runBtn(id, nom) {
    const esc = CardRenderer._esc;
    return `<button class="camp-lien" data-action="play-enter" data-dossier="${esc(id)}">${esc(nom)}</button>`;
  },

  /* ---- La chronologie ---- */
  _chronoHtml(liste) {
    const esc = CardRenderer._esc;
    const s = this._saisie;
    return `<section class="camp-bloc camp-chrono" data-bloc="chrono">
      <h2 class="play-bloc-t" tabindex="-1">Chronologie</h2>
      <form class="cluster camp-saisie" data-form="camp-evenement">
        <input type="text" class="camp-saisie-texte" name="texte" maxlength="400" autocomplete="off" placeholder="Ce qui s'est passé" aria-label="Événement" value="${esc(s.texte)}">
        <input type="text" class="camp-saisie-date" name="fiction" maxlength="80" autocomplete="off" placeholder="Date de fiction (facultatif)" aria-label="Date de fiction, facultative" value="${esc(s.fiction)}">
        <button type="submit" class="btn-secondary btn-small">${s.id ? "Enregistrer" : "Ajouter"}</button>
        ${s.id ? `<button type="button" class="btn-secondary btn-small" data-action="camp-evt-annuler">Annuler</button>` : ""}
      </form>
      ${liste.length
        ? `<ol class="camp-frise">${liste.map((x, i) => (x.type === "run" ? this._runHtml(x) : this._evtHtml(x, i, liste.length))).join("")}</ol>`
        : `<p class="camp-vide">Les runs débriefés s'inscrivent ici d'eux-mêmes.</p>`}
    </section>`;
  },
  _runHtml(x) {
    const esc = CardRenderer._esc;
    const corps = x.texte || x.moments.map((m) => `• ${m}`).join("\n");
    return `<li class="camp-pas is-run">
      <div class="cluster camp-pas-tete">${x.cote ? `<span class="camp-pas-cote">${esc(x.cote)}</span>` : ""}<span class="camp-fait-nom">${this._runBtn(x.id, x.nom)}</span>${x.date ? `<span class="camp-pas-date">${x.clos ? "clos le " : "débriefé le "}${esc(this._date(x.date))}</span>` : ""}</div>
      ${corps ? this._texteHtml(corps, x.id) : ""}
    </li>`;
  },
  /** Un long débrief montre son début, la suite sur demande. */
  _texteHtml(texte, id) {
    const entier = `<div class="camp-texte">${Mentions.renderText(texte)}</div>`;
    if (texte.length <= LONG && texte.split("\n").length <= 4) return entier;
    const plat = texte.replace(/@\[([^\]\n]*)\]\([^)\n]+\)/g, "$1").replace(/[*_`]{1,2}|^#+ /gm, "").replace(/\s+/g, " ");
    const debut = plat.length > LONG ? plat.slice(0, LONG).replace(/\s+\S*$/, "") + "…" : plat;
    return `<details class="camp-suite" data-pli="camp-txt-${CardRenderer._esc(id)}"><summary><span class="camp-debut">${CardRenderer._esc(debut)}</span> <span class="camp-suite-mot"></span></summary>${entier}</details>`;
  },
  _evtHtml(x, i, n) {
    const esc = CardRenderer._esc;
    const b = (action, glyphe, dit, off = false) =>
      `<button class="btn-icon-tiny camp-evt-btn" data-action="${action}" data-id="${esc(x.id)}"${off ? " disabled" : ""} title="${dit}" aria-label="${dit}">${glyphe}</button>`;
    return `<li class="camp-pas">
      <div class="cluster camp-pas-tete">${x.fiction ? `<span class="camp-pas-fiction">${esc(x.fiction)}</span>` : ""}<span class="camp-pas-date">${x.date ? `noté le ${esc(this._date(x.date))}` : ""}</span>
        <span class="cluster camp-evt-gestes">${b("camp-evt-haut", "↑", "Monter dans la chronologie", i === 0)}${b("camp-evt-bas", "↓", "Descendre dans la chronologie", i === n - 1)}${b("camp-evt-relier", "◈", "Relier l'événement")}${b("camp-evt-modifier", "✎", "Modifier l'événement")}${b("camp-evt-retirer", "✕", "Retirer l'événement")}</span></div>
      <div class="camp-texte">${Mentions.renderText(x.texte)}</div>
    </li>`;
  },
  _date(quand) {
    return new Date(quand).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
  },

  /* ---- Gestes ---- */
  _vider() {
    this._saisie = { texte: "", fiction: "", id: null };
  },
  /** Rend `true` si `el` portait un geste de la page. */
  geste(el, refaire) {
    const { action, id, cle, trace } = el.dataset;
    const camp = this._campagne;
    if (!action || !action.startsWith("camp-")) return false;
    switch (action) {
      case "camp-regler": {
        const vus = [...this._faits.hostiles, ...this._faits.suspens, ...this._faits.regles];
        const cles = [{ cle, trace }, ...((trace && vus.find((f) => f.cle === cle)?.aussi) || [])];
        const regles = ChronicleStore.regles(camp);
        const avant = cles.map((f) => [f.cle, regles.get(f.cle) ?? null]);
        const bloc = el.closest("[data-bloc]")?.dataset.bloc;
        for (const f of cles) ChronicleStore.regler(camp, f.cle, trace ? f.trace : null);
        refaire();
        // La ligne touchée a disparu : le clavier reprend au titre de son bloc.
        this._viser(bloc ? `[data-bloc="${bloc}"] .play-bloc-t` : ".camp-regles summary", ".camp .play-bloc-t");
        if (trace)
          toastUndo("Réglé. La ligne revient si la situation bouge.", () => {
            for (const [c, t] of avant) ChronicleStore.regler(camp, c, t);
            refaire();
          });
        break;
      }
      case "camp-pj":
        if (!Equipe.quitter(id, camp)) Equipe.rejoindre(id, camp);
        DossierBar.refresh();
        refaire();
        this._viser(`[data-action="camp-pj"][data-id="${id}"]`);
        break;
      case "camp-pj-vus": {
        const vus = Equipe.vus(camp, this._enScene);
        const eux = this._pj.filter((p) => vus.has(p.id));
        for (const p of eux) Equipe.rejoindre(p.id, camp);
        DossierBar.refresh();
        refaire();
        this._viser(".camp-equipe summary");
        toastUndo(`${this._et(eux.map((p) => p.name))} dans l'équipe.`, () => {
          for (const p of eux) Equipe.quitter(p.id, camp);
          DossierBar.refresh();
          refaire();
        });
        break;
      }
      case "camp-evt-haut":
      case "camp-evt-bas": {
        const sens = action === "camp-evt-haut" ? -1 : 1;
        ChronicleStore.placer(id, CampaignView.rangVoisin(this._faits.chronologie, id, sens));
        refaire();
        this._viser(`[data-action="${action}"][data-id="${id}"]:not(:disabled)`, `[data-id="${id}"]:not(:disabled)`);
        break;
      }
      case "camp-liens":
        this._liens();
        break;
      case "camp-evt-relier":
        this._liens(id);
        break;
      case "camp-evt-modifier": {
        const e = this._faits.chronologie.find((x) => x.id === id);
        if (!e) break;
        this._saisie = { texte: e.texte, fiction: e.fiction, id };
        refaire();
        this._viser(".camp-saisie-texte");
        break;
      }
      case "camp-evt-annuler":
        this._vider();
        refaire();
        this._viser(".camp-saisie-texte");
        break;
      case "camp-evt-retirer": {
        const e = ChronicleStore.retirer(id);
        const liens = RelationsStore.purgeEntities([id]);
        if (this._saisie.id === id) this._vider();
        refaire();
        this._viser('[data-bloc="chrono"] .play-bloc-t');
        if (e)
          toastUndo("Événement retiré.", () => {
            ChronicleStore.remettre(e);
            RelationsStore.addEdges(liens);
            refaire();
          });
        break;
      }
    }
    return true;
  },
  /** Liens de toute la campagne : son casting et celui de ses runs. */
  _liens(evenement = null) {
    const camp = this._campagne;
    GraphView.open({
      memberIds: [...new Set([...Dossiers.descendantIds(camp)].flatMap((d) => DossierBar.convenedIds(d)))],
      portee: camp,
      title: `Liens — ${Dossiers.nameOf(camp)}`,
      choisir: evenement,
      tisser: !!evenement,
    });
  },
  /** Frappe dans le formulaire : on retient, sans re-rendre. */
  saisir(champ) {
    if (champ.closest('[data-form="camp-evenement"]')) this._saisie[champ.name] = champ.value;
  },
  /** Rend `true` si le formulaire était le nôtre. */
  valider(form, refaire) {
    if (form.dataset.form !== "camp-evenement") return false;
    const { texte, fiction, id } = this._saisie;
    if (!texte.trim()) {
      form.elements.texte.focus();
      return true;
    }
    if (id) ChronicleStore.modifier(id, { texte, fiction });
    else ChronicleStore.ajouter(this._campagne, { texte, fiction });
    this._vider();
    refaire();
    this._viser(".camp-saisie-texte");
    return true;
  },
  _viser(...sels) {
    for (const s of sels) {
      const el = document.querySelector(`#play-content ${s}`);
      if (el) return void el.focus();
    }
  },
};
