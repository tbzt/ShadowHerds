"use strict";

/* ============================================================
   CHRONICLE STORE — ce que la page de campagne ne peut pas déduire.
   ------------------------------------------------------------
   Une liste plate par édition, clé additive `campaign_events` :

     { id, campaignId, kind: "evenement", texte, fiction, rang, creeLe }
     { id, campaignId, kind: "regle", cle, trace, creeLe }

   `creeLe` = date réelle de saisie, jamais retouchée. `fiction` = texte libre
   ou vide : l'app ne sait pas le trier. `rang` = la place dans la chronologie
   (un instant, au départ celui de la saisie), la seule chose que déplacent les
   flèches. « Réglé » retient l'état du fait (`trace`) : si le fait bouge, il
   revient de lui-même.

   Aucune copie en mémoire : la liste est relue à chaque fois, donc un
   changement d'édition, un import ou une synchronisation ne laisse rien de
   périmé. Feuille : dépend de Storage seul.
   ============================================================ */
import { Storage } from "./storage.js";

export const ChronicleStore = {
  _key: "campaign_events",

  _tout() {
    const l = Storage.get(this._key, []);
    return Array.isArray(l) ? l.filter((x) => x && x.id) : [];
  },
  _ecrire(liste) {
    Storage.set(this._key, liste);
  },
  _uid() {
    return "ev" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },

  /* ---- Événements ---- */
  evenements(campaignId) {
    return this._tout().filter((x) => x.kind === "evenement" && x.campaignId === campaignId);
  },
  tousEvenements() {
    return this._tout().filter((x) => x.kind === "evenement");
  },
  trouver(id) {
    return String(id || "").startsWith("ev") ? this.tousEvenements().find((x) => x.id === id) || null : null;
  },
  /** Le nom court d'un événement : son texte, sans mise en forme ni saut. */
  nommer(ev) {
    const t = ev.texte
      .replace(/@\[([^\]\n]*)\]\([^)\n]+\)/g, "$1")
      .replace(/[*_`[\]]|^#+ /gm, "")
      .replace(/\s+/g, " ")
      .trim();
    return t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, "") + "…" : t;
  },
  ajouter(campaignId, { texte, fiction = "" }) {
    const t = String(texte || "").trim();
    if (!campaignId || !t) return null;
    const ev = {
      id: this._uid(),
      campaignId,
      kind: "evenement",
      texte: t,
      fiction: String(fiction || "").trim(),
      rang: Date.now(),
      creeLe: new Date().toISOString(),
    };
    this._ecrire([...this._tout(), ev]);
    return ev;
  },
  modifier(id, { texte, fiction = "" }) {
    const t = String(texte || "").trim();
    if (!t) return false;
    return this._changer(id, { texte: t, fiction: String(fiction || "").trim() });
  },
  placer(id, rang) {
    return Number.isFinite(rang) && this._changer(id, { rang });
  },
  _changer(id, patch) {
    const l = this._tout();
    const ev = l.find((x) => x.id === id && x.kind === "evenement");
    if (!ev) return false;
    Object.assign(ev, patch);
    this._ecrire(l);
    return true;
  },
  /** Retire et REND l'événement, pour l'annulation. */
  retirer(id) {
    const l = this._tout();
    const ev = l.find((x) => x.id === id && x.kind === "evenement");
    if (!ev) return null;
    this._ecrire(l.filter((x) => x !== ev));
    return ev;
  },
  remettre(ev) {
    const l = this._tout();
    if (ev && !l.some((x) => x.id === ev.id)) this._ecrire([...l, ev]);
  },

  /* ---- « Réglé » ---- */
  /** Map clé → trace au moment où le fait a été réglé. */
  regles(campaignId) {
    return new Map(
      this._tout()
        .filter((x) => x.kind === "regle" && x.campaignId === campaignId)
        .map((x) => [x.cle, x.trace]),
    );
  },
  /** `trace` null = rouvrir. L'id se déduit de la clé : deux appareils qui
      règlent le même fait ne le comptent qu'une fois après fusion. */
  regler(campaignId, cle, trace) {
    const id = `regle:${campaignId}:${cle}`;
    const l = this._tout().filter((x) => x.id !== id);
    if (trace != null)
      l.push({ id, campaignId, kind: "regle", cle, trace: String(trace), creeLe: new Date().toISOString() });
    this._ecrire(l);
  },

  /** Purge à la suppression d'une campagne (`ids` = Set de dossiers retirés).
      Rend les ids d'événements partis, pour que l'appelant retire leurs liens. */
  purger(ids) {
    const l = this._tout();
    const reste = l.filter((x) => !ids.has(x.campaignId));
    if (reste.length !== l.length) this._ecrire(reste);
    return l.filter((x) => x.kind === "evenement" && ids.has(x.campaignId)).map((x) => x.id);
  },
  compter(ids) {
    return this._tout().filter((x) => x.kind === "evenement" && ids.has(x.campaignId)).length;
  },
};
