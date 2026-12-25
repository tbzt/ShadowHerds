"use strict";

/* ============================================================
   TRAME GEN — bâtisseur PUR d'une trame jouable à partir d'un topos.
   ------------------------------------------------------------
   Couche 2 (rules), FEUILLE : ne dépend que d'`Utils`. Ne connaît ni
   `ToposCatalog`, ni les stores, ni le DOM — le contrôleur (`RunGen`)
   lui RÉSOUT le contexte (opposition, mandant, sécurité, menace, modèle
   de scènes tiré au sort) et POSE le spec renvoyé dans les stores.

   Principe (cf. REFERENCE/TRAME_MCCARTHY_MODELE.md + topos_coherence_seattle.md,
   motifs relevés dans les scénarios SR6/Anarchy — anatomie de scène : Situation
   → Adversaires → « Et si… » → « Poussez plus loin » → Débriefing) : un topos
   porte déjà tout le conflit ; on le PLIE sur un squelette narratif et on greffe
   TOUTES les couches d'une trame, corrélées entre elles.

   Les textes disent ce qui se passe, en une phrase, sans image : le MJ peut les
   lire à voix haute. Édition-NEUTRE : `system` = donnée d'habillage.
   Cibles (effet d'horloge, ancre d'indice, faction de front) exprimées par
   INDEX/RÔLE, résolues en ids par `RunGen`.
   ============================================================ */
import { Utils } from "../core/utils.js";

/* Casse initiale — fonctions LIBRES de module : les pools de phrases sont des
   fonctions fléchées dans un littéral d'objet, où `this` ne pointe PAS l'objet.
   On les appelle donc sans `this`. */
const cap = (s) => { s = String(s || ""); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };
/* Contraction « de + article » collée à un nom de faction interpolé : « de les
   Triades » → « des Triades », « de le Vory » → « du Vory » (« de la »/« de l' »
   sont déjà corrects). Sûr : aucun autre « de les/le » dans les gabarits. */
const contractDe = (s) =>
  !s ? s : s
    .replace(/\bde les\b/g, "des")
    .replace(/\bde le\b/g, "du")
    // Élision « de + voyelle / h muet » → « d' » : « de une ruche » → « d'une ruche »,
    // « de Ares » → « d'Ares ». « de la/le/l' » (consonne l) épargnés. Y exclu (« de Yakuza »).
    .replace(/\bde ([aeiouàâäéèêëîïôöûùAEIOUÀÂÄÉÈÊËÎÏÔÖÛÙHh])/g, "d'$1");

export const TrameGen = {
  /* ================= TEXTES =================
     Un run neuf a une intrigue (`Affaire`) : elle écrit les scènes, les indices
     et le but de l'adversaire. Il ne garde d'ici que les compteurs, le titre et
     les présages de l'opposition. Le reste sert aux runs d'avant, sans intrigue :
     une phrase simple par cas suffit. */

  /* Par objectif : ce qu'il faut réussir, le repérage, la difficulté en cours de
     route, le compteur, la décision, les suites. */
  _OBJECTIVES: {
    extraction: {
      stake: "faire sortir la cible vivante",
      recons: ["Relever les habitudes de la cible et de ses gardes", "Trouver un véhicule et un itinéraire de fuite", "Savoir si la cible est d'accord pour partir"],
      actions: ["Un garde reconnaît la cible et donne l'alerte.", "La cible refuse de partir sans récupérer un objet."],
      clocks: [{ type: "objectif", title: "Départ de la cible" }, { type: "alerte", title: "Fermeture des accès" }],
      bangs: ["La cible refuse de suivre l'équipe. Faut-il la convaincre, l'assommer ou la laisser ?", "Un témoin a tout vu. Faut-il l'emmener ou le laisser ?"],
      ending: "La cible est livrée, blessée ou perdue.",
    },
    vol_donnees: {
      stake: "copier les données sans se faire repérer",
      recons: ["Repérer le serveur et ses CI", "Trouver un terminal relié au serveur", "Connaître les horaires du decker de garde"],
      actions: ["Une CI repère le decker.", "Un technicien entre dans la salle des serveurs."],
      clocks: [{ type: "alerte", title: "Localisation du decker" }, { type: "objectif", title: "Copie des données" }],
      bangs: ["Un second dossier compromet le client. Faut-il le copier ?", "La copie est trop lente. Faut-il attendre ou partir avec une partie des données ?"],
      ending: "Les données sont complètes, incomplètes, ou un rival les a déjà.",
    },
    sabotage: {
      stake: "mettre l'installation hors service",
      recons: ["Trouver où poser les charges", "Relever les horaires de l'équipe de maintenance", "Vérifier s'il y a des civils sur place"],
      actions: ["Une équipe de maintenance arrive plus tôt que prévu.", "Des civils se trouvent près des charges."],
      clocks: [{ type: "objectif", title: "Pose des charges" }, { type: "alerte", title: "Ronde de maintenance" }],
      bangs: ["Des civils sont encore à l'intérieur. Faut-il attendre ou déclencher ?", "Une panne prend plus de temps, une explosion fait plus de bruit. Que choisit l'équipe ?"],
      ending: "L'installation est détruite, en panne, ou l'attentat est déjoué.",
    },
    liquidation: {
      stake: "atteindre la cible et repartir",
      recons: ["Relever les habitudes de la cible et de ses gardes", "Trouver un moment où la cible est seule", "Choisir un poste de tir et un itinéraire de repli"],
      actions: ["La cible change de programme à la dernière minute.", "La cible n'est pas seule."],
      clocks: [{ type: "menace", title: "La cible se méfie" }, { type: "alerte", title: "Renfort de la garde rapprochée" }],
      bangs: ["La cible propose plus que le client. Faut-il l'écouter ?", "Un innocent se trouve dans la pièce. Faut-il tirer ou renoncer ?"],
      ending: "La cible est morte, blessée ou en fuite.",
    },
    protection: {
      stake: "garder la personne protégée en vie",
      recons: ["Vérifier l'itinéraire et les endroits propices à une embuscade", "Connaître les habitudes de la personne protégée", "Trouver une planque"],
      actions: ["Une première attaque vise la personne protégée.", "La personne protégée s'éloigne de l'équipe."],
      clocks: [{ type: "menace", title: "Arrivée des assaillants" }, { type: "objectif", title: "Mise à l'abri" }],
      bangs: ["La personne protégée veut partir seule. Faut-il la retenir ou la suivre ?", "Un des assaillants est un ancien contact. Faut-il négocier ?"],
      ending: "La personne protégée est indemne, blessée ou morte.",
    },
    intimidation: {
      stake: "faire céder la cible",
      recons: ["Apprendre ce que craint la cible", "Trouver où et quand la cible est seule", "Savoir qui la protège"],
      actions: ["La cible fait semblant de céder, puis appelle des renforts.", "Un proche de la cible assiste à la scène."],
      clocks: [{ type: "objectif", title: "Résistance de la cible" }, { type: "menace", title: "Arrivée des renforts" }],
      bangs: ["La cible ne cède pas. Faut-il aller plus loin ?", "Un proche de la cible s'interpose. Que fait l'équipe ?"],
      ending: "La cible cède, prévient la police ou prépare sa vengeance.",
    },
    enquete: {
      stake: "découvrir la vérité avant que les preuves disparaissent",
      recons: ["Interroger les témoins", "Fouiller les lieux et consulter les journaux du serveur", "Retrouver l'intermédiaire"],
      actions: ["Un témoin important disparaît.", "Quelqu'un détruit les preuves avant l'arrivée de l'équipe."],
      clocks: [{ type: "menace", title: "Destruction des preuves" }, { type: "alerte", title: "Le coupable se méfie" }],
      bangs: ["Le coupable propose d'acheter le silence de l'équipe. Faut-il accepter ?", "La vérité met la source de l'équipe en danger. Faut-il tout dire au client ?"],
      ending: "Le coupable est démasqué, achète le silence de l'équipe ou s'enfuit.",
    },
    escorte: {
      stake: "conduire le convoi à destination",
      recons: ["Repérer l'itinéraire et les points de contrôle", "Savoir qui d'autre s'intéresse au convoi", "Prévoir un second itinéraire"],
      actions: ["Le convoi tombe dans une embuscade.", "Un point de contrôle imprévu bloque la route."],
      clocks: [{ type: "objectif", title: "Trajet" }, { type: "menace", title: "Arrivée des poursuivants" }],
      bangs: ["La route est coupée. Faut-il forcer le passage ou faire un détour ?", "Le guide exige d'être payé tout de suite. Que fait l'équipe ?"],
      ending: "Le convoi arrive intact, arrive avec des pertes ou n'arrive pas.",
    },
    recuperation_objet: {
      stake: "rapporter l'objet intact",
      recons: ["Trouver où l'objet est gardé", "Savoir qui d'autre le cherche", "Apprendre à reconnaître un faux"],
      actions: ["L'objet a changé de propriétaire.", "Une autre équipe arrive au même moment."],
      clocks: [{ type: "objectif", title: "Recherche de l'objet" }, { type: "menace", title: "Départ de l'objet" }],
      bangs: ["Quelqu'un propose plus que le client. Faut-il lui vendre l'objet ?", "Le propriétaire accepte de négocier. Faut-il l'écouter ?"],
      ending: "L'objet est rendu, abîmé ou perdu.",
    },
    filature: {
      stake: "suivre la cible sans se faire repérer",
      recons: ["Relever les trajets de la cible", "Trouver où l'équipe risque de la perdre", "Répartir les tours de surveillance"],
      actions: ["La cible change brusquement de route.", "Quelqu'un d'autre suit la même cible."],
      clocks: [{ type: "alerte", title: "La cible se sait suivie" }, { type: "objectif", title: "Preuves réunies" }],
      bangs: ["La cible va quitter la ville. Faut-il l'arrêter ou la laisser partir ?", "La cible rencontre quelqu'un. Qui l'équipe suit-elle maintenant ?"],
      ending: "L'équipe a ses preuves, s'est fait repérer ou a perdu la cible.",
    },
    chasse_a_la_prime: {
      stake: "capturer la cible et toucher la prime",
      recons: ["Trouver où la cible a été vue pour la dernière fois", "Savoir de quoi elle est capable", "Découvrir qui la cache"],
      actions: ["La cible change de cachette.", "Un autre chasseur de primes est sur la même piste."],
      clocks: [{ type: "objectif", title: "Recherche de la cible" }, { type: "menace", title: "Fuite de la cible" }],
      bangs: ["La cible affirme être innocente. Faut-il l'écouter ?", "Un autre chasseur réclame la prime. Faut-il partager ?"],
      ending: "La cible est livrée, relâchée ou en fuite.",
    },
    arnaque: {
      stake: "obtenir l'argent avant que la cible comprenne",
      recons: ["Apprendre les habitudes et les faiblesses de la cible", "Préparer de faux papiers", "Prévoir comment partir"],
      actions: ["La cible demande des garanties.", "La cible fait vérifier l'identité de l'équipe."],
      clocks: [{ type: "objectif", title: "Confiance de la cible" }, { type: "alerte", title: "Soupçons de la cible" }],
      bangs: ["La cible est prête à payer davantage. Faut-il continuer ou partir ?", "La cible va tout perdre. L'équipe va-t-elle jusqu'au bout ?"],
      ending: "L'équipe a l'argent, une partie de l'argent ou la cible à ses trousses.",
    },
  },
  _DEFAULT_OBJECTIVE: {
    stake: "remplir le contrat",
    recons: ["Repérer les lieux, la sécurité et les issues"],
    actions: [],
    clocks: [{ type: "objectif", title: "Avancement du job" }],
    bangs: ["L'alarme va sonner. Faut-il continuer ou partir ?"],
    ending: "Le job est réussi, réussi en partie ou raté.",
  },

  /* Ce qui se passe à chaque étape, pour un run sans intrigue. */
  _LEADS: {
    accroche: [(c) => `Le client : ${c.client}. Le job : ${c.type}. La paie : ${c.payment}.`],
    "repérage": [(c) => `${c.recon}. Sécurité : ${c.secu}.`, (c) => `${c.lieu}. ${c.ambiance ? cap(c.ambiance) + "." : `Sécurité : ${c.secu}.`}`],
    sociale: [() => "Quelqu'un sur place peut renseigner l'équipe.", (c) => `Quelqu'un chez ${c.opp} accepte de parler, contre de l'argent.`],
    "décision": [(c) => `${cap(c.complication)}.`],
    action: [(c) => `${cap(c.complication)}.`],
    "retombée": [(c) => `${c.ending} La paie : ${c.payment}.${c.bonus}`],
    climax: [(c) => `${c.lieu}. Il faut ${c.stake}. Sécurité : ${c.secu}.`],
  },

  /* L'opposition, selon ce qu'elle est : son but, comment elle repère l'équipe
     (`notice`), comment elle la recherche ensuite (`hunt`). */
  _TYPES: {
    corpo: { but: "Récupérer son bien et éviter que la presse en parle", notice: ["Un capteur signale une présence.", "Un vigile remarque une anomalie et prévient sa hiérarchie."], hunt: ["La corpo engage une autre équipe pour retrouver les runners.", "Le signalement des runners est envoyé à tous les sites de la corpo."] },
    gouv: { but: "Classer l'affaire sans faire de bruit", notice: ["Une caméra de la ville enregistre le passage de l'équipe.", "Un agent relève une plaque d'immatriculation."], hunt: ["Un avis de recherche est diffusé.", "Des agents interrogent les contacts de l'équipe."] },
    pègre: { but: "Se faire respecter et récupérer son argent", notice: ["Un guetteur passe un coup de fil.", "Un commerçant du quartier signale des inconnus."], hunt: ["Les runners sont mis à prix.", "Des hommes de main interrogent les contacts de l'équipe."] },
    gang: { but: "Garder le contrôle du quartier", notice: ["Un guetteur siffle pour donner l'alerte.", "Deux gangers viennent demander à l'équipe ce qu'elle fait là."], hunt: ["Tout le gang cherche l'équipe.", "Le gang surveille les sorties du quartier."] },
    loi: { but: "Arrêter l'équipe", notice: ["Une patrouille signale une activité suspecte.", "Un contrôle de SIN révèle une anomalie."], hunt: ["Un mandat d'arrêt est lancé.", "La police installe des barrages."] },
    dragon: { but: "Protéger un secret dont personne ne doit entendre parler", notice: ["Un esprit observe l'équipe depuis l'astral.", "Un serviteur du dragon salue l'équipe par son nom."], hunt: ["Un émissaire du dragon rend visite aux contacts de l'équipe.", "Un esprit suit l'équipe."] },
    magie: { but: "Terminer le rituel", notice: ["Un esprit guetteur repère l'équipe.", "Un mage remarque des auras inconnues."], hunt: ["Un esprit est envoyé à la recherche de l'équipe.", "Un mage tente de localiser l'équipe par un rituel."] },
    policlub: { but: "Chasser les métahumains du quartier", notice: ["Un sympathisant photographie l'équipe.", "Un habitant prévient la milice."], hunt: ["Les photos des runners circulent sur la Matrice.", "Des militants armés cherchent l'équipe."] },
    goules: { but: "Se nourrir", notice: ["Une goule sent l'odeur de l'équipe.", "Des bruits de pas se rapprochent."], hunt: ["La meute suit la piste de l'équipe.", "Des goules attendent près de la planque de l'équipe."] },
    particulier: { but: "Régler une affaire personnelle", notice: ["Quelqu'un suit l'équipe.", "Un inconnu pose des questions sur l'équipe."], hunt: ["Un détective recherche l'équipe.", "Un tueur à gages est engagé."] },
    ia: { but: "Garder le contrôle de ses systèmes", notice: ["Une caméra pivote et suit l'équipe.", "Un appareil hors ligne se rallume."], hunt: ["L'IA diffuse le signalement de l'équipe sur la Matrice.", "Des drones cherchent l'équipe."] },
    culte: { but: "Recruter des fidèles et accomplir la prophétie", notice: ["Un fidèle repère l'équipe et prévient les autres.", "Un fidèle propose à l'équipe d'assister à une cérémonie."], hunt: ["Des fidèles cherchent l'équipe.", "Le culte prépare un rituel contre l'équipe."] },
    autre: { but: "Se débarrasser de l'équipe", notice: ["Un garde signale un mouvement suspect.", "Quelqu'un reconnaît un membre de l'équipe."], hunt: ["Les runners sont mis à prix.", "Quelqu'un cherche la planque de l'équipe."] },
  },

  /* Renforts, puis bouclage, selon le profil de sécurité (`securityProfile`). */
  _SECURITY_PORTENTS: {
    knight_errant: { reinforce: ["Une équipe d'intervention de Knight Errant arrive.", "Des drones de Knight Errant survolent le quartier."], lockdown: ["Knight Errant barre les rues et envoie un hélicoptère.", "Knight Errant autorise les tirs à vue."] },
    lone_star: { reinforce: ["Trois voitures de Lone Star arrivent, sirènes allumées.", "Un agent de Lone Star propose de fermer les yeux contre de l'argent."], lockdown: ["Lone Star boucle le quartier et contrôle les identités.", "Lone Star fouille les immeubles un par un."] },
    blood_mages: { reinforce: ["Un mage de sang invoque un esprit.", "Un mage de sang rejoint les gardes."], lockdown: ["Un esprit du sang garde la sortie.", "Aztechnology dresse une barrière magique autour du site."] },
    zone_zero: { reinforce: ["Mitsuhama active ses drones de combat.", "Une CI noire et un mage rejoignent la défense."], lockdown: ["Les gardes de Mitsuhama ont ordre de tuer les intrus.", "Mitsuhama verrouille toutes les portes du site."] },
    horizon_soft: { reinforce: ["Des agents en civil se mêlent à la foule.", "Horizon diffuse les images de l'équipe sur la Matrice."], lockdown: ["Horizon offre une récompense pour tout renseignement sur l'équipe.", "Des passants filment l'équipe et la suivent."] },
    red_samurai: { reinforce: ["Des Samouraïs rouges arrivent.", "Une CI de Renraku coupe les communications de l'équipe."], lockdown: ["Renraku coupe l'accès à la Matrice sur tout le site.", "Les Samouraïs rouges gardent chaque sortie."] },
    corpo_gen: { reinforce: ["Une équipe d'intervention arrive.", "Le decker de garde active ses CI et ses drones."], lockdown: ["Les portes se verrouillent et les sorties sont gardées.", "Chaque personne qui quitte le site est contrôlée."] },
    militaire: { reinforce: ["Un véhicule blindé arrive.", "Une patrouille arrive avec des créatures paranormales."], lockdown: ["L'armée boucle le secteur.", "Les soldats ont ordre de tirer à vue."] },
    mafia: { reinforce: ["Des hommes de main arrivent avec des armes lourdes.", "Un capo arrive avec ses gardes du corps."], lockdown: ["La Mafia bloque les rues autour du bâtiment.", "Le capo ordonne d'abattre les intrus."] },
    yakuza: { reinforce: ["Un mage de combat arrive.", "Un gang de motards allié bloque les issues."], lockdown: ["La Yakuza ferme le quartier.", "L'oyabun ordonne de retrouver l'équipe."] },
    vory: { reinforce: ["Des hommes de main arrivent avec des armes lourdes.", "Une camionnette bloque la sortie."], lockdown: ["Le Vory tire sur tout ce qui bouge.", "Le Vory promet de l'argent à qui livrera l'équipe."] },
    gang: { reinforce: ["Une dizaine de gangers arrivent.", "Un chaman du gang envoie un esprit."], lockdown: ["Le gang dresse des barricades.", "Le gang bloque toutes les sorties du quartier."] },
    goules: { reinforce: ["D'autres goules arrivent, attirées par le sang.", "Des goules sortent des égouts."], lockdown: ["Les goules bloquent les tunnels.", "La meute encercle l'équipe."] },
    koshari: { reinforce: ["Des hommes de main des Koshari arrivent.", "Un Koshari menace de révéler un secret d'un des runners."], lockdown: ["Les Koshari surveillent tous les départs de l'île.", "Un complice des Koshari dénonce l'équipe."] },
    dragon_circle: { reinforce: ["Des gardes changelings arrivent.", "Un esprit lié au dragon se matérialise."], lockdown: ["Une barrière magique entoure le domaine.", "Le dragon est prévenu."] },
    humanis: { reinforce: ["Des miliciens d'Humanis arrivent.", "Des sympathisants armés rejoignent les miliciens."], lockdown: ["Humanis bloque les rues et s'en prend aux métahumains.", "Une foule hostile bloque les sorties."] },
    toxic_shamans: { reinforce: ["Un esprit toxique se matérialise.", "Un chaman toxique contamine l'eau et l'air."], lockdown: ["L'air devient irrespirable sans masque.", "Des esprits toxiques bloquent la sortie."] },
    bioaug: { reinforce: ["Des gardes augmentés d'Evo arrivent.", "Un mage d'Evo rejoint les gardes."], lockdown: ["Evo verrouille le site.", "Les gardes d'Evo fouillent chaque pièce."] },
    vigilants: { reinforce: ["Des voisins arrivent avec des battes.", "Une patrouille à moto suit l'équipe."], lockdown: ["Les voisins barrent la rue.", "Tout le quartier cherche l'équipe."] },
    ia_hostile: { reinforce: ["Les drones du site attaquent l'équipe.", "Une CI noire bloque le decker."], lockdown: ["L'IA verrouille toutes les portes.", "L'IA coupe les communications de l'équipe."] },
    chaman_insecte: { reinforce: ["D'autres hôtes possédés arrivent.", "Un esprit insecte sort d'un cocon."], lockdown: ["Les esprits insectes bloquent les sorties.", "La reine se réveille."] },
    esprit_gardien: { reinforce: ["L'esprit gardien se matérialise.", "L'invocateur appelle un second esprit."], lockdown: ["Une barrière magique ferme les issues.", "L'esprit gardien attaque quiconque veut sortir."] },
    infectes: { reinforce: ["D'autres Infectés arrivent, attirés par le sang.", "Le chef de la meute arrive."], lockdown: ["La meute bloque les issues.", "La meute encercle l'équipe."] },
  },

  /* Ce que l'équipe peut découvrir, pour un run sans intrigue. */
  _HIDDEN_FACTS: [
    (c) => `Une autre équipe a déjà échoué chez ${c.opp}.`,
    (c) => `Quelqu'un chez ${c.opp} est prêt à trahir son camp pour de l'argent.`,
    () => "Quelqu'un sur place attendait l'arrivée de l'équipe.",
    () => "Le client n'a pas dit pourquoi il veut vraiment ce job.",
  ],
  _CLUE_DESCS: [
    () => "Un garde parle trop fort pendant sa pause.",
    () => "Le badge d'un employé licencié fonctionne encore.",
    () => "Un habitant du quartier a tout vu et veut être payé.",
    () => "Les journaux du serveur contredisent ce qu'a dit le client.",
  ],

  _EXTRA_CLOCKS: [
    { type: "menace", title: "Arrivée des renforts" },
    { type: "alerte", title: "Un témoin prévient la police" },
    { type: "menace", title: "Relève des gardes" },
  ],

  /* Familles de complication (`difficultes[].kind`), pour un run sans intrigue. */
  _COMPLICATIONS: {
    trahison: {
      infos: ["Le client a menti sur le but du job."],
      infoRole: "progression", past: true,
      clues: ["Le client connaît un détail qu'il ne devrait pas connaître."],
      fronts: [
        { faction: "mandant", titles: ["La trahison du client"], impulses: ["Récupérer le butin sans payer"],
          portents: ["Le client repousse le paiement.", "Un homme du client surveille l'équipe.", "Le client nie avoir engagé l'équipe."] },
      ],
    },
    rival: {
      clock: true,
      clockPool: [{ type: "menace", title: "L'équipe rivale prend de l'avance" }],
      fronts: [
        { faction: "rival", titles: ["Une équipe rivale"], impulses: ["Remplir le contrat la première"],
          portents: ["Quelqu'un est déjà passé.", "L'équipe rivale sabote le véhicule des runners.", "L'équipe rivale attaque."] },
      ],
    },
    securite: { boostAlert: 2 },
    mauvaise_info: {
      infos: ["Les renseignements du client sont faux ou périmés."],
      infoRole: "progression", past: true,
      clues: ["Le plan fourni par le client ne correspond pas au bâtiment."],
    },
    prerequis: { clues: ["Il faut un code, une clé ou un contact pour entrer."], gated: true },
    environnement: {},
    ethique: { infos: ["Un civil se trouve sur place."], infoRole: "enrichissement", past: false, fearScene: true },
    mandant_cache: {
      infos: ["Le client a menti sur son identité."],
      infoRole: "progression", past: false,
      clues: ["Personne ne connaît le client à l'adresse qu'il a donnée."],
      fronts: [
        { faction: "mandant", titles: ["Le secret du client"], impulses: ["Cacher son identité"],
          portents: ["Le client ne répond plus.", "Un contact affirme que le client n'existe pas.", "Le client fait disparaître ceux qui posent des questions."] },
      ],
    },
    runners_jetables: {
      infos: ["Le client veut éliminer l'équipe une fois le job terminé."],
      infoRole: "progression", past: false,
      clues: ["La dernière équipe engagée par ce client a disparu."],
      fronts: [
        { faction: "mandant", titles: ["La trahison du client"], impulses: ["Éliminer l'équipe une fois le job terminé"],
          portents: ["Un homme du client surveille l'équipe.", "Le lieu du paiement change au dernier moment.", "Des tueurs attendent l'équipe au rendez-vous."] },
      ],
    },
    cible_innocente: {
      infos: ["La cible n'a rien fait de ce qu'on lui reproche."],
      infoRole: "enrichissement", past: false, fearScene: true,
      clues: ["La cible ne comprend pas de quoi on l'accuse."],
    },
  },

  /* Classe de casting par TYPE de scène (miroir `RunGen._ROLE_CLASS`). */
  _CAST_CLASS_BY_TYPE: {
    action: "combat", sociale: "social", "repérage": "tech", "décision": "social",
  },

  /* ================= MOTEUR ================= */

  /** Construit le spec d'une trame depuis un contexte résolu :
      `{ topos, template:{beats,links,key}, opposition:{key,name}, mandant:{key,name},
         security:{label,roles}, menace, system }`. Renvoie `{ factions, scenario,
      scenes, edges, clocks, fronts, infoNodes, clues, climaxIndex }` ou `null`. */
  fromTopos(ctx = {}) {
    const {
      topos = {}, template, opposition = {}, mandant = {},
      security = {}, ambiances = [], menace = 3, system = null,
    } = ctx;
    const beats = (template && Array.isArray(template.beats) && template.beats) || [];
    if (!beats.length) return null;

    const obj = this._OBJECTIVES[topos.objectif] || this._DEFAULT_OBJECTIVE;
    const comp = this._COMPLICATIONS[topos.complicationKind] || {};
    const c = {
      client: topos.client || mandant.name || "un Johnson",
      type: topos.type || "un run",
      lieu: topos.lieu || "le site",
      opp: opposition.name || "l'opposition",
      mandant: mandant.name || "le commanditaire",
      stake: obj.stake, recon: Utils.rand(obj.recons || ["Repérer les lieux et la sécurité"]),
      ending: obj.ending,
      complication: topos.complication || "Un imprévu oblige l'équipe à changer de plan",
      secu: security.label || "sécurité du site",
      secuKey: security.key || null,
      oppType: opposition.type || "corpo",
      ambiance: Array.isArray(ambiances) && ambiances.length ? Utils.rand(ambiances) : "",
      payment: topos.payment || "à négocier",
      bonus: topos.objectif2 ? ` ${topos.objectif2}.` : "",
    };

    // Climax = dernière étape « action » (sinon la dernière).
    let climaxIndex = beats.reduce((acc, b, i) => (b.type === "action" ? i : acc), -1);
    if (climaxIndex < 0) climaxIndex = beats.length - 1;
    const lastIndex = beats.length - 1;
    const idxOfType = (t) => beats.findIndex((b) => b.type === t);
    const reconIndex = idxOfType("repérage");
    const socialIndex = idxOfType("sociale");
    const decisionIndex = idxOfType("décision");

    // En cours de route, la difficulté propre à l'objectif se mêle à la complication.
    const actionPool = this._LEADS.action.concat(obj.actions.map((t) => () => t));

    // --- Scènes (lead tiré au sort + beat dramatique + classe de cast) ---
    const scenes = beats.map((b, i) => {
      const isClimax = i === climaxIndex;
      const pool = isClimax ? this._LEADS.climax
        : b.type === "action" ? actionPool
        : this._LEADS[b.type] || this._LEADS.action;
      const lead = Utils.rand(pool)(c);
      const scene = {
        beat: b.beat, type: b.type, title: b.title || "",
        body: lead + (b.body ? `\n\n${b.body}` : ""),
        x: Number.isFinite(b.x) ? b.x : 140 + (i % 2) * 200,
        y: Number.isFinite(b.y) ? b.y : 80 + i * 90,
        bang: "", arrow: null,
        cast: this._CAST_CLASS_BY_TYPE[b.type] || null,
      };
      if (isClimax) { scene.bang = Utils.rand(obj.bangs); scene.arrow = "fear"; }
      else if (i === lastIndex) scene.arrow = "hope";
      return scene;
    });
    // Choix forcé au point de bascule (décision, sinon avant-climax).
    const twistIndex = decisionIndex >= 0 ? decisionIndex : Math.max(0, climaxIndex - 1);
    if (twistIndex !== climaxIndex && !scenes[twistIndex].bang)
      scenes[twistIndex].bang = "L'équipe continue, change de plan ou abandonne.";
    // Complication éthique : une scène bascule en peur.
    if (comp.fearScene) {
      const fi = socialIndex >= 0 && socialIndex !== climaxIndex ? socialIndex : twistIndex;
      if (fi !== climaxIndex) scenes[fi].arrow = "fear";
    }

    // --- Arêtes : liens du modèle + sortie de secours (Alexander) ---
    const edges = (template.links || []).map((l) => ({
      from: l.from, to: l.to, kind: l.kind || "libre", gateway: l.gateway || null,
      isEscapeHatch: !!l.isEscapeHatch, label: l.label || "",
    }));
    let escapeEdgeIndex = null;
    const escFrom = climaxIndex - 1;
    if (escFrom >= 0 && escFrom !== lastIndex && lastIndex !== climaxIndex) {
      escapeEdgeIndex = edges.length;
      edges.push({ from: escFrom, to: lastIndex, kind: "libre", gateway: null, isEscapeHatch: true, label: "fuite" });
    }

    // --- Factions en lice (par rôle) ---
    const compFront = comp.fronts ? Utils.rand(comp.fronts) : null;
    const factions = { opposition: { name: opposition.name || "Opposition", anchor: opposition.key || null } };
    if (compFront && compFront.faction === "mandant")
      factions.mandant = { name: mandant.name || "le commanditaire", anchor: mandant.key || null };
    if (compFront && compFront.faction === "rival")
      factions.rival = { name: "Une équipe de shadowrunners rivale", anchor: null };

    // --- Horloges : alerte + objectif spécifique + complication (opt.) ---
    const alertSeg = Math.max(4, Math.min(9, menace + 2 + (comp.boostAlert || 0)));
    const alertEffects = [{ atThreshold: alertSeg, action: "activateNode", target: { scene: climaxIndex } }];
    if (escapeEdgeIndex != null)
      alertEffects.push({ atThreshold: Math.max(1, alertSeg - 1), action: "closeEdge", target: { edge: escapeEdgeIndex } });
    const objClock = Utils.rand(obj.clocks);
    const clocks = [
      { type: "alerte", title: "Alerte", segments: alertSeg, effects: alertEffects },
      { type: objClock.type, title: objClock.title, segments: Utils.randInt(5, 8), effects: [] },
    ];
    if (comp.clock) {
      const ck = Utils.rand(comp.clockPool);
      clocks.push({ type: ck.type, title: ck.title, segments: 6, effects: [] });
    } else if (this._maybe(0.35)) {
      const ck = Utils.rand(this._EXTRA_CLOCKS);
      clocks.push({ type: ck.type, title: ck.title, segments: Utils.randInt(4, 6), effects: [] });
    }
    // Objectif secondaire (run à double objectif) : sa propre horloge d'objectif.
    const obj2 = topos.objectif2Key && topos.objectif2Key !== topos.objectif ? this._OBJECTIVES[topos.objectif2Key] : null;
    if (obj2) clocks.push({ type: "objectif", title: `Second objectif : ${obj2.stake}`, segments: Utils.randInt(5, 8), effects: [] });

    // --- Fronts : opposition (pools) + complication (opt.) ---
    const fronts = [this._oppositionFront(c)];
    if (compFront) {
      fronts.push({
        factionRole: compFront.faction,
        title: Utils.rand(compFront.titles),
        danger: {
          impulse: Utils.rand(compFront.impulses),
          impendingDoom: topos.complication || "",
          portents: compFront.portents.slice(),
        },
      });
    }

    // --- Calque d'indices : faits cachés + indices ancrés ---
    const infoNodes = [];
    const clues = [];
    const eligible = beats
      .map((b, i) => i)
      .filter((i) => i !== climaxIndex && ["repérage", "sociale", "action", "décision"].includes(beats[i].type));
    const anchorPick = () => (eligible.length ? [Utils.rand(eligible)] : []);
    // Fait « vérité de l'opposition ».
    infoNodes.push({ fact: Utils.rand(this._HIDDEN_FACTS)(c), role: "enrichissement", when: null });
    clues.push({ toInfo: 0, anchorScenes: anchorPick(), description: Utils.rand(this._CLUE_DESCS)(c), gated: false });
    // Fait de complication (la vérité derrière le run).
    if (comp.infos) {
      const idx = infoNodes.length;
      infoNodes.push({ fact: Utils.rand(comp.infos), role: comp.infoRole || "progression", when: comp.past ? 0 : null });
      clues.push({
        toInfo: idx, anchorScenes: anchorPick(),
        description: comp.clues ? Utils.rand(comp.clues) : "Un détail contredit ce qu'a dit le client.",
        gated: !!comp.gated,
      });
    } else if (comp.clues) {
      clues.push({ toInfo: 0, anchorScenes: anchorPick(), description: Utils.rand(comp.clues), gated: !!comp.gated });
    }
    // 2ᵉ fait caché (couche optionnelle) — une seconde vérité à exhumer.
    if (this._maybe(0.4)) {
      const idx = infoNodes.length;
      infoNodes.push({ fact: Utils.rand(this._HIDDEN_FACTS)(c), role: "enrichissement", when: null });
      clues.push({ toInfo: idx, anchorScenes: anchorPick(), description: Utils.rand(this._CLUE_DESCS)(c), gated: false });
    }
    // Objectif secondaire semé en fait (opt.) — l'accroche du bonus devient une piste.
    if (topos.objectif2 && this._maybe(0.6)) {
      const idx = infoNodes.length;
      infoNodes.push({ fact: `${topos.objectif2}.`, role: "enrichissement", when: null });
      clues.push({ toInfo: idx, anchorScenes: anchorPick(), description: "Quelqu'un sur place peut aider l'équipe.", gated: false });
    }

    // Le nom de l'opposition porte parfois un article : « de les » → « des »,
    // « de une » → « d'une ».
    {
      const fx = contractDe;
      for (const sc of scenes) { sc.body = fx(sc.body); sc.bang = fx(sc.bang); }
      for (const fr of fronts) {
        fr.title = fx(fr.title);
        fr.danger.impulse = fx(fr.danger.impulse);
        fr.danger.portents = fr.danger.portents.map(fx);
      }
      for (const n of infoNodes) n.fact = fx(n.fact);
      for (const cl of clues) cl.description = fx(cl.description);
    }

    return {
      factions,
      scenario: {
        title: (topos.type || "Run").slice(0, 80),
        system: system || null,
        templateOrigin: (template && (template.key || template.id)) || null,
      },
      scenes, edges, clocks, fronts, infoNodes, clues, climaxIndex,
    };
  },

  /** L'opposition : elle remarque l'équipe, reçoit des renforts, boucle les lieux
      et, une fois sur deux, la recherche ensuite. */
  _oppositionFront(c) {
    const type = this._TYPES[c.oppType] || this._TYPES.autre;
    const secu = this._SECURITY_PORTENTS[c.secuKey] || this._SECURITY_PORTENTS.corpo_gen;
    const portents = [type.notice, secu.reinforce, secu.lockdown].map((l) => Utils.rand(l));
    if (this._maybe(0.5)) portents.push(Utils.rand(type.hunt));
    return {
      factionRole: "opposition",
      title: `La riposte de ${c.opp}`,
      danger: { impulse: type.but, impendingDoom: c.complication, portents },
    };
  },

  /* ---- Utilitaire pur ---- */
  _maybe(p) {
    return Math.random() < p;
  },
};
