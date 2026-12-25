"use strict";

/* ============================================================
   PIÈCE — ce qu'on tend aux joueurs : une photo, un message, un avis.

   Leaf PUR, même règle que `Briefing` : TOUT EST AU MJ tant que ce n'est pas
   ouvert. `vue()` est la seule porte et ne recopie QUE l'ouvert ; `page()` et
   l'écran joueurs ne reçoivent que cette vue.

   Réglages, sur l'indice, le lieu ou la fiche (additifs, absents = tout fermé) :
     piece = { forme, ouverts: [clé], barres: true, textes: {clé: str}, image }
   `textes` : ce que le MJ a réécrit. Sans réécriture, le champ part de ce que
   l'app sait (`source.connu`). `image` : la sienne, sinon le portrait.
   ============================================================ */
const IMAGE = { cle: "image", nom: "Image" };
const SORT = { cle: "sort", nom: "Tampon" };

const esc = (x) =>
  String(x == null ? "" : x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const Piece = {
  /** Les champs, dans l'ordre de la page. `libelle` = l'étiquette côté joueurs. */
  FORMES: [
    {
      key: "photo", label: "Photo", fichier: "photo",
      champs: [IMAGE, { cle: "titre", nom: "Nom" }, { cle: "legende", nom: "Légende", long: true }, { cle: "date", nom: "Date" }, SORT],
    },
    {
      key: "message", label: "Message", fichier: "message", titre: "Message intercepté",
      champs: [
        { cle: "de", nom: "Expéditeur", libelle: "De" },
        { cle: "a", nom: "Destinataire", libelle: "À" },
        { cle: "date", nom: "Date", libelle: "Reçu" },
        { cle: "texte", nom: "Message", long: true },
      ],
    },
    {
      key: "avis", label: "Avis de recherche", fichier: "avis-de-recherche", titre: "Avis de recherche",
      champs: [
        IMAGE,
        { cle: "titre", nom: "Nom" },
        { cle: "signalement", nom: "Signalement", libelle: "Signalement", long: true },
        { cle: "motif", nom: "Motif", libelle: "Recherché pour", long: true },
        { cle: "prime", nom: "Prime", libelle: "Prime" },
        { cle: "appel", nom: "Contact", libelle: "Contacter" },
        SORT,
      ],
    },
  ],
  forme(key) {
    return this.FORMES.find((f) => f.key === key) || this.FORMES[0];
  },

  /** Les réglages, complets et sûrs quel que soit le contenu lu. */
  reglages(piece, defaut = "photo") {
    const p = piece || {};
    return {
      forme: this.forme(p.forme || defaut).key,
      ouverts: Array.isArray(p.ouverts) ? p.ouverts : [],
      barres: p.barres !== false,
      textes: p.textes && typeof p.textes === "object" ? p.textes : {},
      image: typeof p.image === "string" && p.image.startsWith("data:image/") ? p.image : "",
    };
  },

  /** Les champs de la forme choisie, pour le panneau du MJ. `source` =
      `{ forme, connu: {clé: texte} }`. */
  lignes(piece, source) {
    const r = this.reglages(piece, source.forme);
    return this.forme(r.forme).champs.map((c) => ({
      ...c,
      valeur: c === IMAGE ? "" : String(r.textes[c.cle] ?? source.connu[c.cle] ?? ""),
      ouvert: r.ouverts.includes(c.cle),
    }));
  },

  /** Ce que la page a le droit de savoir. `image` : l'adresse `data:` prête. */
  vue(piece, source, image) {
    const r = this.reglages(piece, source.forme);
    const f = this.forme(r.forme);
    const lignes = this.lignes(piece, source).map((l) => ({ ...l, valeur: l.valeur.trim() }));
    const lu = (cle) => {
      const l = lignes.find((x) => x.cle === cle);
      if (!l || !l.valeur) return "";
      return l.ouvert ? l.valeur : r.barres ? null : "";
    };
    const sort = lignes.find((l) => l.cle === "sort");
    const photo = lignes.find((l) => l.cle === "image");
    return {
      forme: f.key,
      // null = fermé, une barre ; "" = rien à dire.
      titre: lu("titre"),
      corps: lu(f.key === "message" ? "texte" : "legende"),
      date: f.key === "photo" ? lu("date") : "",
      sort: sort && sort.ouvert ? sort.valeur : "",
      image: photo && photo.ouvert ? { src: /^data:image\//.test(image || "") ? image : "" } : null,
      champs: lignes
        .filter((l) => l.libelle && l.valeur && (l.ouvert || r.barres))
        .map((l) => ({ libelle: l.libelle, texte: l.ouvert ? l.valeur : null })),
    };
  },

  /** Rien d'ouvert : il n'y a pas de pièce à donner. */
  vide(vue) {
    return !(vue.titre || vue.corps || vue.date || vue.sort || vue.image || vue.champs.some((c) => c.texte !== null));
  },

  /** Nom du fichier : le titre seulement s'il est ouvert. */
  nomFichier(vue) {
    const mot = (vue.titre || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    return `${this.forme(vue.forme).fichier}${mot ? `-${mot}` : ""}.html`;
  },

  /** La page, autonome : ni script, ni lien, ni ressource extérieure. `habit` =
      `{edition, css}`. `ecran` : agrandie pour l'écran joueurs. */
  page(vue, { edition, css, ecran = false }) {
    const f = this.forme(vue.forme);
    const barre = `<span class="b-barre" role="img" aria-label="Passage caviardé"></span>`;
    const texte = (t, balise) => (t === null ? barre : esc(t)) && `<${balise}>${t === null ? barre : esc(t)}</${balise.split(" ")[0]}>`;
    const photo = vue.image
      ? `<figure class="p-photo">${vue.image.src ? `<img src="${esc(vue.image.src)}" alt="">` : this._silhouette()}</figure>`
      : "";
    const champs = vue.champs
      .map((c) => `<div><dt>${esc(c.libelle)}</dt><dd>${c.texte === null ? barre : esc(c.texte)}</dd></div>`)
      .join("");
    const nom = vue.titre === "" ? "" : texte(vue.titre, f.titre ? 'p class="p-nom"' : "h1");
    return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>${esc(vue.titre || f.titre || f.label)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<style>${css}</style></head>
<body data-ed="${esc(edition)}"${ecran ? " data-ecran" : ""}><main class="b-page f-${f.key}">
${f.titre ? `<h1>${esc(f.titre)}</h1>` : ""}
${photo}
${vue.sort ? `<p class="p-tampon">${esc(vue.sort)}</p>` : ""}
${nom}
${champs ? `<dl>${champs}</dl>` : ""}
${vue.corps === "" ? "" : texte(vue.corps, 'p class="p-corps"')}
${vue.date === "" ? "" : texte(vue.date, 'p class="p-date"')}
</main></body></html>`;
  },
  /** Pas d'image : un cadrage vide, jamais un faux portrait. */
  _silhouette() {
    return `<svg viewBox="0 0 300 300" role="img" aria-label="Pas d'image"><path d="M20 60V20H60M240 20H280V60M280 240V280H240M60 280H20V240" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="150" cy="120" r="46"/><path d="M62 262c6-58 44-82 88-82s82 24 88 82z"/></svg>`;
  },
};
