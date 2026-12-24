"use strict";

/* ============================================================
   PLACE VIEW — où se passe quoi, tiré de ce que l'app sait déjà.
   ------------------------------------------------------------
   Un topos rangé nomme son lieu ; une scène dont on a ouvert le plan aussi.
   Le rapprochement avec un lieu gardé se fait par nom exact (casse, accents
   et espaces ignorés) : deviner davantage rangerait des runs au mauvais
   endroit. N'écrit rien.
   ============================================================ */
import { PlaceStore } from "../core/placestore.js";
import { Storage } from "../core/storage.js";

export const PlaceView = {
  /** [{ cle, nom, dossierId, titre, kind }] — `sous` borne à un dossier et
      ses descendants ; absent = toute l'édition. */
  citations(sous = null) {
    const arbre = new Map((Storage.get("dossiers", []) || []).filter((d) => d && d.id).map((d) => [d.id, d]));
    const dedans = (id) => {
      for (let i = 0; id && i < 50; i++) {
        if (id === sous) return true;
        id = arbre.get(id)?.parentId;
      }
      return false;
    };
    const out = [];
    const noter = (nom, d) => {
      const cle = PlaceStore.cle(nom);
      if (!cle || !d || (sous && !dedans(d.id))) return;
      if (!out.some((x) => x.cle === cle && x.dossierId === d.id))
        out.push({ cle, nom: String(nom).trim(), dossierId: d.id, titre: d.name || "Sans nom", kind: d.kind || "" });
    };
    for (const t of Storage.get("gen_runs", []) || []) if (t) noter(t.lieu, arbre.get(t.dossierId));
    for (const d of arbre.values()) noter(d.lieu, d);
    return out;
  },
  _est(lieu, cle) {
    return PlaceStore.cle(lieu.nom) === cle || PlaceStore.cle(lieu.origine) === cle;
  },
  /** Les runs et les scènes qui se passent dans ce lieu. */
  ici(lieu) {
    return this.citations().filter((c) => this._est(lieu, c.cle));
  },
  /** Les noms cités pas encore gardés, sans doublon. */
  aGarder(sous) {
    const lieux = PlaceStore.tous();
    const vus = new Set();
    return this.citations(sous).filter((c) => {
      if (vus.has(c.cle) || lieux.some((l) => this._est(l, c.cle))) return false;
      return !!vus.add(c.cle);
    });
  },
  /** Les lieux gardés à montrer pour ce dossier : cités dessous, ou créés
      depuis sa campagne quand c'est elle qu'on regarde. */
  de(dossierId, racine) {
    const cles = new Set(this.citations(dossierId).map((c) => c.cle));
    return PlaceStore.tous().filter(
      (l) => cles.has(PlaceStore.cle(l.nom)) || cles.has(PlaceStore.cle(l.origine)) || (dossierId === racine && l.campaignId === racine),
    );
  },
};
