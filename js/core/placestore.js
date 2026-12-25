"use strict";

/* ============================================================
   PLACE STORE — les lieux que le meneur garde.
   ------------------------------------------------------------
   Une liste plate par édition, clé additive `places` :

     { id, nom, note, origine, campaignId, creeLe }

   `origine` = le nom au moment où le lieu a été gardé : c'est lui qui
   retrouve les runs et les scènes qui s'y passent, même renommé depuis.
   `campaignId` = la racine où il a été créé, ou "" ; il dit où le montrer,
   rien de plus (supprimer la campagne ne supprime pas le lieu).

   Ses liens vivent dans RelationsStore, comme ceux de tout le monde.
   Aucune copie en mémoire, comme `ChronicleStore` : relu à chaque accès.
   ============================================================ */
import { Storage } from "./storage.js";
import { Utils } from "./utils.js";

export const PlaceStore = {
  _key: "places",

  tous() {
    const l = Storage.get(this._key, []);
    return Array.isArray(l) ? l.filter((x) => x && x.id) : [];
  },
  /** Clé de rapprochement de deux noms : casse, accents et espaces ignorés. */
  cle(nom) {
    return Utils.searchNorm(nom).replace(/\s+/g, " ").trim();
  },
  /** Le préfixe évite de relire la liste pour un id qui n'est pas un lieu. */
  trouver(id) {
    return String(id || "").startsWith("lieu-") ? this.tous().find((x) => x.id === id) || null : null;
  },
  /** Crée le lieu, ou rend celui qui porte déjà ce nom. */
  ajouter({ nom, note = "", campaignId = "" }) {
    const n = String(nom || "").trim();
    if (!n) return null;
    const l = this.tous();
    const cle = this.cle(n);
    const deja = l.find((x) => this.cle(x.nom) === cle || this.cle(x.origine) === cle);
    if (deja) return deja;
    const lieu = {
      id: "lieu-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      nom: n,
      note,
      origine: n,
      campaignId: campaignId || "",
      creeLe: new Date().toISOString(),
    };
    Storage.set(this._key, [...l, lieu]);
    return lieu;
  },
  /** Un nom vide est ignoré : un lieu sans nom ne se retrouve plus. */
  modifier(id, { nom, note, piece }) {
    const l = this.tous();
    const lieu = l.find((x) => x.id === id);
    if (!lieu) return false;
    if (nom != null && String(nom).trim()) lieu.nom = String(nom).trim();
    if (note != null) lieu.note = String(note);
    if (piece) lieu.piece = piece; // réglages de la pièce à donner (rules/piece.js)
    Storage.set(this._key, l);
    return true;
  },
  /** Retire et REND le lieu, pour l'annulation. */
  retirer(id) {
    const l = this.tous();
    const lieu = l.find((x) => x.id === id);
    if (!lieu) return null;
    Storage.set(this._key, l.filter((x) => x !== lieu));
    return lieu;
  },
  /** La campagne a disparu, pas le lieu. Rend de quoi le relier. */
  delier(ids) {
    const l = this.tous();
    const pris = l.filter((x) => ids.has(x.campaignId)).map((x) => ({ id: x.id, campaignId: x.campaignId }));
    if (pris.length) Storage.set(this._key, l.map((x) => (ids.has(x.campaignId) ? { ...x, campaignId: "" } : x)));
    return pris;
  },
  relier(pris) {
    if (!pris.length) return;
    const ou = new Map(pris.map((p) => [p.id, p.campaignId]));
    Storage.set(this._key, this.tous().map((x) => (ou.has(x.id) && !x.campaignId ? { ...x, campaignId: ou.get(x.id) } : x)));
  },
  remettre(lieu) {
    const l = this.tous();
    if (lieu && !l.some((x) => x.id === lieu.id)) Storage.set(this._key, [...l, lieu]);
  },
};
