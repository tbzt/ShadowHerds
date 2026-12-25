"use strict";

/* ============================================================
   AFFAIRE RENDERER — un topos à double fond, à lire d'un coup d'œil.
   ------------------------------------------------------------
   Un seul dessin pour la carte de topos et la Commande de Jouer : le contrat,
   la vérité, les gens, la question. Lecture seule ; les boutons vivent dans le
   pied de l'écran hôte. Réservé au MJ : le briefing passe par `Briefing.vue`.
   ============================================================ */
import { Utils } from "../../core/utils.js";

const esc = (s) => Utils.escHtml(s);

export const AffaireRenderer = {
  /** `ouvert` : la vérité est montrée. `trame` : la trame a reçu les textes,
      elle seule les porte ; ici, il reste le contrat. */
  html(t, { ouvert = true, trame = false, client = true } = {}) {
    const x = t.affaire;
    const A = x.gens.find((g) => g.role === "A");
    const montre = ouvert && !trame;
    const dl = [
      ["Client", client && t.client],
      ["En face", montre && A && `${A.nom}, ${A.metier.toLowerCase()}`],
      ["Contact", t.contactHook],
      ["Bonus", String(t.objectif2 || "").replace(/^Bonus : (.)/, (_, c) => c.toUpperCase())],
      ["Projet", t.projet],
      ["Mémoire", t.memory],
      ["Réputation", t.reputationNote],
      ["Écho", t.beatsEcho],
      ["Ses journées", montre && x.agenda && x.agenda.join(". ")],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`)
      .join("");
    const bloc = (titre, texte) => (texte ? `<div class="aff-bloc"><h3>${titre}</h3><p>${esc(texte)}</p></div>` : "");
    return `<div class="aff"><div class="aff-cols${montre ? "" : " is-court"}">
      <div>
        ${t.contrat ? `<div class="aff-bloc aff-contrat"><h3>Le contrat</h3><p>${esc(t.contrat)}</p></div>` : ""}
        ${dl ? `<dl class="aff-dl">${dl}</dl>` : ""}
        ${
          montre
            ? `${x.vrai ? `<div class="aff-vrai"><h3>La vérité</h3><p>${esc(x.vrai)}</p>${x.dit ? `<p class="aff-dit">On raconte : ${esc(x.dit)}</p>` : ""}</div>` : ""}
               ${bloc("La question", x.question)}${bloc("S'ils foncent sans chercher", x.fonce)}`
            : trame
              ? `<p class="aff-note">La vérité, les gens et les indices sont dans la trame.</p>`
              : ""
        }
      </div>
      ${montre ? `<div><h3>Les gens</h3><ul class="aff-gens">${x.gens.map((g) => this._gens(g)).join("")}</ul></div>` : ""}
    </div></div>`;
  },
  _gens(g) {
    return `<li><b>${esc(g.nom)}</b> <span class="aff-metier">${esc(g.metier)}</span>
      <span>Veut ${esc(g.veut)}.</span>
      <span>${g.cache ? `Cache ${esc(g.cache)}` : `Croit ${esc(g.croit)}`}.</span>
      <span>Cède si ${esc(g.cede)}.</span></li>`;
  },
};

// Pont couche 4 (voir PLANS/PLAN_MODULES_ES.md).
window.AffaireRenderer = AffaireRenderer;
