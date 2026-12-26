"use strict";

/* ============================================================
   AFFAIRE — le double fond d'un topos : un contrat, et sa vérité.
   ------------------------------------------------------------
   Pur : ni DOM, ni `App`, ni stores. `ToposCatalog` tire le conflit (qui paie,
   contre qui, où, pour combien) ; ce module y ajoute une intrigue compatible
   (`INTRIGUES`), nomme cinq personnes et accorde les textes. `RunGen` l'appelle
   et enregistre.

   Sur le topos, tout est additif ; un topos d'avant n'a rien de tout cela et
   se lit comme avant :
     contrat   ce que le client demande : la seule part qui peut aller aux
               joueurs (`Briefing`)
     affaire = {
       intrigue, titre,         l'intrigue tirée
       dit, vrai,               ce qui se raconte, ce qui est vrai
       gens: [{ role, nom, genre, metier, veut, cache | croit, cede, pnjId?, pose? }],
       indices: [{ ou, mode, texte, par }],   par = rôle de qui le donne, ou ""
       motif, question, fonce, agenda?,
       tirage,                  noms, objet, tiers : une autre vérité les garde
     }
     pnjId = sa fiche, créée avec la trame ; pose = l'intrigue écrite dessus.
     Tant que le run a une trame, elle seule montre ces textes.
   Rôles : C client, V cible, A adversaire, T témoin, P proche.
   ============================================================ */
import { Utils } from "../core/utils.js";
import { INTRIGUES } from "./intrigues.js";
import { SUITES } from "./suites.js";
import { ToposCatalog } from "./toposcatalog.js";

const maj = (s) => s[0].toUpperCase() + s.slice(1);
const r = (l) => Utils.rand(l);

const GENRES = {
  extraction: "Extraction", vol_donnees: "Vol de données", sabotage: "Sabotage", liquidation: "Élimination",
  protection: "Protection", intimidation: "Intimidation", enquete: "Enquête", escorte: "Escorte",
  recuperation_objet: "Récupération", filature: "Filature", chasse_a_la_prime: "Chasse à la prime", arnaque: "Arnaque",
};
const SUR_OBJET = ["vol_donnees", "enquete", "recuperation_objet"];

/* Prénoms accordés au genre : les textes disent « il » ou « elle ». */
const PRENOMS = {
  F: ["Ilse", "Nadia", "Rosa", "Priya", "Greta", "Yara", "Salma", "Mei", "Inès", "Clara", "Hana", "Miwa", "Sofia", "Leïla", "Amara", "Zofia", "Carmen", "Brigid", "Noor", "Vera", "Kiona", "Lucia", "Fatou", "Ingrid", "Paloma", "Sunniva", "Dalia", "Marta", "Irina", "Eun-ji", "Naomi", "Thandi", "Beatriz", "Olga", "Celeste", "Winona"],
  M: ["Tomas", "Wei", "Emil", "Joss", "Milo", "Dorian", "Anton", "Bastien", "Ruben", "Oskar", "Kenji", "Ryo", "Mateo", "Karim", "Kwame", "Piotr", "Diego", "Cormac", "Tariq", "Viktor", "Chayton", "Marco", "Ousmane", "Sven", "Rafael", "Bjorn", "Samir", "Lukas", "Dimitri", "Min-jun", "Elias", "Sipho", "Tiago", "Igor", "Cyrus", "Dakota"],
};
/* Métiers : [au masculin, au féminin]. */
const CIBLES = [["chimiste", "chimiste"], ["comptable", "comptable"], ["chirurgien de rue", "chirurgienne de rue"], ["ingénieur", "ingénieure"], ["patron de bar", "patronne de bar"], ["traducteur", "traductrice"], ["architecte", "architecte"], ["avocat", "avocate"], ["pilote de fret", "pilote de fret"], ["programmeur", "programmeuse"]];
const TEMOINS = {
  industriel: [["Garde de nuit", "Garde de nuit"], ["Cariste", "Cariste"], ["Mécanicien", "Mécanicienne"]],
  corporatiste: [["Agent d'entretien", "Agente d'entretien"], ["Réceptionniste", "Réceptionniste"], ["Coursier", "Coursière"]],
  residentiel: [["Gardien de l'immeuble", "Gardienne de l'immeuble"], ["Voisin de palier", "Voisine de palier"], ["Livreur de repas", "Livreuse de repas"]],
  commercial: [["Serveur", "Serveuse"], ["Vigile", "Vigile"], ["Cuisinier", "Cuisinière"]],
  abandonne: [["Squatteur", "Squatteuse"], ["Ferrailleur", "Ferrailleuse"]],
  naturel: [["Passeur", "Passeuse"], ["Cueilleur de champignons", "Cueilleuse de champignons"]],
};
const ADVERSAIRES = {
  corpo: ["Responsable de la sécurité", "Responsable de la sécurité"], gouv: ["Officier de liaison", "Officière de liaison"],
  "pègre": ["Lieutenant", "Lieutenante"], gang: ["Chef de bande", "Cheffe de bande"], loi: ["Capitaine", "Capitaine"],
  dragon: ["Émissaire", "Émissaire"], magie: ["Voix du groupe", "Voix du groupe"], culte: ["Voix du culte", "Voix du culte"],
  policlub: ["Responsable de quartier", "Responsable de quartier"], goules: ["Négociateur", "Négociatrice"],
  ia: ["Technicien à son service", "Technicienne à son service"], autre: ["Bras droit du chef", "Bras droit du chef"],
};
/* Objets : [un…, le…, féminin]. Aucun ne commence par une voyelle. */
const OBJETS = [["un prototype de drone médical", "le prototype", 0], ["une statuette aztèque", "la statuette", 1], ["un registre sur vrai papier", "le registre", 0], ["une lame ancienne", "la lame", 1], ["un violon d'avant l'Éveil", "le violon", 0], ["une mallette d'échantillons", "la mallette", 1]];
const DONNEES = [["une carte mémoire", "la carte mémoire", 1], ["un dossier chiffré", "le dossier", 0], ["une bande d'archives", "la bande", 1]];
const INSTALLATIONS = [["un groupe électrogène", "le groupe électrogène", 0], ["une station de pompage", "la station de pompage", 1], ["un relais de communication", "le relais de communication", 0], ["une chaufferie", "la chaufferie", 1]];

/* Suivre quelqu'un demande de savoir où il sera. */
const MATINS = ["8 h, prend un café dans le même bar", "7 h, prend le métro", "9 h, passe au marché"];
const JOURNEES = ["10 h à 18 h, travaille, avec une pause seul{e} sur le toit", "11 h, a rendez-vous, jamais deux fois à la même adresse", "10 h à 17 h, travaille, rideaux tirés"];
const SOIRS = ["20 h, dîne seul{e} dans le même restaurant", "21 h, passe vingt minutes dans une église", "19 h, va dans une salle de sport, mais ne s'entraîne pas"];

/* Le petit bonus reste, là où il a un sens. */
const BONUS_LIBRE = /sécurité ordinaire|alarme|fausse piste|traces dans les logs/;
const BONUS_SELON = { "second fichier": ["vol_donnees", "enquete"], accident: ["sabotage", "liquidation"], informateur: ["sabotage", "vol_donnees"], photos: ["vol_donnees", "enquete", "filature"] };

const de = (f) => ToposCatalog._de(f.n);
const a = (f) => ToposCatalog._aux(f.n);
/** « Mitsuhama (MCT) » se lit « Mitsuhama » dans une phrase. */
/* Ni trêve, ni accord, ni argent à leur confier. */
const SANS_PAROLE = ["ruche_insecte", "toxiques", "meute_infectee", "ia_renegat"];
const PARLEMENTE = ["autre-camp", "client-attaque", "deja-plumee"];
const court = (nom) => nom.replace(/ \(.*\)/, "").replace(" / Lone Star", "");

/** Élisions et contractions laissées par l'assemblage : « de Okafor » →
    « d'Okafor », « à le stock » → « au stock ». */
const accorder = (v) =>
  typeof v !== "string"
    ? v
    : v
        .replace(/(?<!\p{L})((?:lors|puis|jus)?qu|d)e (?=(?!onze)[aeiouyàâéèêëîïôûœAEIOUÀÂÉÈÊËÎÏÔÛŒ]|Horizon|Humanis)(?!Yo|Ya|Yu)/gu, "$1'")
        .replace(/(?<!\p{L})(d)e les? (?=\p{L})/gu, (m) => (/les /.test(m) ? "des " : "du "))
        // La ponctuation double ne part jamais seule à la ligne.
        .replace(/« /g, "«\u00a0").replace(/ ([»?!;:¥])/g, "\u00a0$1")
        .replace(/(?<!\p{L})à (les?) (?=\p{L})/gu, (m, art) => (art === "les" ? "aux " : "au "));

export const Affaire = {
  GENRES,
  /** Les six étapes d'une affaire : un modèle de trame, hors du choix du MJ. */
  MODELE: {
    key: "affaire",
    beats: [
      { beat: "mystere", type: "accroche", title: "Le job", x: 300, y: 40 },
      { beat: "piste-terrain", type: "repérage", title: "Repérage", x: 120, y: 190 },
      { beat: "piste-gens", type: "sociale", title: "Interroger les PNJ", x: 480, y: 190 },
      { beat: "recoupement", type: "décision", title: "Décision", x: 300, y: 340 },
      { beat: "climax", type: "action", title: "Opposition", x: 480, y: 470 },
      { beat: "retombee", type: "retombée", title: "Conséquences", x: 300, y: 600 },
    ],
    links: [{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 3 }, { from: 3, to: 4 }, { from: 4, to: 5, isEscapeHatch: true }],
  },

  /* ---- Choisir ---- */
  /** Les intrigues qui tiennent sur ce topos. */
  possibles(topos) {
    const type = topos.mandant && topos.mandant !== "particulier" ? ToposCatalog.typeOf(topos.mandant) : null;
    return INTRIGUES.filter(
      (I) =>
        I.pour.includes(topos.objectif) &&
        !(I.sauf || []).includes(topos.siteType) &&
        !(I.pasLieu && I.pasLieu.test(topos.lieu || "")) &&
        !(SANS_PAROLE.includes(topos.opposition) && PARLEMENTE.includes(I.id)) &&
        (!I.mand || (type && (I.mand === "*" || I.mand === type))),
    );
  },
  /** Remplace des noms, mot entier, dans tous les textes d'un objet (copie).
      `paires` = `[[ancien, nouveau], …]`, en une passe. */
  renommer(o, paires) {
    const vers = new Map(paires);
    const motif = paires.map(([a]) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const re = new RegExp(`(?<![\\p{L}\\p{N}-])(?:${motif})(?![\\p{L}\\p{N}-])`, "gu");
    const voir = (v) =>
      typeof v === "string" ? v.replace(re, (m) => vers.get(m))
      : Array.isArray(v) ? v.map(voir)
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, voir(x)]))
      : v;
    return voir(o);
  },
  /** Le nom entier, et le nom de famille seul si personne d'autre ne le porte. */
  paires(ancien, nouveau, autres = []) {
    const famille = (n) => n.trim().split(" ").at(-1);
    const l = [[ancien, nouveau]];
    const f = famille(ancien);
    if (f !== ancien && f !== famille(nouveau) && !autres.some((n) => famille(n) === f)) l.push([f, famille(nouveau)]);
    return l;
  },
  /** `vues` = ids déjà tirés dans la campagne (avec répétitions). Une intrigue
      ne revient que si toutes ont servi. Parmi celles qui restent, le client
      ment une fois sur quatre : au-delà, les joueurs l'attendent. */
  _choisir(topos, vues = []) {
    const toutes = this.possibles(topos);
    if (!toutes.length) return null;
    const fois = (I) => vues.filter((id) => id === I.id).length;
    const min = Math.min(...toutes.map(fois));
    const neuves = toutes.filter((I) => fois(I) === min);
    const menteurs = neuves.filter((I) => I.fam === "client");
    const autres = neuves.filter((I) => I.fam !== "client");
    if (!menteurs.length || !autres.length) return r(neuves);
    return r(Math.random() < 0.25 ? menteurs : autres);
  },

  /* ---- Tirer ---- */
  /** Ce qu'il faut écrire sur le topos, ou `null` si aucune intrigue ne tient.
      `garde` = le `tirage` précédent : mêmes personnes, même objet. */
  tirer(topos, { vues = [], garde = null } = {}) {
    const I = this._choisir(topos, vues);
    return I && this.ecrire(I, topos, garde || this._tirage(topos));
  },
  _tirage(topos) {
    const pris = new Set();
    const personne = (metiers) => {
      const genre = r(["F", "M"]);
      let prenom, nom;
      do {
        prenom = r(PRENOMS[genre]);
        nom = r(this._familles());
      } while (nom === prenom || pris.has(nom) || pris.has(prenom));
      pris.add(nom).add(prenom);
      return { prenom, nom, genre, metier: metiers ? metiers[genre === "F" ? 1 : 0] : "" };
    };
    const cle = topos.opposition;
    const tiers = Object.keys(ToposCatalog.factions).filter(
      (k) => ![cle, topos.mandant].includes(k) && ["corpo", "pègre"].includes(ToposCatalog.typeOf(k)),
    );
    return {
      gens: {
        C: personne(), V: personne(r(CIBLES)),
        A: personne(cle ? ADVERSAIRES[ToposCatalog.typeOf(cle)] || ADVERSAIRES.corpo : ADVERSAIRES.autre),
        T: personne(r(TEMOINS[topos.siteType] || TEMOINS.commercial)), P: personne(),
      },
      objet: r(topos.objectif === "sabotage" ? INSTALLATIONS : topos.objectif === "vol_donnees" ? DONNEES : OBJETS),
      tiers: r(tiers),
      ...(topos.objectif === "filature" ? { agenda: [r(MATINS), r(JOURNEES), r(SOIRS)] } : {}),
    };
  },
  /** Noms de famille du catalogue, sauf ceux qu'une phrase accorderait mal. */
  _familles() {
    return (this._noms ||= [...new Set(Object.values(Utils._lastNames).flat())].filter((n) => /^\p{Lu}\p{Ll}{2,}$/u.test(n) && !/^[HY]/.test(n)));
  },

  /** Tout ce que les textes reçoivent (voir `Intrigues`). */
  _contexte(I, topos, tirage) {
    const X = (role) => {
      const { prenom, nom, genre, metier } = tirage.gens[role];
      const f = genre === "F";
      const m = role === "T" && I.metier ? I.metier[f ? 1 : 0] : metier;
      return { role, genre, n: `${prenom} ${nom}`, c: nom, m, f, il: f ? "elle" : "il", Il: f ? "Elle" : "Il", e: f ? "e" : "" };
    };
    const F = (cle, nom) => {
      const n = court(nom || (ToposCatalog.factions[cle] || {}).nom || "la partie adverse");
      return { n, a: /^les /.test(n) ? "ont" : "a" };
    };
    const O = this._objet(I.objet || tirage.objet, topos.objectif);
    const obj = topos.objectif;
    // Une escroquerie rapporte plus que ce qu'elle coûte : cinq fois la paie de
    // quatre runners.
    const somme = `${(Math.max(100, Math.round((ToposCatalog.montant(topos.payment) * 20) / 1e5) * 100) * 1000).toLocaleString("fr-FR")} ¥`;
    return {
      C: X("C"), V: X("V"), A: X("A"), T: X("T"), P: X("P"), O, obj,
      k: obj === "sabotage" ? "L" : SUR_OBJET.includes(obj) ? "O" : "P",
      opp: F(topos.opposition, topos.factionNom), mand: F(topos.mandant), tiers: F(tirage.tiers), somme, de, a,
    };
  },
  /** Et s'ils refusent, doublent le client, se font prendre : `{ refuse, double,
      pris }`, chacun `[ce qui se passe, par où ça repart]`. Relu du tirage. */
  suites(topos) {
    const x = topos.affaire;
    const I = x && INTRIGUES.find((q) => q.id === x.intrigue);
    if (!I) return null;
    const s = SUITES[I.id](this._contexte(I, topos, x.tirage));
    return Object.fromEntries(Object.entries(s).map(([k, l]) => [k, l.map(accorder)]));
  },

  /** Qui paie, qui est en face, comme on les nomme dans une phrase. */
  camps(topos) {
    const nom = (cle, sien) => (cle && cle !== "particulier") || sien ? court(sien || (ToposCatalog.factions[cle] || {}).nom || "") : "";
    return { mand: nom(topos.mandant), opp: nom(topos.opposition, topos.factionNom) };
  },

  ecrire(I, topos, tirage) {
    const ctx = this._contexte(I, topos, tirage);
    const { O, obj } = ctx;
    const x = I.f(ctx);
    const gens = x.gens.map(({ x: q, m, veut, cache, croit, cede }) => ({
      role: q.role, nom: q.n, genre: q.genre, metier: accorder(maj(m)), veut: accorder(veut),
      ...(cache ? { cache: accorder(cache) } : { croit: accorder(croit) }), cede: accorder(cede),
    }));
    const V = ctx.V;
    const affaire = {
      intrigue: I.id, titre: I.titre,
      dit: accorder(x.dit), vrai: accorder(x.vrai), gens,
      indices: x.ind.map((q) => ({ ou: accorder(q.ou), mode: q.mode, texte: accorder(r(q.t)), par: q.x ? q.x.role : "" })),
      motif: accorder(x.motif), question: accorder(x.q), fonce: accorder(x.fonce),
      ...(tirage.agenda ? { agenda: tirage.agenda.map((l) => maj(l.replace("{e}", V.e).replace("{il}", V.il))) } : {}),
      tirage,
    };
    return {
      type: `${GENRES[obj]}, ${ctx.k === "P" && !I.objet ? V.n : O.le}`,
      client: `${ctx.C.n} (${ctx.C.f ? "Mme" : "M."} Johnson, pour ${ctx.mand.n})`,
      contrat: accorder(x.mission),
      complication: "", complicationKind: null, injectedRole: null,
      objectif2: this._bonus(obj), objectif2Key: null,
      affaire,
    };
  },
  _objet([un, le, f], obj) {
    return { un, le, Le: maj(le), la: f ? "de " + le : "du " + le.slice(3), ee: f ? "e" : "", lui: f ? "la" : "le", verbe: obj === "vol_donnees" ? "Voler" : "Reprendre" };
  },
  _bonus(obj) {
    return r(
      ToposCatalog.bonus.filter((b) => !b || BONUS_LIBRE.test(b) || Object.entries(BONUS_SELON).some(([mot, l]) => b.includes(mot) && l.includes(obj))),
    );
  },

  /** Le bouton n'existe que s'il peut changer quelque chose. */
  aUneAutre(topos) {
    return !!topos.affaire && this.possibles(topos).length > 1;
  },
  /** Une autre vérité : même lieu, même paie, mêmes adversaire et client, mêmes
      noms. Ne rend que ce qui change ; `null` s'il n'y a pas d'autre intrigue. */
  autre(topos, vues = []) {
    if (!this.aUneAutre(topos)) return null;
    const actuelle = topos.affaire.intrigue;
    // L'actuelle passe après toutes les autres.
    const champs = this.tirer(topos, { vues: [...vues, ...Array(vues.length + 1).fill(actuelle)], garde: topos.affaire.tirage });
    // Une fiche déjà créée reste la sienne.
    for (const g of champs.affaire.gens) {
      const avant = topos.affaire.gens.find((x) => x.role === g.role);
      if (avant && avant.pnjId) Object.assign(g, { pnjId: avant.pnjId, pose: avant.pose });
    }
    // Le titre suit la cible du contrat, sauf si le MJ l'a réécrit.
    const avant = INTRIGUES.find((I) => I.id === actuelle);
    const titre = avant && this.ecrire(avant, topos, topos.affaire.tirage).type;
    return { ...(topos.type === titre ? { type: champs.type } : {}), contrat: champs.contrat, affaire: champs.affaire };
  },

  /* ---- Poser ---- */
  /** Écrit l'affaire dans le plan de trame de `TrameGen` : chaque texte à son
      étape. Rend le plan, avec `gensParEtape` (index → rôles). */
  poser(spec, topos, ambiance = "") {
    const x = topos.affaire;
    const par = new Set(x.indices.map((q) => q.par).filter(Boolean));
    const textes = [
      topos.contrat,
      [topos.lieu, ambiance && maj(ambiance)].filter(Boolean).join(". ") + "." + (x.agenda ? `\n\nSes journées : ${x.agenda.join(". ")}.` : ""),
      `Peuvent parler : ${x.gens.filter((g) => par.has(g.role) && g.role !== "A").map((g) => g.nom).join(", ")}.`,
      "",
      x.motif,
      `Si l'équipe n'enquête pas : ${x.fonce.replace(/^L'équipe(?= )/, "elle").replace(/^(L|La|Le|Rien|Vingt|Jeudi|Samedi|Au)(?=[ '’,])/, (m) => m.toLowerCase())}`,
    ];
    // Chaque scène dit ce qui s'y passe.
    const nom = (role) => (x.gens.find((g) => g.role === role) || {}).nom || "";
    const parlent = x.gens.filter((g) => par.has(g.role) && !"CA".includes(g.role)).map((g) => g.nom.split(" ").at(-1));
    const titres = {
      0: nom("C") && `Rendez-vous avec ${nom("C")}`,
      1: "Repérage des lieux",
      2: parlent.length && `Parler à ${parlent.join(", à ").replace(/, (à [^,]*)$/, " et $1")}`,
      4: nom("A") && `Face à ${nom("A")}`,
    };
    spec.scenes.forEach((s, n) => {
      s.title = titres[n] || s.title;
      s.body = textes[n];
      s.bang = n === 3 ? x.question : "";
      s.cast = n === 4 ? "combat" : null;
    });
    spec.scenario.title = topos.type || spec.scenario.title;
    spec.fronts[0].danger.impulse = x.motif;
    spec.fronts[0].danger.impendingDoom = "";
    spec.infoNodes = [{ fact: x.vrai, dit: x.dit, role: "progression", when: null }];
    spec.clues = x.indices.map((q) => ({
      toInfo: 0, anchorScenes: [!q.par ? 1 : q.par === "A" ? 4 : 2], gated: false, par: q.par,
      description: q.par ? q.texte : `${q.ou} : ${q.texte}`,
    }));
    spec.gensParEtape = { 0: ["C"], 2: x.gens.map((g) => g.role).filter((g) => !"CA".includes(g) || (g === "C" && par.has("C"))), 4: ["A"] };
    return spec;
  },
};

// Pont couche 2 (voir PLANS/PLAN_MODULES_ES.md).
window.Affaire = Affaire;
