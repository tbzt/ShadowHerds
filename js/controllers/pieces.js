"use strict";

/* ============================================================
   PIÈCES — d'un indice, d'un lieu ou d'une fiche à la pièce qu'on tend.
   ------------------------------------------------------------
   Un seul geste, délégué au document : `data-action="piece-ouvrir"` avec
   `data-genre` (indice | lieu | fiche), `data-id`, et `data-scenario` pour un
   indice. Ici on retrouve l'objet, ce que l'app en sait déjà et où ranger les
   réglages ; le reste est à `PiecePanel` et `Piece`.

   Montrer une pièce ne coche pas l'indice : révéler reste un geste du MJ.
   ============================================================ */
import { PlaceStore } from "../core/placestore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { UI } from "../widgets/kit/ui.js";
import { PiecePanel } from "../widgets/play/piecepanel.js";
import { PnjLookup } from "./pnjlookup.js";
import { Settings } from "./settings.js";

const GENRE = { M: "homme", F: "femme" };
const SORT = { mort: "Mort", arrete: "Sous les verrous" };

export const Pieces = {
  init() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest('[data-action="piece-ouvrir"]');
      if (el) this.ouvrir(el.dataset);
    });
  },

  ouvrir({ genre, id, scenario }) {
    const s = this[`_${genre}`]?.(id, scenario);
    if (!s) return toast("Introuvable : il a peut-être été supprimé.", "warning");
    PiecePanel.open({
      cle: `${genre}:${id}`,
      edition: App.editionModule.id,
      fontes: App.editionModule.briefingFontes,
      onEcran: () => Settings.openSpectator(),
      // L'écran d'où l'on vient a pu se redessiner : on y retrouve le bouton.
      onFerme: () => {
        const b = [...document.querySelectorAll('[data-action="piece-ouvrir"]')].find((x) => x.dataset.id === id && x.offsetParent);
        if (document.activeElement === document.body) b?.focus();
      },
      ...s,
    });
  },

  _indice(id, scenario) {
    const sc = ScenarioStore.get(scenario);
    const c = sc && sc.clues.find((x) => x.id === id);
    if (!c) return null;
    return {
      nom: c.description || "indice",
      piece: c.piece,
      source: { forme: "message", connu: { texte: c.description, legende: c.description } },
      onChange: (piece) => ScenarioStore.updateClue(scenario, id, { piece }),
    };
  },
  _lieu(id) {
    const l = PlaceStore.trouver(id);
    if (!l) return null;
    return {
      nom: l.nom,
      piece: l.piece,
      source: { forme: "photo", connu: { titre: l.nom, legende: l.note } },
      onChange: (piece) => PlaceStore.modifier(id, { piece }),
    };
  },
  _fiche(id) {
    const p = PnjLookup.find(id);
    if (!p || !UI._entityCopies(id).length) return null;
    return {
      nom: p.name || "Sans nom",
      piece: p.piece,
      portrait: p.portraitUrl || "",
      source: {
        forme: "photo",
        connu: {
          titre: p.name,
          de: p.name,
          signalement: [p.meta || p.metatype, GENRE[p.gender]].filter(Boolean).join(", "),
          sort: SORT[p.destin && p.destin.etat] || "",
        },
      },
      onChange: (piece) => {
        for (const c of UI._entityCopies(id)) c.piece = piece;
        UI.persistEntity(id);
      },
    };
  },
};

if (document.readyState === "complete") Pieces.init();
else document.addEventListener("DOMContentLoaded", () => Pieces.init(), { once: true });
