"use strict";

/* ============================================================
   PNJ LOOKUP — résolution d'une entité à travers les pools
   (génération transitoire, Ombres portées, contacts, spiders liés
   aux serveurs, PJ). Résolution publique unique, sans dépendance
   remontante : les consommateurs l'appellent, elle ne connaît
   personne en retour. Étendue par la palette : `search`.
   ============================================================ */
import { ChronicleStore } from "../core/chroniclestore.js";
import { PlaceStore } from "../core/placestore.js";
import { Characters } from "./characters.js";
import { ContactsBook } from "./contactsbook.js";
import { Gen } from "./generator.js";
import { Servers } from "./servers.js";
import { Shadows } from "./shadows.js";
import { Utils } from "../core/utils.js";

export const PnjLookup = {
  /** Résolution unique par id, remplace Dice._lookupPnj, UI._findPNJ et
      EditModal._find (périmètres divergents, supprimés).
      Ordre de priorité (coût de recherche : cas le plus fréquent d'abord) :
        1. Gen.pool     — généré mais pas encore sauvegardé ;
        2. Shadows      — figurant sauvegardé (Ombres portées) ;
        3. Characters   — personnage jouable ;
        4. ContactsBook — contact sauvegardé ;
        5. Servers      — spider lié à un serveur Matrice. */
  find(id) {
    if (!id) return null;
    const fromPool = Gen.findInPool(id);
    if (fromPool) return fromPool;
    const fromShadows = Shadows.data.all.find((p) => p.id === id);
    if (fromShadows) return fromShadows;
    const fromCharacters = Characters.data.all.find((p) => p.id === id);
    if (fromCharacters) return fromCharacters;
    const fromContacts = ContactsBook.data.all.find((p) => p.id === id);
    if (fromContacts) return fromContacts;
    return Servers.findSpider(id);
  },

  /** Lieux et événements : ils se cherchent, se mentionnent et se relient,
      mais n'ont pas de fiche de jeu. `find` les ignore exprès, donc ni le
      combat ni le casting ni l'édition ne peuvent les prendre pour des gens. */
  _horsFiche(id) {
    const lieu = PlaceStore.trouver(id);
    if (lieu) return { id, name: lieu.nom, type: "lieu" };
    const ev = ChronicleStore.trouver(id);
    return ev ? { id, name: ChronicleStore.nommer(ev), type: "evenement" } : null;
  },

  /** Recherche par nom/archétype à travers les bibliothèques sauvegardées
      (palette de commandes ; mentions `@`). Résultats typés, bornés.
      Étend PnjLookup — jamais un résolveur concurrent (garde-fou CONTRIBUTING).
      Tri : les entités dont le NOM commence par la saisie d'abord — c'est ce
      qu'attend l'auteur qui tape « @N » pour retrouver « Nita ». */
  search(query) {
    const q = Utils.searchNorm(query || "");
    if (!q) return [];
    const words = q.split(/\s+/).filter(Boolean);
    const first = words[0];
    const hayOf = (e) =>
      Utils.searchNorm(
        [e.name, e.archetype, e.role, e.profession, e.metatype]
          .filter(Boolean)
          .join(" "),
      );
    const out = [];
    const scan = (arr, type) => {
      if (!arr) return;
      for (const e of arr) {
        const hay = hayOf(e);
        if (words.every((w) => hay.includes(w))) {
          // rang 0 : le nom commence par la saisie ; rang 1 : simple
          // sous-chaîne d'un autre champ (archétype, rôle…).
          const rank = Utils.searchNorm(e.name || "").startsWith(first) ? 0 : 1;
          out.push({ id: e.id, name: e.name || "Sans nom", type, _rank: rank });
        }
      }
    };
    scan(Shadows.data.all, "pnj");
    scan(Characters.data.all, "pj");
    scan(ContactsBook.data.all, "contact");
    scan(Servers.data.all, "server");
    scan(PlaceStore.tous().map((l) => ({ id: l.id, name: l.nom })), "lieu");
    scan(ChronicleStore.tousEvenements().map((ev) => ({ id: ev.id, name: ChronicleStore.nommer(ev), role: ev.texte })), "evenement");
    // tri stable (JS moderne) : préserve l'ordre des collections à rang égal.
    out.sort((a, b) => a._rank - b._rank);
    return out.slice(0, 30).map(({ _rank, ...r }) => r);
  },

  /** id → { id, name, type, pcColor? } (même forme qu'un résultat de
      `search`, + `pcColor` s'il est posé), pour résoudre le NOM COURANT d'une
      mention `@[…](id)` et y naviguer. Balaie les quatre bibliothèques
      sauvegardées offertes par `search` (PNJ, PJ, contact, serveur), puis les
      lieux et les événements. `null`
      si l'id ne résout plus (entité supprimée). */
  locate(id) {
    if (!id) return null;
    const hit = (arr, type) => {
      const e = arr && arr.find((x) => x.id === id);
      if (!e) return null;
      const r = { id: e.id, name: e.name || "Sans nom", type };
      // `pcColor` pour TOUT type (Lot 4 : la couleur de nœud n'est plus réservée
      // aux PJ) — la projection graphe la lit d'ici.
      if (e.pcColor) r.pcColor = e.pcColor;
      // `portraitUrl` (P2) : portrait IA déjà généré depuis la carte — la
      // projection du graphe des Liens l'incruste dans le nœud (casting board).
      if (e.portraitUrl) r.portraitUrl = e.portraitUrl;
      return r;
    };
    return (
      hit(Shadows.data.all, "pnj") ||
      hit(Characters.data.all, "pj") ||
      hit(ContactsBook.data.all, "contact") ||
      hit(Servers.data.all, "server") ||
      this._horsFiche(id)
    );
  },
};

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.PnjLookup = PnjLookup;
