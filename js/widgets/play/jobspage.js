"use strict";

/* ============================================================
   JOBS PAGE — choisir le prochain run : trois jobs, ou une page blanche.
   ------------------------------------------------------------
   Affichée par Jouer pour une campagne qui n'a pas de run, pour une campagne
   neuve (rien n'existe encore : elle naît au premier choix) et par « Préparer
   un run ». HTML seulement ; la création est à `RunGen`, les gestes à Jouer.
   ============================================================ */
import { Affaire } from "../../rules/affaire.js";
import { Utils } from "../../core/utils.js";

const esc = (s) => Utils.escHtml(s);
const maj = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

export const JobsPage = {
  /** `neuve` : on nomme la campagne et ses joueurs. `retour` : bouton, ou "". */
  html({ nom = "", joueurs = "", neuve = false, jobs = [], projets = [], retour = "", autres = "", gardes = [] }) {
    const tete = neuve
      ? `<input class="jobs-nom" data-champ="nom" maxlength="120" autocomplete="off" value="${esc(nom)}" placeholder="Nom de la campagne" aria-label="Nom de la campagne">
         <input class="jobs-joueurs" data-champ="joueurs" maxlength="300" autocomplete="off" value="${esc(joueurs)}" placeholder="Qui joue ? Kaya, Rook, Vega" aria-label="Noms des PJ, séparés par des virgules">`
      : `<div class="cluster run-barre">${retour}</div>`;
    return `<div class="jobs">
      ${tete}
      <h2 class="jobs-titre">Jobs proposés</h2>
      ${projets.map((p) => `<button type="button" class="jobs-job" data-action="play-projet-run" data-dossier="${esc(p.campagne)}" data-cle="${esc(p.cle)}"><b>${esc(maj(p.but))}</b><span>Opposition : ${esc(p.nom)}.</span></button>`).join("")}
      ${jobs.map((t, i) => this._jobHtml(t, i)).join("")}
      <div class="cluster jobs-pied">
        <button type="button" class="linklike" data-action="play-job-blanc">Page blanche</button>
        <button type="button" class="linklike" data-action="play-jobs-autres">Trois autres jobs</button>
      </div>
      ${gardes.length ? `<details class="play-pli" data-pli="jobs-gardes"><summary>Jobs gardés (${gardes.length})</summary>${gardes
        .map((t) => `${this._jobHtml(t, "", `data-garde="${esc(t.id)}"`)}<button type="button" class="linklike jobs-oublier" data-action="play-garde-oublier" data-garde="${esc(t.id)}" aria-label="Supprimer « ${esc(t.contrat || t.type || "Sans titre")} »">Supprimer</button>`)
        .join("")}</details>` : ""}
      ${autres}
    </div>`;
  },
  _jobHtml(t, i, attrs = `data-job="${i}"`) {
    const details = [Affaire.GENRES[t.objectif], t.payment, maj(t.lieu)].filter(Boolean).map((x) => `${esc(x)}.`).join(" ");
    return `<button type="button" class="jobs-job" data-action="play-job" ${attrs}><b>${esc(t.contrat || t.type || "Sans titre")}</b><span>${details}</span></button>`;
  },
};
