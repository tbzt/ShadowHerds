"use strict";

/* ============================================================
   BRIEFING — ce que les joueurs lisent d'un topos.

   Leaf PUR : reçoit le topos et son contexte, ne connaît ni le DOM, ni
   `App`, ni Storage, ni une édition en dur.

   La règle : TOUT EST AU MJ tant que ce n'est pas ouvert. `vue()` est la
   seule porte entre le topos et la page ; elle ne recopie QUE l'ouvert.
   `page()` ne reçoit que cette vue : un texte MJ ne peut pas atteindre le
   fichier, parce que `page()` ne l'a jamais eu en main. Ne pas lui passer
   le topos « pour un détail ».

   Réglages, sur le topos (additifs, absents = tout fermé) :
     topos.briefing = { ouverts: [clé], gens: [id], mot: "", barres: true }
   ============================================================ */

/* Les champs, dans l'ordre de la page. `libelle` : l'étiquette côté joueurs,
   choisie pour ne rien dire quand le champ est fermé (« À savoir », pas
   « Complication »). `barre` : fermé, le champ laisse une barre. Une note du MJ
   (mémoire, contact, réputation, écho) n'en laisse jamais : son existence même
   ne regarde personne. */
const CHAMPS = [
  { cle: "titre", nom: "Titre du run" },
  { cle: "campagne", nom: "Campagne" },
  { cle: "type", nom: "Objectif", barre: true },
  { cle: "contrat", nom: "Contrat", libelle: "Contrat", barre: true },
  { cle: "client", nom: "Client", libelle: "Client", barre: true },
  { cle: "lieu", nom: "Lieu", libelle: "Lieu", barre: true },
  { cle: "payment", nom: "Paie", libelle: "Paie", barre: true },
  { cle: "difficulte", nom: "Difficulté", libelle: "Difficulté" },
  { cle: "complication", nom: "Complication", libelle: "À savoir", barre: true },
  { cle: "objectif2", nom: "Objectif secondaire", libelle: "En plus", barre: true },
  { cle: "memory", nom: "Mémoire", libelle: "Déjà vu" },
  { cle: "contactHook", nom: "Contact", libelle: "Contact" },
  { cle: "reputationNote", nom: "Réputation", libelle: "Réputation" },
  { cle: "beatsEcho", nom: "Écho", libelle: "Souvenir" },
  { cle: "plan", nom: "Plan du lieu" },
];

const esc = (x) =>
  String(x == null ? "" : x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const Briefing = {
  CHAMPS,

  /** Les réglages d'un topos, complets et sûrs quel que soit le contenu lu. */
  reglages(topos) {
    const b = (topos && topos.briefing) || {};
    return {
      ouverts: Array.isArray(b.ouverts) ? b.ouverts : [],
      gens: Array.isArray(b.gens) ? b.gens : [],
      mot: typeof b.mot === "string" ? b.mot : "",
      barres: b.barres !== false,
    };
  },

  /** Les champs REMPLIS de ce topos, pour le panneau du MJ : `{cle, nom, valeur,
      ouvert}`. `contexte` = `{titre, campagne, plan}` (`plan` : un plan existe). */
  lignes(topos, contexte) {
    const { ouverts } = this.reglages(topos);
    const valeur = (cle) =>
      cle === "plan"
        ? contexte.plan ? "Les murs, les portes et l'entrée" : ""
        : cle === "titre" || cle === "campagne"
          ? contexte[cle]
          : topos[cle];
    return CHAMPS.map((c) => ({ ...c, valeur: String(valeur(c.cle) || "").trim(), ouvert: ouverts.includes(c.cle) }))
      .filter((c) => c.valeur);
  },

  /** Ce que la page a le droit de savoir. `gens` : `[{id, nom}]` du casting ;
      `planSvg()` n'est appelée que si le plan est ouvert. */
  vue(topos, contexte, gens, planSvg) {
    const r = this.reglages(topos);
    const lignes = this.lignes(topos, contexte);
    const lu = (cle) => {
      const l = lignes.find((x) => x.cle === cle);
      return l && l.ouvert ? l.valeur : "";
    };
    const objectif = lignes.find((l) => l.cle === "type");
    return {
      cote: contexte.cote || "",
      titre: lu("titre"),
      campagne: lu("campagne"),
      mot: r.mot.trim(),
      objectif: lu("type"),
      objectifBarre: r.barres && !!objectif && !objectif.ouvert,
      champs: lignes
        .filter((l) => l.libelle && (l.ouvert || (r.barres && l.barre)))
        .map((l) => ({ libelle: l.libelle, texte: l.ouvert ? l.valeur : null })),
      gens: gens.filter((g) => r.gens.includes(g.id)).map((g) => g.nom),
      plan: lu("plan") ? planSvg() : "",
    };
  },

  /** Rien n'est ouvert : il n'y a pas de briefing à donner. */
  vide(vue) {
    return !(vue.titre || vue.campagne || vue.mot || vue.objectif || vue.plan ||
      vue.gens.length || vue.champs.some((c) => c.texte !== null));
  },

  /** Nom du fichier : le titre du run seulement s'il est ouvert. */
  nomFichier(vue) {
    const mot = vue.titre
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    return `briefing${mot ? `-${mot}` : ""}.html`;
  },

  /** La page, autonome : ni script, ni lien, ni ressource extérieure. `habit` =
      `{edition, css}` (feuille et fontes déjà embarquées). La barre a une longueur
      fixe : elle ne trahit pas la taille de ce qu'elle remplace. */
  page(vue, { edition, css }) {
    const titre = vue.titre || "Briefing";
    const barre = `<span class="b-barre" role="img" aria-label="Passage caviardé"></span>`;
    const haut = [vue.cote && `<span class="b-cote">${esc(vue.cote)}</span>`, vue.campagne && `<span>${esc(vue.campagne)}</span>`]
      .filter(Boolean).join("");
    const chapo = vue.objectif
      ? `<p class="b-objectif">${esc(vue.objectif)}</p>`
      : vue.objectifBarre ? `<p class="b-objectif">${barre}</p>` : "";
    const champs = vue.champs
      .map((c) => `<div><dt>${esc(c.libelle)}</dt><dd>${c.texte === null ? barre : esc(c.texte)}</dd></div>`)
      .join("");
    return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<style>${css}</style></head>
<body data-ed="${esc(edition)}"><main class="b-page">
${haut ? `<header class="b-haut">${haut}</header>` : ""}
<h1>${esc(titre)}</h1>
${vue.mot ? `<p class="b-mot">${esc(vue.mot)}</p>` : ""}
${chapo}
${champs ? `<dl>${champs}</dl>` : ""}
${vue.plan ? `<section><h2>Le lieu</h2>${vue.plan}</section>` : ""}
${vue.gens.length ? `<section><h2>Qui on y croise</h2><p>${vue.gens.map(esc).join(", ")}.</p></section>` : ""}
</main></body></html>`;
  },
};
