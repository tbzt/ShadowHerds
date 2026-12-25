"use strict";

/* ============================================================
   TOPOS CATALOG — données taggées + moteur d'assemblage cohérent
   d'amorces de run (topos). Couche 2/3 : données de jeu + fonction
   pure, aucun DOM, aucun `App`, aucune persistance (RunGen s'en
   charge). Consommé par le contrôleur `RunGen`.

   Principe (cf. REFERENCE/topos_coherence_seattle.md) : on n'assemble
   PAS 4 champs indépendants, on tire un CONFLIT. Le squelette
   (Objectif · Cible · Lieu · Factions · Difficulté) est celui du
   générateur officiel d'Anarchy 2 (p.130) ; il est édition-NEUTRE
   (Seattle est le décor commun aux 4 éditions), et sa saveur profite
   à toutes. La cohérence naît des corrélations :
     mandant → cible ∈ rivaux(mandant) → lieu où la cible opère
             → sécurité du site → objectif compatible → difficulté
   Les libellés plats de sortie (`type`/`client`/`lieu`/…) restent
   compatibles avec `RunRenderer`/`Play` ; les clés structurées
   (`objectif`/`opposition`/`securityProfile`/`planUtile`…) alimentent
   le casting (Lot 3b) et le plan de lieu (Lot 4).
   ============================================================ */
import { Utils } from "../core/utils.js";

export const ToposCatalog = {
  /* ---- OBJECTIFS (les 6 verbes d'Anarchy 2) : type de cible, sites
     compatibles, et fabrique de libellé à partir de l'opposition. ---- */
  objectifs: [
    {
      key: "extraction",
      cible: "personne",
      sites: ["residentiel", "corporatiste", "abandonne", "commercial"],
      phrase: (o) =>
        `Extraction — ${Utils.rand(["un cadre", "un chercheur", "un témoin", "un transfuge"])} lié ${ToposCatalog._aux(o.nom)}`,
    },
    {
      key: "vol_donnees",
      cible: "informations",
      sites: ["corporatiste", "industriel", "commercial", "abandonne"],
      phrase: (o) => `Vol de données chez ${o.nom}`,
    },
    {
      key: "sabotage",
      cible: "batiment",
      sites: ["industriel", "corporatiste", "abandonne"],
      phrase: (o) => `Sabotage d'une infrastructure ${ToposCatalog._de(o.nom)}`,
    },
    {
      key: "liquidation",
      cible: "personne",
      sites: ["residentiel", "commercial", "abandonne", "naturel", "corporatiste"],
      phrase: (o) => `Neutralisation d'une cible liée ${ToposCatalog._aux(o.nom)}`,
    },
    {
      key: "protection",
      cible: "personne",
      sites: ["commercial", "corporatiste", "residentiel", "naturel"],
      phrase: (o) =>
        `Protection ${Utils.rand(["d'un VIP", "d'une cargaison", "d'un témoin"])} face ${ToposCatalog._aux(o.nom)}`,
    },
    {
      key: "intimidation",
      cible: "personne",
      sites: ["commercial", "residentiel", "industriel", "naturel"],
      phrase: (o) => `Intimidation / persuasion face ${ToposCatalog._aux(o.nom)}`,
    },
    {
      key: "enquete",
      cible: "informations",
      sites: ["residentiel", "commercial", "abandonne", "corporatiste", "industriel", "naturel"],
      phrase: (o) => `Enquête — remonter une affaire trouble liée ${ToposCatalog._aux(o.nom)}`,
    },
    {
      key: "escorte",
      cible: "personne",
      sites: ["commercial", "naturel", "abandonne", "residentiel"],
      phrase: (o) => `Escorte / convoi — mener un bien à bon port face ${ToposCatalog._aux(o.nom)}`,
    },
    {
      key: "recuperation_objet",
      cible: "objet",
      sites: ["commercial", "abandonne", "residentiel", "corporatiste", "naturel"],
      phrase: (o) => `Récupération — reprendre un bien tombé entre les mains ${ToposCatalog._de(o.nom)}`,
    },
    {
      key: "filature",
      cible: "personne",
      sites: ["commercial", "residentiel", "corporatiste", "naturel", "industriel"],
      phrase: (o) => `Filature — pister une cible liée ${ToposCatalog._aux(o.nom)}`,
    },
    {
      key: "chasse_a_la_prime",
      cible: "personne",
      sites: ["abandonne", "naturel", "residentiel", "commercial"],
      phrase: (o) => `Chasse à la prime — traquer une cible cachée sur le territoire ${ToposCatalog._de(o.nom)}`,
    },
    {
      key: "arnaque",
      cible: "personne",
      sites: ["commercial", "corporatiste", "residentiel"],
      phrase: (o) => `Arnaque — plumer une cible sous la coupe ${ToposCatalog._de(o.nom)}`,
    },
  ],

  /* ---- FACTIONS (map par clé). `hire:false` = jamais mandant (loi,
     gangs, goules). Une faction n'est opposable que si elle a un
     `districts` non vide (ancrage à Seattle). `secu` pointe un
     `securityProfiles`. `rivaux` = clés d'autres factions. ---- */
  factions: {
    // Mégacorpos
    ares: { nom: "Ares Macrotechnology", secu: "knight_errant", districts: ["outremer", "downtown"], rivaux: ["aztech", "ucas", "seraphins"], johnson: "M. Johnson — Ares Macrotechnology" },
    aztech: { nom: "Aztechnology", secu: "blood_mages", districts: ["downtown"], rivaux: ["saederkrupp", "mct", "horizon"], johnson: "M. Johnson — Aztechnology" },
    horizon: { nom: "Horizon", secu: "horizon_soft", districts: ["downtown"], rivaux: ["aztech", "mct", "amazonie"], johnson: "M. Johnson — Horizon" },
    mct: { nom: "Mitsuhama (MCT)", secu: "zone_zero", districts: ["downtown", "tacoma"], rivaux: ["aztech", "horizon"], johnson: "M. Johnson — Mitsuhama" },
    evo: { nom: "Evo", secu: "bioaug", districts: ["outremer", "underground"], rivaux: ["erika", "celedyr"], johnson: "M. Johnson — Evo" },
    renraku: { nom: "Renraku", secu: "red_samurai", districts: ["bellevue", "underground"], rivaux: ["mct", "dragon_marin"], johnson: "M. Johnson — Renraku" },
    saederkrupp: { nom: "Saeder-Krupp", secu: "corpo_gen", districts: ["downtown"], rivaux: ["aztech"], johnson: "M. Johnson — Saeder-Krupp (Hans Brackhaus)" },
    fedboeing: { nom: "Federated-Boeing", secu: "corpo_gen", districts: ["auburn", "everett"], rivaux: ["saederkrupp"], johnson: "M. Johnson — Federated-Boeing" },
    wuxing: { nom: "Wuxing", secu: "corpo_gen", districts: ["downtown"], rivaux: ["saederkrupp"], johnson: "M. Johnson — Wuxing" },
    erika: { nom: "Erika (Eurocorp)", secu: "corpo_gen", districts: ["outremer"], rivaux: ["evo"], johnson: "M. Johnson — Erika" },
    celedyr: { nom: "Transys-Neuronet (Celedyr)", secu: "corpo_gen", districts: ["underground"], rivaux: ["evo"], johnson: "Émissaire de Celedyr" },
    // Externes / gouvernement / spéciaux (mandants sans ancrage-cible propre)
    amazonie: { nom: "Amazonie", secu: "corpo_gen", districts: [], rivaux: ["horizon", "aztech"], johnson: "Contact — Amazonie" },
    ucas: { nom: "le gouvernement UCAS", secu: "corpo_gen", districts: ["downtown"], rivaux: ["ares"], johnson: "Johnson gouvernemental (UCAS)" },
    seraphins: { nom: "les Séraphins (ex-Cross)", secu: "corpo_gen", districts: ["downtown"], rivaux: ["ares"], johnson: "Contact — les Séraphins" },
    particulier: { nom: "un commanditaire privé", secu: "corpo_gen", districts: [], rivaux: [], johnson: "Commanditaire privé (anonyme)" },
    // Pègre
    mafia: { nom: "la Mafia (Gianelli)", secu: "mafia", districts: ["puyallup", "renton", "tacoma"], rivaux: ["yakuza"], johnson: "Intermédiaire — la Mafia (Gianelli)" },
    yakuza: { nom: "la Yakuza", secu: "yakuza", districts: ["puyallup", "tacoma", "outremer"], rivaux: ["mafia", "komungo"], johnson: "Intermédiaire — la Yakuza" },
    vory: { nom: "le Vory (Ivan Ivanovich)", secu: "vory", districts: ["tacoma"], rivaux: ["yakuza"], johnson: "Intermédiaire — le Vory" },
    komungo: { nom: "le Komun'go", secu: "yakuza", districts: ["tacoma"], rivaux: ["yakuza"], hire: false },
    koshari: { nom: "les Koshari", secu: "koshari", districts: ["council_island"], rivaux: ["yakuza"], johnson: "Intermédiaire — les Koshari" },
    triades: { nom: "les Triades", secu: "gang", districts: ["fort_lewis"], rivaux: ["vory"], johnson: "Intermédiaire — les Triades" },
    tamanous: { nom: "Tamanous", secu: "goules", districts: ["redmond"], rivaux: [], hire: false },
    // Loi / militaire (opposition seule)
    ke_ls: { nom: "Knight Errant / Lone Star", secu: "lone_star", districts: ["downtown", "renton", "puyallup"], rivaux: [], hire: false },
    garde: { nom: "la Garde du métroplexe", secu: "militaire", districts: ["fort_lewis"], rivaux: [], hire: false },
    salish: { nom: "la frontière Salish-Shidhe", secu: "corpo_gen", districts: ["everett", "snohomish"], rivaux: [], hire: false },
    // Magie / anti-méta / dragons
    dragon_marin: { nom: "le Dragon marin", secu: "dragon_circle", districts: ["outremer", "underground"], rivaux: ["renraku"], johnson: "Émissaire du Dragon marin" },
    urubia: { nom: "Urubia (dragon)", secu: "dragon_circle", districts: ["redmond"], rivaux: [], johnson: "Émissaire d'Urubia" },
    humanis: { nom: "le Policlub Humanis", secu: "humanis", districts: ["auburn", "renton"], rivaux: [], johnson: "Contact — le Policlub Humanis" },
    toxiques: { nom: "les Toxiques de Green River", secu: "toxic_shamans", districts: ["auburn"], rivaux: [], hire: false },
    // Gangs (opposition, basse menace)
    bmb: { nom: "les Blood Mountain Boys", secu: "gang", districts: ["renton"], rivaux: ["crimson_crush"], hire: false },
    crimson_crush: { nom: "le Crimson Crush", secu: "gang", districts: ["renton", "redmond"], rivaux: ["bmb"], hire: false },
    night_hunters: { nom: "les Night Hunters", secu: "gang", districts: ["renton"], rivaux: [], hire: false },
    validus_magus: { nom: "Validus Magus", secu: "gang", districts: ["renton"], rivaux: [], hire: false },
    ancients: { nom: "les Ancients", secu: "gang", districts: ["puyallup", "auburn"], rivaux: [], hire: false },
    brain_eaters: { nom: "les Brain Eaters", secu: "gang", districts: ["redmond"], rivaux: [], hire: false },
    vigilants: { nom: "les Voisins Vigilants", secu: "vigilants", districts: ["renton"], rivaux: [], hire: false },
    // Entité numérique (opposition seule) : IA renégate maîtresse de ses systèmes.
    ia_renegat: { nom: "une IA renégate", secu: "ia_hostile", districts: ["downtown", "underground"], rivaux: [], hire: false },
    // Menaces surnaturelles (opposition seule).
    ruche_insecte: { nom: "une ruche d'esprits-insectes", secu: "chaman_insecte", districts: ["redmond"], rivaux: [], hire: false },
    culte_ombre: { nom: "un culte des ombres", secu: "esprit_gardien", districts: ["auburn", "council_island"], rivaux: [], hire: false },
    meute_infectee: { nom: "une meute d'Infectés", secu: "infectes", districts: ["redmond", "underground"], rivaux: [], hire: false },
  },

  /* ---- TYPE de faction (abstrait) : ce qu'elle VEUT au fond, lu par
     `TrameGen` pour typer l'impulsion/le titre de son front (une corpo ≠ la
     pègre ≠ un gang ≠ un dragon). Défaut "corpo" via `typeOf`. Édition-neutre. ---- */
  factionTypes: {
    ares: "corpo", aztech: "corpo", horizon: "corpo", mct: "corpo", evo: "corpo",
    renraku: "corpo", saederkrupp: "corpo", fedboeing: "corpo", wuxing: "corpo",
    erika: "corpo", celedyr: "corpo", seraphins: "corpo",
    amazonie: "gouv", ucas: "gouv", particulier: "particulier",
    mafia: "pègre", yakuza: "pègre", vory: "pègre", komungo: "pègre", koshari: "pègre", triades: "pègre",
    tamanous: "goules",
    ke_ls: "loi", garde: "loi", salish: "loi",
    dragon_marin: "dragon", urubia: "dragon",
    humanis: "policlub", toxiques: "magie",
    bmb: "gang", crimson_crush: "gang", night_hunters: "gang", validus_magus: "gang",
    ancients: "gang", brain_eaters: "gang", vigilants: "gang",
    ia_renegat: "ia",
    ruche_insecte: "magie", culte_ombre: "culte", meute_infectee: "goules",
  },
  typeOf(key) {
    return this.factionTypes[key] || "corpo";
  },

  /* ---- AMBIANCE par district (le sens du lieu de Seattle), lue par `TrameGen`
     pour habiller le repérage. Setting-facts des 13 quartiers (registre, factions
     dominantes, menace). Édition-neutre. ---- */
  districtAmbiances: {
    downtown: ["néons corpo, caméras et paparazzi à chaque carrefour", "la pyramide Aztech domine, la sousveillance est totale"],
    bellevue: ["opulence feutrée, sécurité privée qui veille sans un bruit", "pelouses parfaites et regards méfiants derrière les haies"],
    auburn: ["friches industrielles et tensions anti-métas à fleur de peau", "l'ombre de Humanis plane sur des rues ouvrières"],
    council_island: ["diplomatie, magie et nature sauvage sous l'œil des rangers salish", "l'astral y est dense, la police à mana ne pardonne pas"],
    everett: ["docks, grues et embourgeoisement qui grince", "l'air salin, les syndicats, et Lone Star qui revient"],
    fort_lewis: ["béton militaire, tolérance zéro, para-créatures en patrouille", "checkpoints et miradors : ici l'armée règne"],
    outremer: ["îles de luxe et de secrets, entre corpos et le Dragon marin", "manoirs sur l'eau, brume et gardes changelings"],
    puyallup: ["barrens de cendres, guerre Mafia-Yakuza, terrain toxique", "smog perpétuel, gangs par zone, loi improvisée"],
    redmond: ["no man's land sans loi, gangs et goules dans les ruines", "néons crevés, Glow City au loin, chacun pour soi"],
    renton: ["quartiers mixtes, gangs denses et patrouilles citoyennes", "l'éveil magique monte, les Vigilants surveillent"],
    snohomish: ["campagne agricole au terroir magique, sécurité locale loyale", "fermes NatVat et para-créatures de Blackstone au loin"],
    tacoma: ["port de contrebande, la Yakuza tient l'ordre à sa façon", "conteneurs à perte de vue, docks qui grouillent la nuit"],
    underground: ["labyrinthe souterrain, deux mégas en guerre froide", "tunnels moites, marchés noirs et politiciens nains"],
  },

  /* ---- DISTRICTS : menace (1-5, alimente la paie et le casting) et
     sites {type, nom, planUtile, a?}. `a` = la faction chez qui l'on est :
     personne d'autre n'y tient le terrain. `planUtile` pilote le bouton « Plan
     du lieu » (Lot 4). ---- */
  districts: [
    { key: "downtown", nom: "Downtown", menace: 5, sites: [
      { type: "corporatiste", nom: "un étage de bureau corpo", planUtile: true },
      { type: "corporatiste", nom: "un laboratoire de R&D", planUtile: true },
      { type: "commercial", nom: "l'arrière-salle du Penumbra", planUtile: true },
      { type: "residentiel", nom: "un penthouse de la pyramide", planUtile: true },
      { type: "abandonne", nom: "le pénitencier Wynaco", planUtile: true },
    ] },
    { key: "bellevue", nom: "Bellevue", menace: 4, sites: [
      { type: "residentiel", nom: "une résidence sécurisée", planUtile: true },
      { type: "corporatiste", nom: "un siège corpo feutré", planUtile: true },
      { type: "commercial", nom: "le restaurant étoilé Ivory Anchor", planUtile: true },
    ] },
    { key: "auburn", nom: "Auburn", menace: 3, sites: [
      { type: "industriel", nom: "l'usine Federated-Boeing", a: "fedboeing", planUtile: true },
      { type: "corporatiste", nom: "l'arcologie Green River", planUtile: true },
      { type: "residentiel", nom: "la clinique de la seconde chance", planUtile: true },
    ] },
    { key: "council_island", nom: "Council Island", menace: 4, sites: [
      { type: "corporatiste", nom: "une ambassade", planUtile: true },
      { type: "commercial", nom: "une loge hermétique", planUtile: true },
      { type: "naturel", nom: "un site astral de l'île", planUtile: false },
    ] },
    { key: "everett", nom: "Everett", menace: 3, sites: [
      { type: "industriel", nom: "les docks d'Everett", planUtile: true },
      { type: "industriel", nom: "un entrepôt portuaire", planUtile: true },
      { type: "corporatiste", nom: "un bureau de syndicat", planUtile: true },
    ] },
    { key: "fort_lewis", nom: "Fort Lewis", menace: 5, sites: [
      { type: "industriel", nom: "un dépôt milspec", planUtile: true },
      { type: "corporatiste", nom: "une base des forces armées", planUtile: true },
      { type: "commercial", nom: "la station AWOL", planUtile: true },
    ] },
    { key: "outremer", nom: "Outremer", menace: 4, sites: [
      { type: "residentiel", nom: "un manoir insulaire (Blake)", planUtile: true },
      { type: "corporatiste", nom: "l'île-laboratoire Thesis (Ares)", a: "ares", planUtile: true },
      { type: "naturel", nom: "une crique des îles du Sound", planUtile: false },
    ] },
    { key: "puyallup", nom: "Puyallup", menace: 2, sites: [
      { type: "abandonne", nom: "une planque des cendres", planUtile: true },
      { type: "residentiel", nom: "une clinique clandestine", planUtile: true },
      { type: "industriel", nom: "les tunnels de Carbonado", planUtile: true },
      { type: "naturel", nom: "un no man's land toxique", planUtile: false },
    ] },
    { key: "redmond", nom: "Redmond", menace: 2, sites: [
      { type: "commercial", nom: "le Funhouse d'Urubia", a: "urubia", planUtile: true },
      { type: "residentiel", nom: "le Body Mall (hôpital-squat)", planUtile: true },
      { type: "abandonne", nom: "une ruine de Redmond", planUtile: false },
      { type: "naturel", nom: "Glow City (zone irradiée)", planUtile: false },
    ] },
    { key: "renton", nom: "Renton", menace: 3, sites: [
      { type: "residentiel", nom: "un quartier de Renton-est", planUtile: true },
      { type: "commercial", nom: "un commerce sous protection", planUtile: true },
      { type: "abandonne", nom: "une planque de gang", planUtile: true },
    ] },
    { key: "snohomish", nom: "Snohomish", menace: 2, sites: [
      { type: "industriel", nom: "une ferme NatVat", planUtile: true },
      { type: "corporatiste", nom: "le labo Aqua Arcana", planUtile: true },
      { type: "naturel", nom: "un pâturage de la frontière", planUtile: false },
    ] },
    { key: "tacoma", nom: "Tacoma", menace: 3, sites: [
      { type: "industriel", nom: "un entrepôt du Dock 44", planUtile: true },
      { type: "industriel", nom: "un cargo en cale", planUtile: true },
      { type: "commercial", nom: "la « Prison dorée »", planUtile: true },
    ] },
    { key: "underground", nom: "l'Underground", menace: 3, sites: [
      { type: "abandonne", nom: "les tunnels des Profondeurs", planUtile: true },
      { type: "commercial", nom: "un marché noir souterrain", planUtile: true },
      { type: "industriel", nom: "un serveur enfoui", planUtile: true },
    ] },
  ],

  /* ---- DIFFICULTÉS (Anarchy 2 + Vise Juste). `role` = rôle de PNJ
     injecté au casting (Lot 3b), sinon `null`. `kind` = famille de
     complication (Vise Juste §6), lue par `TrameGen` pour greffer le bon
     front / fait caché / horloge — édition-neutre, additif. ---- */
  difficultes: [
    { label: "Double trahison du Johnson", role: null, kind: "trahison" },
    { label: "Un second Johnson concurrent sur la même cible", role: null, kind: "trahison" },
    { label: "Sécurité renforcée : mages + watchers astraux", role: "mage", kind: "securite" },
    { label: "Renfort de sécurité à mi-run (quelqu'un a vendu la mise)", role: null, kind: "securite" },
    { label: "Drones de couverture non répertoriés", role: "rigger", kind: "securite" },
    { label: "CI défensive non répertoriée", role: "decker", kind: "securite" },
    { label: "Une équipe de runners rivale sur le même contrat", role: "runner_rival", kind: "rival" },
    { label: "Plans du lieu périmés (mauvaise information)", role: null, kind: "mauvaise_info" },
    { label: "La cible n'est pas celle annoncée (un double)", role: null, kind: "mauvaise_info" },
    { label: "Il faut un contact précis pour entrer", role: null, kind: "prerequis" },
    { label: "Équipement rare requis pour réussir", role: null, kind: "prerequis" },
    { label: "Terrain hostile : zone toxique / brouillage matriciel", role: null, kind: "environnement" },
    { label: "Un civil innocent pris dans la zone d'opération", role: null, kind: "ethique" },
    { label: "Un journaliste avec drone documente tout en direct", role: null, kind: "ethique" },
    { label: "Le Johnson n'est pas ce qu'il prétend (IA, esprit, imposteur)", role: null, kind: "mandant_cache" },
    { label: "Le brief ment sur la vraie nature du job", role: null, kind: "mandant_cache" },
    { label: "L'employeur prévoit d'effacer l'équipe une fois le job fait", role: null, kind: "runners_jetables" },
    { label: "La cible est une victime, pas une coupable", role: null, kind: "cible_innocente" },
    { label: "La personne à livrer est manipulée / sous emprise", role: null, kind: "cible_innocente" },
  ],

  /* ---- PROFILS DE SÉCURITÉ → casting (Lot 3b). Chaque rôle porte une
     CATÉGORIE coarse (`cat`) que RunGen traduit vers la taxonomie Coherence
     (grunt→combattant, mage, decker, rigger, leader→social) ; `spirit` n'est
     pas un PNJ (chemin d'invocation séparé) et est ignoré au casting. ---- */
  securityProfiles: {
    knight_errant: { label: "Knight Errant", roles: [{ cat: "grunt", label: "Garde Knight Errant" }, { cat: "rigger", label: "Drone de combat" }, { cat: "leader", label: "Chef de la sécurité" }] },
    lone_star: { label: "Lone Star", roles: [{ cat: "grunt", label: "Patrouilleur Lone Star" }, { cat: "grunt", label: "Agent corruptible" }, { cat: "rigger", label: "Drone de surveillance" }] },
    blood_mages: { label: "Sécurité aztèque + mages de sang", roles: [{ cat: "grunt", label: "Garde corpo" }, { cat: "mage", label: "Mage de sang" }, { cat: "grunt", label: "Adepte de sécurité" }] },
    zone_zero: { label: "MCT « zone-zéro »", roles: [{ cat: "rigger", label: "Drone tueur" }, { cat: "mage", label: "Mage corpo" }, { cat: "decker", label: "CI mortelle" }] },
    horizon_soft: { label: "Sécurité douce Horizon", roles: [{ cat: "grunt", label: "Agent en civil" }, { cat: "leader", label: "Spin doctor" }, { cat: "rigger", label: "Rigger de drones-caméras" }] },
    red_samurai: { label: "Samouraïs rouges Renraku", roles: [{ cat: "grunt", label: "Samouraï rouge" }, { cat: "decker", label: "Decker de sécurité" }, { cat: "decker", label: "CI" }] },
    corpo_gen: { label: "Sécurité corpo sous contrat", roles: [{ cat: "grunt", label: "Garde sous contrat" }, { cat: "mage", label: "Mage de sécurité" }, { cat: "decker", label: "Decker" }] },
    militaire: { label: "Forces armées / Garde du métroplexe", roles: [{ cat: "grunt", label: "Soldat" }, { cat: "grunt", label: "Fantassin lourd" }, { cat: "leader", label: "Officier" }] },
    mafia: { label: "Soldats de la Mafia", roles: [{ cat: "grunt", label: "Soldat mafieux" }, { cat: "leader", label: "Capo" }, { cat: "grunt", label: "Go-ganger affilié" }] },
    yakuza: { label: "Yakuza", roles: [{ cat: "grunt", label: "Yakuza" }, { cat: "mage", label: "Mage de combat (wuxing)" }, { cat: "decker", label: "Decker" }] },
    vory: { label: "Vory", roles: [{ cat: "grunt", label: "Homme de main du Vory" }, { cat: "grunt", label: "Tireur aux armes lourdes" }] },
    gang: { label: "Gang de rue", roles: [{ cat: "grunt", label: "Ganger" }, { cat: "leader", label: "Chef de gang" }, { cat: "mage", label: "Shaman de rue" }] },
    goules: { label: "Goules (Tamanous)", roles: [{ cat: "grunt", label: "Goule" }, { cat: "grunt", label: "Voleur de corps" }] },
    koshari: { label: "Koshari", roles: [{ cat: "grunt", label: "Homme de main koshari" }, { cat: "leader", label: "Maître-chanteur" }] },
    dragon_circle: { label: "Cercle d'un dragon", roles: [{ cat: "grunt", label: "Garde changeling" }, { cat: "spirit", label: "Esprit lié" }, { cat: "grunt", label: "Sbire dévoué" }] },
    humanis: { label: "Milice Humanis", roles: [{ cat: "grunt", label: "Milicien Humanis" }, { cat: "grunt", label: "Sympathisant armé" }] },
    toxic_shamans: { label: "Chamans toxiques", roles: [{ cat: "mage", label: "Chaman toxique" }, { cat: "spirit", label: "Esprit toxique" }] },
    bioaug: { label: "Sécurité Evo (bio-augmentés)", roles: [{ cat: "grunt", label: "Garde bio-augmenté" }, { cat: "mage", label: "Mage corpo" }] },
    vigilants: { label: "Voisins Vigilants", roles: [{ cat: "grunt", label: "Vigilant à pied" }, { cat: "grunt", label: "Patrouilleur motorisé" }] },
    ia_hostile: { label: "IA hostile (contrôle des systèmes)", roles: [{ cat: "decker", label: "CI de patrouille" }, { cat: "rigger", label: "Drone asservi" }, { cat: "decker", label: "CI noire" }] },
    chaman_insecte: { label: "Ruche d'esprits-insectes", roles: [{ cat: "mage", label: "Chaman insecte" }, { cat: "spirit", label: "Esprit-soldat" }, { cat: "grunt", label: "Hôte possédé" }] },
    esprit_gardien: { label: "Esprit gardien lié", roles: [{ cat: "spirit", label: "Esprit gardien" }, { cat: "mage", label: "Invocateur" }] },
    infectes: { label: "Meute d'Infectés (HMHVV)", roles: [{ cat: "grunt", label: "Goule affamée" }, { cat: "grunt", label: "Infecté enragé" }, { cat: "leader", label: "Maître de meute" }] },
  },

  /* ---- OBJECTIF SECONDAIRE (bonus optionnel ; ~1/5 nul). ---- */
  bonus: [
    null, null, null,
    "Bonus : aucun mort parmi la sécurité ordinaire",
    "Bonus : récupérer un second fichier non mentionné au brief",
    "Bonus : faire croire à un accident — aucune trace de la run",
    "Bonus : ne déclencher aucune alarme",
    "Bonus : exfiltrer un informateur présent sur place",
    "Bonus : photos compromettantes d'un dirigeant (chantage futur)",
    "Bonus : laisser une fausse piste pointant vers un rival corpo",
    "Bonus : effacer toutes les traces dans les logs",
  ],

  /* Verbe court d'un objectif SECONDAIRE (run à double objectif, façon Colloton) :
     libellé affiché quand un run porte une seconde famille d'objectif. */
  _objVerbs: {
    extraction: "faire sortir une seconde cible",
    vol_donnees: "rafler un second lot de données",
    sabotage: "saboter une installation annexe",
    liquidation: "neutraliser une cible secondaire",
    protection: "protéger un second actif",
    intimidation: "faire passer un second message",
    enquete: "élucider une question annexe",
    escorte: "convoyer une seconde charge",
    recuperation_objet: "récupérer un second objet",
    filature: "filer une seconde cible",
    chasse_a_la_prime: "toucher une seconde prime",
    arnaque: "monter une arnaque en marge",
  },
  /** ~40 % : un vrai second objectif d'une AUTRE famille (« run à double objectif »). */
  _secondaryObjective(primaryKey) {
    if (Math.random() > 0.4) return null;
    const others = this.objectifs.filter((o) => o.key !== primaryKey);
    if (!others.length) return null;
    const o = Utils.rand(others);
    return { key: o.key, label: `Objectif secondaire : ${this._objVerbs[o.key] || "boucler un but annexe"}` };
  },

  /* ---- PALIERS de difficulté/paie. Le palier est tiré autour de la
     menace du district (± 1) : un lieu très surveillé paie mieux. ---- */
  tiers: [
    { label: "Facile", mult: 0.4 },
    { label: "Standard", mult: 1 },
    { label: "Difficile", mult: 1.8 },
    { label: "Très difficile", mult: 3 },
    { label: "Cauchemar", mult: 5 },
  ],

  /* ======================= MOTEUR ======================= */

  /** Assemble un topos cohérent. Retourne les libellés plats (compatibles
      `RunRenderer`/`Play`) + les clés structurées (Lot 3b/4).
      `voulu` = `{ cle, nom, objectif }` : le MJ a choisi la faction en face (hors
      catalogue si `cle` y est inconnue) et, au mieux, l'objectif. */
  assemble(facts = null, voulu = null) {
    const choisie = voulu && (this.factions[voulu.cle] || { key: null, nom: voulu.nom, secu: "gang", districts: [], rivaux: [] });
    const mandant = Utils.rand(choisie ? this._mandantsContre(choisie) : this._mandants());
    const opp = choisie || this._pickOpposition(mandant, facts);
    const lieu = voulu && this._lieuPour(opp, voulu.objectif);
    const district = lieu ? lieu.district : this._pickDistrict(opp);
    const site = lieu ? lieu.site : Utils.rand(this._sitesDe(district, opp));
    const objectif = lieu ? lieu.objectif : this._pickObjectif(site.type);
    const diff = Utils.rand(this.difficultes);
    // VIS-12 (P4) : une équipe très connue (réputation notable) tire des jobs un
    // cran plus gros — nudge DOUX du palier (danger+paie), jamais garanti.
    const tier = this._tier(district.menace, this._repBonus(facts));
    const pay = this._pay(tier);
    const secondary = this._secondaryObjective(objectif.key);

    return {
      // Clés structurées (cohérence, casting, plan de lieu)
      objectif: objectif.key,
      cible: objectif.cible,
      mandant: mandant.key,
      opposition: opp.key,
      district: district.key,
      siteType: site.type,
      planUtile: !!site.planUtile,
      securityProfile: opp.secu,
      injectedRole: diff.role || null,
      complicationKind: diff.kind || null,
      // Libellés plats (rétro-compatibles)
      type: objectif.phrase(opp),
      client: mandant.johnson,
      lieu: `${district.nom} — ${site.nom}`,
      complication: diff.label,
      objectif2: secondary ? secondary.label : Utils.rand(this.bonus),
      objectif2Key: secondary ? secondary.key : null,
      difficulte: tier.label,
      payment: `${pay.toLocaleString("fr-FR")}¥ par runner`,
      // VIS-12 (mémoire du monde) : si l'opposition (ou le mandant) tirée revient
      // d'un run passé de la campagne, une ANNOTATION — les picks ci-dessus sont
      // INCHANGÉS (informer, jamais décider). `facts` injecté par RunGen.
      ...this._memory(facts, opp.key, mandant.key),
      ...this._contactInject(facts),
      ...this._reputationNote(facts),
      ...this._beatsEcho(facts),
    };
  },

  /** Bonus de palier lié à la réputation (P4) : +1 si l'équipe est très connue
      (notable ≥ 20), 0 sinon. Doux, plafonné par le clamp de `_tier`. */
  _repBonus(facts) {
    const r = facts && facts.reputation;
    return r && r.notable >= 20 ? 1 : 0;
  },

  /** Annotation « votre réputation vous précède » (P4) : la piste la plus
      marquante de l'équipe, dès qu'elle pèse (notable ≥ 5). { reputationNote } ou {}. */
  _reputationNote(facts) {
    const r = facts && facts.reputation;
    if (!r || r.notable < 5) return {};
    return { reputationNote: `Votre réputation vous précède — ${r.top.label} ${r.top.value}.` };
  },

  /** Écho dramatique (S6 / VIS-12 P6) : si des beats (bangs joués sur des scènes
      VISITÉES) traînent dans la mémoire de campagne, une ANNOTATION — le monde se
      souvient d'un moment fort. Picks du run INCHANGÉS (informer, jamais décider).
      Préfère un beat de PEUR (menace restée ouverte), sinon le dernier connu.
      { beatsEcho } ou {}. */
  _beatsEcho(facts) {
    const beats = facts && Array.isArray(facts.beats) ? facts.beats : [];
    if (!beats.length) return {};
    const pick = beats.find((b) => b.arrow === "fear") || beats[beats.length - 1];
    const what = String(pick.bang || pick.title || "un moment resté en suspens").trim();
    const where = pick.runName ? ` (${pick.runName})` : "";
    return { beatsEcho: `Le monde se souvient — ${what}${where}.` };
  },

  /** « Contacts connus » (VIS-12, P3) : { contactHook } ou {}.
      - **grillé** (stance burned) : exclu de tout — « ne rappelle plus ».
      - **redevable** (favor) ou **fixer** : ~40 % du temps, il APPORTE l'affaire.
        Il n'en est jamais le client : un client peut mentir, et le hasard ne
        fait pas d'un contact un menteur.
      - sinon, une accroche « pourrait être impliqué ». Aucun tirage ne change. */
  _contactInject(facts) {
    if (!facts || !Array.isArray(facts.contacts)) return {};
    const usable = facts.contacts.filter((c) => c.stance !== "burned");
    if (!usable.length) return {};
    const role = (c) => (c.relation ? ` (votre ${c.relation})` : "");
    const isFixer = (c) => /fixer|johnson|interm|broker|employeur|passeur/i.test(c.relation || "");
    const apporteurs = usable.filter((c) => c.stance === "favor" || isFixer(c));
    if (apporteurs.length && Math.random() < 0.4) {
      const c = Utils.rand(apporteurs);
      return { contactHook: `${c.name}${role(c)} vous apporte l'affaire.` };
    }
    const c = Utils.rand(usable);
    return { contactHook: `Contact connu : ${c.name}${role(c)} pourrait être impliqué.` };
  },

  /** Annotation « mémoire du monde » : { memory } si la faction tirée est
      heatée dans `facts` (VIS-12), {} sinon. Ne modifie aucun pick. */
  _memory(facts, oppKey, mandantKey) {
    if (!facts || !Array.isArray(facts.factions)) return {};
    const find = (k) => facts.factions.find((f) => f.key === k);
    const opp = find(oppKey);
    if (opp) return { memory: `${opp.name} — ${opp.count + 1}ᵉ run contre eux, ils vous connaissent.` };
    const man = find(mandantKey);
    if (man) return { memory: `${man.name} — ${man.count + 1}ᵉ fois qu'ils vous emploient.` };
    return {};
  },

  /** Factions qui peuvent commanditer (tout sauf `hire:false`). */
  _mandants() {
    return (this._mandantPool ||= Object.values(this.factions).filter((f) => f.hire !== false));
  },
  /** Qui paierait contre `opp` : ses rivaux, à défaut n'importe qui d'autre. */
  _mandantsContre(opp) {
    const autres = this._mandants().filter((f) => f !== opp);
    const rivaux = autres.filter((f) => opp.key && (f.rivaux || []).includes(opp.key));
    return rivaux.length ? rivaux : autres;
  },
  /** Un site de la faction où cet objectif se joue, ou null. */
  _lieuPour(opp, cle) {
    const objectif = this.objectifs.find((o) => o.key === cle);
    if (!objectif) return null;
    const siens = this.districts.filter((d) => !opp.districts.length || opp.districts.includes(d.key));
    const l = siens.flatMap((district) =>
      this._sitesDe(district, opp).filter((s) => objectif.sites.includes(s.type)).map((site) => ({ district, site, objectif })),
    );
    return l.length ? Utils.rand(l) : null;
  },
  /** Une faction est opposable si elle a un ancrage à Seattle. */
  _hasDistrict(f) {
    return Array.isArray(f.districts) && f.districts.length > 0;
  },
  /** L'opposition = un rival du mandant ayant un ancrage ; à défaut,
      n'importe quelle faction ancrée (cas du commanditaire privé). */
  _pickOpposition(mandant, facts = null) {
    let cands = (mandant.rivaux || [])
      .map((k) => this.factions[k])
      .filter((f) => f && this._hasDistrict(f));
    if (!cands.length)
      cands = Object.values(this.factions).filter(
        (f) => f !== mandant && this._hasDistrict(f),
      );
    // VIS-12 (Phase 2) : biais DOUX vers une faction déjà affrontée (némésis
    // récurrente). Poids = 1 + min(count, 3) × 0.5 (Ares vu 2× → poids 2.0,
    // ~2× plus probable, jamais garanti). Sans heat, tous les poids valent 1
    // ⇒ tirage uniforme identique (non-régression : `assemble()` sans facts
    // inchangé). Propose, jamais décide — le MJ régénère à volonté.
    const heat = new Map();
    if (facts && Array.isArray(facts.factions))
      for (const f of facts.factions) heat.set(f.key, f.count);
    return this._weightedPick(cands, (f) => 1 + Math.min(heat.get(f.key) || 0, 3) * 0.5);
  },

  /** Tirage pondéré : `weightOf(item)` > 0. Poids tous égaux ⇒ uniforme. */
  _weightedPick(items, weightOf) {
    if (!items.length) return undefined;
    const weights = items.map(weightOf);
    const total = weights.reduce((a, b) => a + b, 0);
    if (!(total > 0)) return Utils.rand(items);
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r < 0) return items[i];
    }
    return items[items.length - 1];
  },
  /** Les sites d'un district où `opp` peut tenir le terrain. */
  _sitesDe(district, opp) {
    return district.sites.filter((s) => !s.a || s.a === opp.key);
  },
  /** Un district où l'opposition opère. */
  _pickDistrict(opp) {
    const idx = (this._dIndex ||= Object.fromEntries(this.districts.map((d) => [d.key, d])));
    const ds = opp.districts.map((k) => idx[k]).filter(Boolean);
    return Utils.rand(ds.length ? ds : this.districts);
  },
  /** Un objectif jouable sur ce type de site. */
  _pickObjectif(siteType) {
    const os = this.objectifs.filter((o) => o.sites.includes(siteType));
    return Utils.rand(os.length ? os : this.objectifs);
  },
  /** Palier tiré autour de la menace (± 1), borné aux 5 paliers. */
  _tier(menace, repBonus = 0) {
    let i = menace - 1 + Utils.randInt(-1, 1) + repBonus;
    i = Math.max(0, Math.min(this.tiers.length - 1, i));
    return this.tiers[i];
  },
  _pay(tier) {
    const baseK = Utils.randInt(5, 40) * 1000;
    return Math.round((baseK * tier.mult) / 500) * 500;
  },
  /** Contraction « à + article » → à / au / aux / à la / à l'. */
  _aux(nom) {
    if (nom.startsWith("les ")) return "aux " + nom.slice(4);
    if (nom.startsWith("le ")) return "au " + nom.slice(3);
    if (nom.startsWith("la ")) return "à la " + nom.slice(3);
    if (nom.startsWith("l'")) return "à l'" + nom.slice(2);
    return "à " + nom;
  },
  /** Contraction « de + article » → de / du / des / de la / de l' / d'. */
  _de(nom) {
    if (nom.startsWith("les ")) return "des " + nom.slice(4);
    if (nom.startsWith("le ")) return "du " + nom.slice(3);
    if (nom.startsWith("la ")) return "de la " + nom.slice(3);
    if (nom.startsWith("l'")) return "de l'" + nom.slice(2);
    return (/^[AEIOUYHÉÈaeiouyhéè]/.test(nom) ? "d'" : "de ") + nom;
  },
};

// Renseigne la clé de chaque faction (évite de la dupliquer dans chaque littéral).
for (const [k, f] of Object.entries(ToposCatalog.factions)) f.key = k;
