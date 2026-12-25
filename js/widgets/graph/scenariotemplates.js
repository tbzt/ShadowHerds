"use strict";

/* ============================================================
   SCENARIO TEMPLATES — la biblio de squelettes de trame (lots S3/S3b).
   ------------------------------------------------------------
   Deux sources fusionnées par `all()` :
   - les squelettes INTÉGRÉS (données pures ci-dessous, immuables) ;
   - les modèles UTILISATEUR (S3b), extraits d'une trame existante et
     PERSISTÉS via Storage (clé `scenario_templates`, par édition comme
     tout le reste de la trame). Ce module devient donc adossé à Storage
     pour les modèles user — jamais de localStorage direct.

   Chaque template = une suite de `beats` (chacun mappé sur un des 6 TYPES
   de scène de S1 : accroche/repérage/action/sociale/décision/retombée) +
   des `links` par INDEX de beat (résolus en ids à la pose). Édition-NEUTRE :
   une colonne dramatique est commune aux 4 livres.

   Distinction built-in vs user : un modèle INTÉGRÉ porte `key` (immuable,
   sans `id`) ; un modèle UTILISATEUR porte `id` (généré) et peut être
   renommé/supprimé. Les intégrés (S3) : Donjon 5 salles (Johnn Four),
   Story Spine (Kenn Adams), Story Circle (Dan Harmon).

   La pose (create + addSceneNode + addSceneEdge) reste au consommateur
   (ScenarioGraph). Les modèles INTÉGRÉS n'ont pas de x,y (la vue assigne un
   flux zig-zag) ; les modèles UTILISATEUR reportent les positions arrangées
   par le MJ (`b.x/b.y`). Cf. PLANS/architecture-graphe-scenaristique.md § S3/S3b.
   ============================================================ */
import { Storage } from "../../core/storage.js";

export const ScenarioTemplates = {
  _userKey: "scenario_templates", // modèles user (Storage, par édition)

  _templates: [
    {
      key: "five-room",
      label: "Donjon en 5 salles",
      source: "Johnn Four",
      desc: "Cinq scènes, pour un run court.",
      beats: [
        { beat: "entree", type: "accroche", title: "L'entrée", body: "Ce qui garde l'entrée, et pourquoi l'équipe y va." },
        { beat: "epreuve", type: "sociale", title: "L'obstacle", body: "Un problème sans combat : négocier, comprendre, choisir." },
        { beat: "revers", type: "action", title: "L'imprévu", body: "Embuscade, trahison, mauvaise surprise." },
        { beat: "climax", type: "action", title: "L'affrontement", body: "L'équipe face à son adversaire." },
        { beat: "recompense", type: "retombée", title: "La récompense", body: "La paie, ce qu'on apprend, ce qui amène le run suivant." },
      ],
      links: [
        { from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 }, { from: 3, to: 4 },
      ],
    },
    {
      key: "story-spine",
      label: "Une histoire en sept phrases",
      source: "Kenn Adams",
      desc: "Sept débuts de phrase à compléter.",
      beats: [
        { beat: "once", type: "accroche", title: "Il était une fois…", body: "La situation avant les ennuis." },
        { beat: "everyday", type: "repérage", title: "Chaque jour…", body: "Ce qui se passe d'habitude." },
        { beat: "untiloneday", type: "décision", title: "Jusqu'au jour où…", body: "Ce qui déclenche l'histoire." },
        { beat: "becauseof1", type: "action", title: "À cause de ça…", body: "La première conséquence." },
        { beat: "becauseof2", type: "action", title: "…et à cause de ça…", body: "La conséquence suivante, plus grave." },
        { beat: "untilfinally", type: "action", title: "Jusqu'à ce qu'enfin…", body: "L'affrontement final." },
        { beat: "eversince", type: "retombée", title: "Et depuis ce jour…", body: "Ce qui a changé." },
      ],
      links: [
        { from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 },
        { from: 3, to: 4 }, { from: 4, to: 5 }, { from: 5, to: 6 },
      ],
    },
    {
      key: "story-circle",
      label: "Le parcours d'un personnage",
      source: "Dan Harmon",
      desc: "Huit scènes centrées sur un seul personnage.",
      beats: [
        { beat: "you", type: "accroche", title: "Sa vie d'avant", body: "Le quotidien du personnage." },
        { beat: "need", type: "décision", title: "Un besoin", body: "Ce qu'il veut." },
        { beat: "go", type: "repérage", title: "Le départ", body: "Il se retrouve en terrain inconnu." },
        { beat: "search", type: "action", title: "La quête", body: "Il cherche et prend des coups." },
        { beat: "find", type: "action", title: "Trouver", body: "Il obtient ce qu'il voulait." },
        { beat: "take", type: "sociale", title: "Le prix", body: "Ce que ça lui coûte." },
        { beat: "return", type: "action", title: "Le retour", body: "Il rentre." },
        { beat: "change", type: "retombée", title: "Le changement", body: "Ce qui n'est plus pareil pour lui." },
      ],
      links: [
        { from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 }, { from: 3, to: 4 },
        { from: 4, to: 5 }, { from: 5, to: 6 }, { from: 6, to: 7 },
        { from: 7, to: 0, kind: "temporelle", label: "et ça recommence" },
      ],
    },
    {
      key: "hub-spoke",
      label: "Enquête à plusieurs pistes",
      source: "d'après les scénarios d'investigation SR",
      desc: "Trois pistes à suivre dans n'importe quel ordre.",
      beats: [
        { beat: "mystere", type: "accroche", title: "Le mystère", body: "Ce que l'équipe doit découvrir.", x: 300, y: 40 },
        { beat: "base", type: "repérage", title: "Premières recherches", body: "Un contact, un lieu : de quoi trouver les trois pistes.", x: 300, y: 170 },
        { beat: "piste-gens", type: "sociale", title: "Les témoins", body: "Interroger, séduire, payer.", x: 60, y: 320 },
        { beat: "piste-terrain", type: "repérage", title: "Le terrain", body: "Traces, journaux matriciels, objets.", x: 300, y: 320 },
        { beat: "piste-force", type: "action", title: "La manière forte", body: "Filature, effraction, intimidation.", x: 540, y: 320 },
        { beat: "recoupement", type: "décision", title: "Recouper les pistes", body: "L'équipe comprend et décide quoi faire.", x: 300, y: 470 },
        { beat: "climax", type: "action", title: "Confrontation", body: "L'équipe face au responsable.", x: 300, y: 600 },
        { beat: "retombee", type: "retombée", title: "Conséquences", body: "Révéler, vendre ou se taire.", x: 300, y: 730 },
      ],
      links: [
        { from: 0, to: 1 },
        { from: 1, to: 2, kind: "libre" }, { from: 1, to: 3, kind: "libre" }, { from: 1, to: 4, kind: "libre" },
        { from: 2, to: 5 }, { from: 3, to: 5 }, { from: 4, to: 5 },
        { from: 5, to: 6 }, { from: 6, to: 7 },
      ],
    },
  ],

  /** Intégrés + user (les user d'abord absents → tableau vide). */
  all() {
    return this._templates.concat(this._readUser());
  },
  /** Résout par `key` (intégré) OU `id` (user). */
  get(idOrKey) {
    return this.all().find((t) => t && (t.key === idOrKey || t.id === idOrKey)) || null;
  },

  /* ---- Modèles UTILISATEUR (S3b), persistés via Storage (par édition) ---- */
  _readUser() {
    const raw = Storage.get(this._userKey, []);
    return Array.isArray(raw) ? raw : [];
  },
  /** Vrai si le modèle est un modèle utilisateur (renommable/supprimable). */
  isUser(t) {
    return !!(t && t.id);
  },
  /** Extrait d'une trame → enregistre un modèle user. Renvoie le modèle. */
  saveUser({ label, source = "Perso", desc = "", beats = [], links = [] } = {}) {
    const clean = String(label || "").trim();
    if (!clean) return null;
    const tpl = {
      id: "ut" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      label: clean, source, desc,
      beats: beats || [],
      links: links || [],
    };
    const list = this._readUser();
    list.push(tpl);
    Storage.set(this._userKey, list);
    return tpl;
  },
  removeUser(id) {
    if (!id) return false;
    const list = this._readUser();
    const kept = list.filter((t) => t && t.id !== id);
    if (kept.length === list.length) return false;
    Storage.set(this._userKey, kept);
    return true;
  },
  renameUser(id, label) {
    const clean = String(label || "").trim();
    if (!id || !clean) return false;
    const list = this._readUser();
    const t = list.find((x) => x && x.id === id);
    if (!t) return false;
    t.label = clean;
    Storage.set(this._userKey, list);
    return true;
  },
};
