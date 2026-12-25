"use strict";

/* ============================================================
   SAVOIR — qui sait un fait de la trame, qui croit ce qui se dit.
   ------------------------------------------------------------
   Une arête `{ from: qui, to: fait, type: "sait", etat }` dans `RelationsStore`,
   comme les avis : elle s'exporte, se fusionne et se purge avec eux. `qui` est
   une personne, une faction (`Projets.cleDe`) ou l'ÉQUIPE, notée par la racine
   de campagne : une campagne supprimée emporte ce que son équipe avait appris.

   Trois états, pas un de plus : « sait », « croit » ce qui se dit, ou rien.
   L'app n'écrit jamais que quelqu'un ignore : elle dit seulement ce qui a été
   noté. Un indice trouvé n'est pas le fait : seul le meneur dit « compris ».

   Champs de l'arête :
     cache    sa part du secret, avec ses mots (qui le savait au départ)
     joue     appris en partie ; `debut` = son état d'avant ("" si aucun)
     par, ou  de qui et où il l'a appris, en clair : la scène peut disparaître
     temoins  sur l'équipe : ceux qui étaient là quand elle l'a appris
     texte    sur l'équipe : le fait tel qu'elle l'a appris
   ============================================================ */
import { RelationsStore } from "../core/relationsstore.js";

const TYPE = "sait";
/** Mots qui perdent leur majuscule derrière « que ». Un nom propre la garde. */
const OUTILS =
  /^(?:L['’]|D['’]|C['’]|S['’]|N['’]|J['’]|Qu['’]|(?:L[ea]s?|L[ea]ur|Leurs|Une?|Des|Du|De|Ce|Cet|Cette|Ces|Son|Sa|Ses|Mon|Ma|Mes|Notre|Nos|Votre|Vos|Ils?|Elles?|Iels?|On|Nous|Vous|Tu|Quelqu['’]un|Personne|Rien|Tout|Tous|Toute|Toutes|Aucune?|Chaque|Plusieurs|Deux|Trois|Quatre|Cinq|Dix|Si|Quand|Depuis|Dans|Sous|Sur|Avec|Sans|Pour|Par|En|À|Au|Aux)(?=[\s,]))/;

export const Savoir = {
  TYPE,
  ETATS: [
    { key: "sait", label: "Sait" },
    { key: "croit", label: "Croit ce qui se dit" },
    { key: "", label: "Rien de noté" },
  ],

  /* ---- Lire ---- */
  lire(qui, fait) {
    return RelationsStore.edgesWhere({ from: qui, to: fait, type: TYPE })[0] || null;
  },
  sait(qui, fait) {
    const a = this.lire(qui, fait);
    return !!a && a.etat === "sait";
  },
  /** Ce que sait l'équipe. `portee` = le sous-arbre de campagne : un run rangé
      après coup dans une campagne y apporte ce qui s'y est appris. */
  equipe(portee, fait) {
    return RelationsStore.edgesWhere({ to: fait, type: TYPE }).find((e) => portee.has(e.from)) || null;
  },
  /** Tous ceux qui ont quelque chose de noté sur ce fait, équipe comprise. */
  deFait(fait) {
    return RelationsStore.edgesWhere({ to: fait, type: TYPE });
  },

  /* ---- Écrire ---- */
  /** Remet une arête telle quelle, ou la retire (`null`). */
  remettre(qui, fait, arete) {
    RelationsStore.removeWhere({ from: qui, to: fait, type: TYPE });
    if (arete) RelationsStore.addEdges([{ ...arete }]);
  },
  /** Avant la partie : ce que quelqu'un sait d'emblée. "" retire. */
  noter(qui, fait, etat) {
    const a = this.lire(qui, fait);
    if (!etat) return RelationsStore.removeWhere({ from: qui, to: fait, type: TYPE });
    if (a && a.etat === etat && !a.joue) return;
    this.remettre(qui, fait, this._arete(qui, fait, { etat, ...(a && a.cache ? { cache: a.cache } : {}) }));
  },
  /** Ses mots à lui. Vide : retour à la phrase proposée. */
  nommer(qui, fait, cache) {
    const a = this.lire(qui, fait);
    if (!a) return;
    const { cache: _, ...reste } = a;
    const t = String(cache || "").trim();
    this.remettre(qui, fait, t ? { ...reste, cache: t } : reste);
  },
  /** En partie : quelqu'un l'apprend. Qui savait déjà ne change pas. */
  apprendre(qui, fait, { par = "", ou = "" } = {}) {
    const a = this.lire(qui, fait);
    if (a && a.etat === "sait") return false;
    this.remettre(qui, fait, this._arete(qui, fait, { etat: "sait", joue: true, debut: (a && a.etat) || "", par, ou }));
    return true;
  },
  /** L'équipe l'apprend, en bloc. Réentendu : seuls les témoins s'ajoutent. */
  apprendreEquipe({ racine, portee }, fait, { par = "", ou = "", texte = "", temoins = [] } = {}) {
    const a = this.equipe(portee, fait);
    const tous = [...new Set([...((a && a.temoins) || []), ...temoins])];
    if (a) this.remettre(a.from, fait, { ...a, temoins: tous });
    else this.remettre(racine, fait, this._arete(racine, fait, { etat: "sait", joue: true, par, ou, texte, temoins: tous }));
  },
  _arete(from, to, champs) {
    return { id: RelationsStore._uid(), from, to, type: TYPE, ...champs, since: new Date().toISOString() };
  },
  /** Une trame copiée pour une autre table : chacun y sait ce qu'il savait au
      DÉPART. `neufs` = ancien id → nouvel id. L'équipe n'a encore rien appris. */
  copier(neufs, equipes = new Set()) {
    for (const e of RelationsStore.edgesWhere({ type: TYPE })) {
      const etat = e.joue ? e.debut : e.etat;
      if (!neufs.has(e.to) || equipes.has(e.from) || !etat) continue;
      this.remettre(e.from, neufs.get(e.to), this._arete(e.from, neufs.get(e.to), { etat, ...(e.cache ? { cache: e.cache } : {}) }));
    }
  },
  /** Deux appareils ont noté la même personne : savoir l'emporte sur croire,
      les témoins se réunissent. `x` d'ici, `y` de là-bas. */
  unir(x, y) {
    const garde = x.etat !== "sait" && y.etat === "sait" ? y : x;
    const autre = garde === x ? y : x;
    const temoins = [...new Set([...(x.temoins || []), ...(y.temoins || [])])];
    return { ...garde, id: x.id, ...(garde.cache || autre.cache ? { cache: garde.cache || autre.cache } : {}), ...(temoins.length ? { temoins } : {}) };
  },

  /* ---- Dire ---- */
  /** Sans sa majuscule de début de phrase ; un nom propre la garde. */
  minuscule(t) {
    return OUTILS.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
  },
  /** Un fait derrière un verbe : « Kessler a menti. » → « que Kessler a menti ».
      Ce qui ne tient pas en une phrase se cite ; un long récit se dit par sa
      première phrase, qui doit suffire (voir `Intrigues`). */
  que(fait) {
    let t = String(fait || "").trim();
    if (t.length > 120) t = (t.match(/^.{12,}?[.!?…](?=\s+[«\p{Lu}])/u) || [t])[0];
    t = t.replace(/[.\s]+$/, "");
    if (!t) return "";
    if (/[.!?…]\s|\n/.test(t) || /^(?:\S+ ){1,3}: /.test(t) || /[?!]$/.test(t)) return `« ${t} »`;
    const d = this.minuscule(t);
    return (/^[aeiouyàâéèêëîïôûæœh]/.test(d) || /^[AEIOUÀÂÉÈÊËÎÏÔÛ]/.test(d) ? "qu'" : "que ") + d;
  },
  /** L'écart entre l'équipe et lui, en une phrase ; "" s'il n'y en a pas.
      `fait` = { fact, dit } ; `equipe` et `lui` = arêtes ou null ; `estTemoin`. */
  ecart({ fait, equipe, lui, estTemoin = false, nom = "" }) {
    const sait = !!lui && lui.etat === "sait";
    if (!equipe) return sait && fait.dit ? `croit encore ${this.que(fait.dit)}` : "";
    if (estTemoin) return "";
    if (sait) return `le sait déjà ; ${nom} n'était pas là`;
    if (!lui) return "";
    return `sait ${this.que(fait.fact)}${fait.dit ? ` ; ${nom} croit encore ${this.que(fait.dit)}` : ""}`;
  },
  /** Le même, en trois mots, pour la liste des présents. */
  marque({ equipe, lui, estTemoin = false }) {
    if (!lui) return "";
    if (!equipe) return lui.etat === "sait" ? "En sait plus que l'équipe" : "";
    return estTemoin ? "" : "L'équipe en sait plus";
  },
};

// Pont couche 2 (voir PLANS/PLAN_MODULES_ES.md).
window.Savoir = Savoir;
