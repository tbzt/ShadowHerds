"use strict";

/* ============================================================
   RÉPÉTITION — six décisions que l'équipe peut prendre, avant qu'elle les prenne.
   ------------------------------------------------------------
   Pur : ni DOM, ni stores, rien n'est stocké. L'hôte (`RepetitionBloc`) réunit
   la trame, les gens et l'affaire ; ce module dit ce qui tient, ce qui casse,
   et à qui un indice perdu peut passer. Il informe, il ne décide rien.

     x = {
       faits:   [{ id, fact, su }]        su = l'équipe le sait déjà
       indices: [{ id, fait, texte, par: [ids], trouve, fragile }]
                fragile = attaché à un lieu : le feu l'emporte
       gens:    [{ id, nom, metier, cede, croit: [ids de faits], role?, compte, parti }]
                compte = donne un indice, sait quelque chose, ou est de l'affaire
                parti = déjà hors du jeu ; role = celui de l'affaire
       genre, mand, opp                   de l'affaire, sinon absents
     }

   Un indice trouvé ne se perd plus. Un indice à deux voix ne tombe qu'avec les
   deux. On ne confie jamais un indice au client, à qui se trompe sur ce fait, à
   qui le donnait déjà, ni à quelqu'un que l'indice nomme.
   ============================================================ */
import { ToposCatalog } from "./toposcatalog.js";

const EN_VIE = (n) => `Le contrat est perdu : il fallait ${n} en vie.`;
const CIBLE = {
  extraction: EN_VIE, chasse_a_la_prime: EN_VIE, protection: EN_VIE, escorte: EN_VIE,
  liquidation: () => "Le contrat est rempli.",
  intimidation: () => "Le contrat est perdu : on voulait un départ, pas un mort.",
  filature: () => "Le contrat s'arrête là : plus personne à suivre.",
  arnaque: () => "Plus personne pour signer le virement.",
};
/** D'où vient un indice déjà passé de main en main. */
const SOURCE = /^(?:Le tient (d['e]\s?[^.]+)|Un message laissé par ([^.]+)|A tout vu)\. /;

export const Repetition = {
  QUESTIONS: [
    { cle: "refuse", label: "Refusent", ecrite: true },
    { cle: "double", label: "Doublent le client", ecrite: true },
    { cle: "pris", label: "Se font prendre", ecrite: true },
    { cle: "tuent", label: "Tuent quelqu'un" },
    { cle: "entree", label: "Ratent l'entrée" },
    { cle: "brulent", label: "Brûlent tout" },
  ],

  /** Le nom par lequel on l'appelle : « Rosa Falk » → « Falk », « Nayeli
      "Flint" Snowowl » → « Flint ». */
  court(nom) {
    const surnom = String(nom).match(/["“«]\s*([^"”»]+?)\s*["”»]/);
    if (surnom) return surnom[1];
    const l = String(nom).trim().split(/\s+/);
    return l.length === 2 && l.every((m) => /^\p{Lu}[\p{L}'’-]{2,}$/u.test(m)) ? l[1] : String(nom).trim();
  },

  /* ---- Calculer ---- */
  /** `{ tient, perdus, indices, suites, reparer, parlent, aident }` pour l'une
      des trois questions calculées. `morts` = Set d'ids. */
  calculer(x, cle, morts = new Set()) {
    const absents = new Set([...morts, ...x.gens.filter((g) => g.parti).map((g) => g.id)]);
    const muet = (i) => !i.trouve && i.par.length > 0 && i.par.every((id) => absents.has(id));
    const feu = (i) => !i.trouve && !i.par.length && i.fragile;
    const perdu = cle === "tuent" ? muet : cle === "brulent" ? (i) => feu(i) || muet(i) : () => false;
    const indices = x.indices.filter(perdu);
    const etat = x.faits
      .map((f) => {
        const siens = x.indices.filter((i) => i.fait === f.id);
        return { fait: f, total: siens.length, reste: siens.filter((i) => !indices.includes(i)).length };
      })
      .filter((e) => e.total && !e.fait.su);
    const vivants = x.gens.filter((g) => !absents.has(g.id));
    return {
      tient: etat.filter((e) => e.reste),
      perdus: etat.filter((e) => !e.reste),
      indices,
      suites: cle === "tuent" ? x.gens.filter((g) => morts.has(g.id)).map((g) => this._suite(x, g)).filter(Boolean) : [],
      reparer: indices.map((i) => ({ indice: i, gens: this.candidats(x, i, vivants) })),
      parlent: vivants.filter((g) => x.indices.some((i) => !i.trouve && i.par.includes(g.id))),
      // Dedans ou aux portes : ni celui qui paie, ni celui qu'on vient chercher.
      aident: vivants.filter((g) => g.cede && g.role !== "C" && g.role !== "V"),
      dehors: x.indices.filter(feu),
    };
  },
  /** Ce que cette mort change au contrat. */
  _suite(x, g) {
    if (g.role === "C") return x.mand ? `Plus personne ne paie. Chez ${x.mand}, on voudra savoir pourquoi.` : "Plus personne ne paie.";
    if (g.role === "A") return x.opp ? `Chez ${x.opp}, on cherchera qui a fait ça.` : "";
    return g.role === "V" && CIBLE[x.genre] ? CIBLE[x.genre](this.court(g.nom)) : "";
  },
  /** Deux personnes au plus, d'abord celles qui ne donnent encore rien. Un
      figurant n'est proposé que si personne d'autre ne peut. */
  candidats(x, i, vivants) {
    const charge = (g) => x.indices.filter((k) => k.par.includes(g.id)).length;
    const aptes = vivants
      .filter((g) => g.role !== "C" && !(g.croit || []).includes(i.fait) && !i.par.includes(g.id) && !i.texte.includes(this.court(g.nom)))
      .sort((a, b) => charge(a) - charge(b));
    const connus = aptes.filter((g) => g.compte);
    return (connus.length ? connus : aptes).slice(0, 2);
  },

  /* ---- Réparer ---- */
  /** Le même indice dans une autre bouche : il garde sa source. */
  donner(texte, de = "") {
    const { reste, source } = this._source(texte, de);
    return `${source ? `Le tient ${ToposCatalog._de(source)}` : "A tout vu"}. ${reste}`;
  },
  laisser(texte, de) {
    const { reste, source } = this._source(texte, de);
    return `Un message laissé par ${source}. ${reste}`;
  },
  _source(texte, de) {
    const m = String(texte).match(SOURCE);
    if (!m) return { reste: texte, source: de };
    const avant = m[1] ? m[1].replace(/^d['e]\s?/, "") : m[2] || "";
    return { reste: texte.slice(m[0].length), source: avant || de };
  },
};

// Pont couche 2 (voir PLANS/PLAN_MODULES_ES.md).
window.Repetition = Repetition;
