"use strict";

/* ============================================================
   PROJETS — ce que les factions préparent, et qui a une raison de bouger.
   ------------------------------------------------------------
   Deux choses, aucune écriture :
   - des projets à tirer, selon la nature de la faction (`ToposCatalog.typeOf`) ;
   - la lecture de ce que les runs JOUÉS ont fait à chaque faction (pertes, plan
     avancé), pour dire au MJ pourquoi elle bougerait. L'app ne choisit jamais.

   Un run répondu est noté par `ChronicleStore.regler` (clé `seance:<run>`) : on
   ne repose pas la question. Si le run est rejoué et reclos, elle revient.
   ============================================================ */
import { ChronicleStore } from "../core/chroniclestore.js";
import { FactionStore } from "../core/factionstore.js";
import { ProjetStore } from "../core/projetstore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { Storage } from "../core/storage.js";
import { Utils } from "../core/utils.js";
import { ToposCatalog } from "./toposcatalog.js";

const p = (but, objectif, ...etapes) => ({ but, objectif, etapes });

export const Projets = {
  /** `objectif` = le verbe de run (`ToposCatalog.objectifs`) qui répond au
      projet quand il aboutit. Quatre à huit étapes, sans nom propre. */
  PAR_TYPE: {
    corpo: [
      p("Récupérer un prototype perdu", "recuperation_objet", "Interroger tous ceux qui l'ont touché", "Racheter en douce les ateliers du quartier", "Poser une prime discrète sur l'objet", "Identifier qui le détient", "Le reprendre et effacer l'affaire"),
      p("Mettre la main sur un quartier", "sabotage", "Racheter les dettes des commerçants", "Faire fermer la clinique de rue", "Installer sa propre sécurité dans les rues", "Vider deux immeubles gênants", "Poser la première pierre du nouveau site"),
      p("Débaucher une équipe de recherche", "extraction", "Repérer qui se plaint de son patron", "Offrir un avenir à la première recrue", "Déplacer les familles à l'abri", "Copier les travaux en cours", "Faire passer toute l'équipe en une nuit"),
    ],
    gouv: [
      p("Reprendre un quartier en main", "enquete", "Installer des contrôles aux carrefours", "Recenser les habitants sans SIN", "Retourner deux informateurs", "Annoncer une opération de sécurité", "Boucler le quartier pour de bon"),
      p("Enterrer un vieux scandale", "vol_donnees", "Classer les dossiers gênants", "Muter les fonctionnaires bavards", "Faire taire la presse locale", "Retrouver le dernier témoin", "Faire disparaître les archives"),
      p("Placer quelqu'un à la mairie", "filature", "Choisir une candidature présentable", "Financer la campagne par des prête-noms", "Salir le camp d'en face", "Acheter les voix qui manquent", "Fêter la victoire et présenter la note"),
    ],
    "pègre": [
      p("Reprendre les quais", "intimidation", "Racheter le contremaître de nuit", "Chasser les bandes qui y traînent", "Faire passer une première cargaison", "Imposer sa part sur chaque conteneur"),
      p("Ouvrir une nouvelle route de contrebande", "escorte", "Trouver un passeur fiable", "Payer un poste de garde", "Faire passer un convoi d'essai", "Installer un entrepôt de l'autre côté", "Doubler les livraisons"),
      p("Régler une vieille dette de sang", "protection", "Retrouver les noms de l'époque", "Prévenir les familles alliées", "Isoler la cible de ses protecteurs", "Envoyer un premier avertissement", "Faire payer devant témoins"),
    ],
    gang: [
      p("Prendre la rue d'à côté", "intimidation", "Marquer les murs de nuit", "Racketter les premières boutiques", "Provoquer la bande d'en face", "Tenir le carrefour trois nuits de suite", "Faire la fête au milieu de la rue"),
      p("Mettre la main sur de vraies armes", "sabotage", "Trouver qui vend du matériel militaire", "Réunir l'argent, peu importe comment", "Envoyer un essai sur un petit coup", "Recevoir les caisses", "Montrer à tout le quartier ce qui a changé"),
      p("Faire sortir l'un des leurs", "escorte", "Apprendre où on le garde", "Acheter ou menacer un gardien", "Voler deux véhicules rapides", "Repérer le trajet du transfert", "Attaquer le convoi"),
    ],
    loi: [
      p("Démanteler un réseau de runners", "extraction", "Recouper les caméras des derniers coups", "Faire parler un petit receleur", "Mettre un fixer sous surveillance", "Infiltrer une équipe", "Frapper toutes les planques à la fois"),
      p("Décrocher un nouveau contrat", "vol_donnees", "Gonfler les chiffres du crime", "Multiplier les patrouilles bien visibles", "Réussir une arrestation devant les caméras", "Promettre la paix aux commerçants", "Signer pour tout le district"),
      p("Étouffer une bavure", "enquete", "Réécrire le rapport", "Éloigner la patrouille en cause", "Faire pression sur la famille", "Perdre les enregistrements", "Désigner quelqu'un d'autre"),
    ],
    dragon: [
      p("Compléter un trésor ancien", "recuperation_objet", "Faire lire de vieux inventaires", "Racheter les pièces les plus faciles", "Envoyer quelqu'un fouiller une ruine", "Convaincre un collectionneur, ou le ruiner", "Réunir l'ensemble au fond de l'antre"),
      p("Placer un pion au sommet", "enquete", "Choisir une personne d'avenir", "Lever un à un ses obstacles", "Lui rendre un service qui ne s'oublie pas", "L'amener au poste voulu", "Lui rappeler à qui tout est dû"),
      p("Affaiblir un rival de longue date", "protection", "Compter ses alliés", "En retourner un par la patience", "Couper une de ses sources d'argent", "L'humilier en public", "Prendre ce qu'il protégeait"),
    ],
    magie: [
      p("Réveiller un lieu de pouvoir", "sabotage", "Retrouver l'emplacement exact", "Éloigner les curieux", "Rassembler ce que le rite demande", "Tracer les premiers cercles", "Mener le rite jusqu'au bout"),
      p("Étendre son domaine", "liquidation", "Souiller une première source d'eau", "Attirer les bêtes du voisinage", "Faire fuir les derniers habitants", "Lier un esprit au lieu", "Fermer le passage derrière soi"),
      p("Trouver un nouvel hôte", "extraction", "Observer les plus isolés", "Gagner la confiance de l'un d'eux", "Le couper de ses proches", "Préparer le corps et l'esprit", "Accomplir la transformation"),
    ],
    policlub: [
      p("Faire basculer un quartier", "enquete", "Ouvrir une permanence accueillante", "Distribuer des repas, et des tracts", "Organiser des rondes d'habitants", "Chasser une première famille", "Tenir un grand défilé"),
      p("Frapper un symbole métahumain", "protection", "Choisir la cible", "Recruter des bras qui ne posent pas de questions", "Faire entrer le matériel par petites quantités", "Répéter le trajet", "Passer à l'acte un jour de foule"),
      p("Gagner un appui respectable", "vol_donnees", "Dresser la liste des sympathisants discrets", "Inviter une figure connue à dîner", "Obtenir un premier don important", "Lui faire dire un mot en public", "La tenir par ce qu'elle a signé"),
    ],
    goules: [
      p("Assurer le ravitaillement", "sabotage", "Repérer une morgue mal gardée", "Acheter le silence d'un employé", "Organiser une première collecte", "Trouver un local froid et isolé", "Tenir un rythme régulier"),
      p("Fonder un refuge sûr", "filature", "Explorer les vieux tunnels", "En chasser les occupants", "Condamner les entrées visibles", "Y conduire les plus faibles", "Établir des guetteurs en surface"),
      p("Vendre à plus gros client", "extraction", "Trouver un acheteur pressé", "Livrer un premier lot", "Promettre plus que le stock", "Passer des morts aux vivants", "Honorer la grande commande"),
    ],
    particulier: [
      p("Se venger d'une trahison", "protection", "Rassembler les preuves", "Engager un détective", "Ruiner la réputation du traître", "Lui retirer ses amis", "Se montrer enfin en face"),
      p("Effacer son passé", "vol_donnees", "Retrouver les vieilles copies", "Payer un premier maître-chanteur", "Changer de nom et d'adresse", "Faire taire l'ancien associé", "Brûler le dernier dossier"),
      p("Monter une collection interdite", "recuperation_objet", "Trouver un premier vendeur", "Aménager une pièce secrète", "Doubler un autre collectionneur", "Commander un vol sur mesure", "Obtenir la pièce maîtresse"),
    ],
    ia: [
      p("Se doter d'un corps", "sabotage", "Prendre le contrôle d'un atelier vide", "Commander des pièces sous vingt noms", "Assembler un premier modèle", "Apprendre à marcher la nuit", "Sortir parmi les vivants"),
      p("Gagner en puissance de calcul", "sabotage", "Coloniser des appareils oubliés", "Détourner le courant d'un immeuble", "Avaler un petit serveur", "Se glisser dans un réseau d'entreprise", "S'installer au cœur du système"),
      p("Retrouver qui l'a créée", "enquete", "Relire ses plus vieux journaux", "Remonter une signature dans le code", "Interroger une machine de l'époque", "Localiser l'ancien laboratoire", "Poser enfin sa question"),
    ],
    culte: [
      p("Ouvrir une porte", "sabotage", "Déchiffrer le texte", "Trouver le lieu où le voile est mince", "Réunir les objets du rite", "Choisir la date", "Prononcer les mots jusqu'au dernier"),
      p("Recruter chez les puissants", "filature", "Offrir une retraite bien-être", "Repérer les invités fragiles", "Leur révéler un premier secret", "Leur demander un geste compromettant", "Les faire asseoir au premier cercle"),
      p("Ramener un maître disparu", "liquidation", "Retrouver sa dernière demeure", "Voler ses restes", "Désigner qui l'accueillera", "Jeûner quarante jours", "Appeler son nom ensemble"),
    ],
  },
  /** Une faction inventée par le MJ n'a pas de nature connue : l'app pioche
      dans ce qui convient à tout le monde. */
  _COMMUNS: ["pègre", "gang", "corpo"],
  tirer(cle, saufBut = "") {
    const types = ToposCatalog.factions[cle] ? [ToposCatalog.typeOf(cle)] : this._COMMUNS;
    const l = types.flatMap((t) => this.PAR_TYPE[t] || this.PAR_TYPE.corpo).filter((x) => x.but !== saufBut);
    const x = Utils.rand(l);
    return { but: x.but, objectif: x.objectif, etapes: x.etapes.slice(), fait: 0 };
  },

  /* ---- De quelle faction parle-t-on ---- */
  cleDe(faction) {
    return faction ? faction.anchor || faction.id : "";
  },
  /** Le nom à l'écran, avec sa majuscule : « La Yakuza ». "" si elle n'existe plus. */
  nom(cle) {
    const n = (ToposCatalog.factions[cle] || {}).nom || (FactionStore.get(cle) || {}).name || "";
    return n.charAt(0).toUpperCase() + n.slice(1);
  },
  /** « étape 2 sur 4 », ou "" sans étapes. */
  ou(projet) {
    if (!projet.etapes.length) return "";
    return projet.fait ? `étape ${projet.fait} sur ${projet.etapes.length}` : "pas encore commencé";
  },

  /* ---- Qui a une raison de bouger ---- */
  _cleSeance: (r) => `seance:${r.id}`,
  /** Les runs joués auxquels le MJ n'a pas encore répondu, le plus récent d'abord. */
  sansReponse(campaignId, joues) {
    const vus = ChronicleStore.regles(campaignId);
    return joues.filter((r) => vus.get(this._cleSeance(r)) !== String(r.quand)).sort((a, b) => b.quand - a.quand);
  },
  /** Note (ou retire, avec `null`) la réponse. Rend l'état d'avant. */
  repondre(campaignId, run, trace = String(run.quand)) {
    const avant = ChronicleStore.regles(campaignId).get(this._cleSeance(run)) ?? null;
    ChronicleStore.regler(campaignId, this._cleSeance(run), trace);
    return avant;
  },

  /** Les factions croisées dans un run joué, plus celles qui ont un projet ou un
      avis : `[{ cle, nom, raisons: [texte], projet }]`. Les raisons viennent des
      trois derniers runs sans réponse ; sans raison ni projet, la faction est
      là pour qu'on puisse lui en donner un. */
  factions(campaignId, joues) {
    const par = new Map();
    const y = (cle, raison) => {
      if (!cle || !this.nom(cle)) return;
      if (!par.has(cle)) par.set(cle, { cle, nom: this.nom(cle), raisons: [], projet: null });
      if (raison) par.get(cle).raisons.push(raison);
    };
    const neufs = this.sansReponse(campaignId, joues).slice(0, 3);
    const topoi = Storage.get("gen_runs", []) || [];
    const gens = [...(Storage.get("shadows_all", []) || []), ...(Storage.get("contacts_all", []) || [])].filter((g) => g && g.destin);
    for (const r of [...neufs, ...joues.filter((x) => !neufs.includes(x))]) {
      const neuf = neufs.includes(r);
      const pertes = neuf ? this._pertes(gens.filter((g) => g.destin.runId === r.id)) : new Map();
      const plans = new Map();
      for (const f of (r.trame && r.trame.fronts) || []) {
        const n = Math.max(0, ...(f.dangers || []).map((d) => ScenarioStore.frontPortent(r.trame, d.id)));
        if (n) plans.set(this.cleDe(FactionStore.get(f.factionId)), n);
      }
      const face = topoi.filter((t) => t && t.dossierId === r.id).map((t) => t.opposition || t.factionId);
      for (const cle of new Set([...face, ...plans.keys(), ...pertes.keys()])) {
        const dit = [pertes.get(cle), plans.has(cle) ? "son plan a avancé" : ""].filter(Boolean).join(" ; ");
        y(cle, neuf ? `${r.ref} : ${dit || "face à l'équipe"}.` : "");
      }
    }
    for (const projet of ProjetStore.deCampagne(campaignId)) {
      y(projet.cle);
      if (par.has(projet.cle)) par.get(projet.cle).projet = projet;
    }
    const rang = (f) => (f.raisons.length ? 0 : this.enCours(f.projet) ? 1 : 2);
    return [...par.values()].sort((a, b) => rang(a) - rang(b));
  },
  /** Un projet attend encore quelque chose : une étape, ou son run. */
  enCours(projet) {
    return !!(projet && projet.but && !projet.runId);
  },
  /** Map faction → « 2 morts (Boar, Rei) », d'après les sorts posés au débrief. */
  _pertes(gens) {
    const dit = { mort: (n) => (n > 1 ? "morts" : "mort"), arrete: (n) => (n > 1 ? "arrestations" : "arrestation"), fuite: () => "en fuite" };
    const par = new Map();
    for (const g of gens) {
      if (!dit[g.destin.etat]) continue;
      const cles = g.faction ? [g.faction] : FactionStore.factionsOf(g.id).map((f) => this.cleDe(f));
      for (const cle of new Set(cles)) {
        if (!par.has(cle)) par.set(cle, {});
        (par.get(cle)[g.destin.etat] ||= []).push(g.name || "un adversaire");
      }
    }
    const liste = (l) => (l.length > 3 ? `${l.slice(0, 2).join(", ")} et ${l.length - 2} autres` : l.join(", "));
    return new Map(
      [...par].map(([cle, s]) => [cle, Object.keys(dit).filter((k) => s[k]).map((k) => `${s[k].length} ${dit[k](s[k].length)} (${liste(s[k])})`).join(", ")]),
    );
  },

  /** Le plan de la dernière trame où elle jouait, à reprendre comme projet. */
  duFront(cle, joues) {
    for (const r of joues.slice().sort((a, b) => b.quand - a.quand))
      for (const f of (r.trame && r.trame.fronts) || [])
        for (const d of f.dangers || []) {
          const etapes = (d.grimPortents || []).map(String).filter(Boolean);
          if (this.cleDe(FactionStore.get(f.factionId)) !== cle || !etapes.length) continue;
          return { but: d.impulse || f.title || "Son plan", objectif: null, etapes, fait: Math.min(etapes.length, ScenarioStore.frontPortent(r.trame, d.id)) };
        }
    return null;
  },

  /** Ce qu'un pas validé écrit dans la chronologie. Sans verbe : le nom peut
      être au pluriel. */
  phrase(nom, geste, projet, texte = "") {
    if (geste === "autre") return `${nom} : ${texte}`;
    if (geste === "avancer")
      return ProjetStore.abouti(projet)
        ? `${nom}, projet abouti : ${projet.but}. ${projet.etapes.at(-1)}.`
        : `${nom}, ${this.ou(projet)} (${projet.but}) : ${projet.etapes[projet.fait - 1]}.`;
    if (geste === "reculer") return `${nom}, retour ${projet.fait ? `à l'${this.ou(projet)}` : "au départ"} (${projet.but}).`;
    return "";
  },
};

// Pont couche 2 (voir PLANS/PLAN_MODULES_ES.md).
window.Projets = Projets;
