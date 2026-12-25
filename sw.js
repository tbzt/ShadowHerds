"use strict";

/* ============================================================
   HORS LIGNE — service worker de ShadowHerds
   ------------------------------------------------------------
   Une règle : EN LIGNE, RIEN NE CHANGE. Chaque fichier vient du réseau comme
   avant ce fichier ; le cache ne sert qu'à défaut de réseau. Le risque habituel
   d'un service worker — servir une vieille version à quelqu'un de connecté —
   n'existe donc pas ici, même si la liste ci-dessous était en retard.

   Le cache est une COPIE ENTIÈRE et cohérente de l'app : écrite d'un bloc à
   l'installation, jamais retouchée au fil de l'eau. Une page ouverte depuis le
   cache y prend TOUS ses fichiers, même si le réseau revient : on ne mélange
   pas deux versions. (Seule limite : au rechargement d'un même onglet, un
   navigateur peut resservir un module depuis sa mémoire vive, sans passer par
   ici — comme il le faisait déjà avant.)

   Aucune donnée de jeu ne passe ici (elles vivent dans localStorage), ni aucune
   requête vers un autre site (synchro, images IA, import par URL).

   Le bloc entre les deux marqueurs est écrit par `python3 outils/hors_ligne.py`.
   Pour tout arrêter chez tout le monde : ARCHITECTURE.md § 7 « Hors ligne ».
   ============================================================ */

/* >>> généré par outils/hors_ligne.py — ne pas éditer à la main */
const APP = "1.257.0";
const EMPREINTE = "3c14b271299886b8";
const FICHIERS = [
  "assets/app/icone-192.png",
  "assets/app/icone-512.png",
  "assets/app/icone-apple-180.png",
  "assets/app/icone-masque-512.png",
  "assets/app/icone.svg",
  "assets/fonts/chakra-petch-400.woff2",
  "assets/fonts/chakra-petch-500.woff2",
  "assets/fonts/chakra-petch-600.woff2",
  "assets/fonts/chakra-petch-700.woff2",
  "assets/fonts/inter-400.woff2",
  "assets/fonts/oswald-400.woff2",
  "assets/fonts/permanent-marker-400.woff2",
  "assets/fonts/rajdhani-400.woff2",
  "assets/fonts/rajdhani-500.woff2",
  "assets/fonts/rajdhani-600.woff2",
  "assets/fonts/rajdhani-700.woff2",
  "assets/fonts/saira-condensed-500.woff2",
  "assets/fonts/saira-condensed-600.woff2",
  "assets/fonts/saira-condensed-700.woff2",
  "assets/fonts/share-tech-mono-400.woff2",
  "assets/manifest.json",
  "css/base/aro.css",
  "css/base/backup.css",
  "css/base/breakdown.css",
  "css/base/campaign.css",
  "css/base/cards-linked.css",
  "css/base/chargen.css",
  "css/base/chase.css",
  "css/base/combat-tracker.css",
  "css/base/contact-card.css",
  "css/base/contact-form.css",
  "css/base/dice-overlay.css",
  "css/base/dicelog.css",
  "css/base/diceroller.css",
  "css/base/edit-modal.css",
  "css/base/evolution.css",
  "css/base/focus.css",
  "css/base/forms.css",
  "css/base/foundation.css",
  "css/base/gearlist.css",
  "css/base/graph.css",
  "css/base/interactive-content.css",
  "css/base/list-sheet.css",
  "css/base/matrix.css",
  "css/base/mentions.css",
  "css/base/modal-core.css",
  "css/base/notepad.css",
  "css/base/nudge.css",
  "css/base/palette.css",
  "css/base/pnj-card.css",
  "css/base/responsive.css",
  "css/base/runrenderer.css",
  "css/base/settings.css",
  "css/base/shadows-contacts.css",
  "css/base/toast.css",
  "css/base/topbar.css",
  "css/base/tour.css",
  "css/briefing.css",
  "css/fonts.css",
  "css/piece.css",
  "css/print.css",
  "css/theme-anarchy.css",
  "css/theme-anarchy1.css",
  "css/theme-sr5.css",
  "css/theme-sr6.css",
  "index.html",
  "js/app.js",
  "js/catalogs/creatures.js",
  "js/catalogs/drugs.js",
  "js/catalogs/spirits.js",
  "js/catalogs/sprites.js",
  "js/catalogs/vehicles.js",
  "js/controllers/arbre.js",
  "js/controllers/backup.js",
  "js/controllers/characters.js",
  "js/controllers/chargen.js",
  "js/controllers/contacts.js",
  "js/controllers/contactsbook.js",
  "js/controllers/debrief.js",
  "js/controllers/deckrun.js",
  "js/controllers/dire.js",
  "js/controllers/editmodal.js",
  "js/controllers/encounter.js",
  "js/controllers/encounterbinding.js",
  "js/controllers/encounterdrag.js",
  "js/controllers/entreseances.js",
  "js/controllers/evolution.js",
  "js/controllers/foundryexport.js",
  "js/controllers/foundryimport.js",
  "js/controllers/generator.js",
  "js/controllers/hub.js",
  "js/controllers/install.js",
  "js/controllers/intrusion.js",
  "js/controllers/offline.js",
  "js/controllers/onglets.js",
  "js/controllers/parler.js",
  "js/controllers/passage.js",
  "js/controllers/pieces.js",
  "js/controllers/play.js",
  "js/controllers/pnjlookup.js",
  "js/controllers/portrait.js",
  "js/controllers/printsheet.js",
  "js/controllers/pursuit.js",
  "js/controllers/rungen.js",
  "js/controllers/scenefil.js",
  "js/controllers/servergen.js",
  "js/controllers/servers.js",
  "js/controllers/settings.js",
  "js/controllers/shadows.js",
  "js/controllers/sync.js",
  "js/core/chroniclestore.js",
  "js/core/debug.js",
  "js/core/ecranjoueurs.js",
  "js/core/encounterstore.js",
  "js/core/factionstore.js",
  "js/core/gestes.js",
  "js/core/image.js",
  "js/core/placestore.js",
  "js/core/projetstore.js",
  "js/core/relationsstore.js",
  "js/core/scenariostore.js",
  "js/core/storage.js",
  "js/core/tags.js",
  "js/core/utils.js",
  "js/editions/anarchy1.changelin.js",
  "js/editions/anarchy1.creation.js",
  "js/editions/anarchy1.infectes.js",
  "js/editions/anarchy1.js",
  "js/editions/anarchy1.print.js",
  "js/editions/anarchy1.traits.js",
  "js/editions/anarchy2.creation.js",
  "js/editions/anarchy2.foundry.js",
  "js/editions/anarchy2.js",
  "js/editions/anarchy2.print.js",
  "js/editions/sr5.accessoires.js",
  "js/editions/sr5.armes.js",
  "js/editions/sr5.armuremods.js",
  "js/editions/sr5.creation.js",
  "js/editions/sr5.foundry.js",
  "js/editions/sr5.implants.js",
  "js/editions/sr5.infectes.js",
  "js/editions/sr5.js",
  "js/editions/sr5.lifemodules.js",
  "js/editions/sr5.print.js",
  "js/editions/sr5.traits.js",
  "js/editions/sr5.vehiculemods.js",
  "js/editions/sr6.accessoires.js",
  "js/editions/sr6.armes.js",
  "js/editions/sr6.armuremods.js",
  "js/editions/sr6.creation.js",
  "js/editions/sr6.foundry.js",
  "js/editions/sr6.implants.js",
  "js/editions/sr6.infectes.js",
  "js/editions/sr6.js",
  "js/editions/sr6.lifemodules.js",
  "js/editions/sr6.print.js",
  "js/editions/sr6.traits.js",
  "js/editions/sr6.vehiculemods.js",
  "js/rules/actions.js",
  "js/rules/actor.js",
  "js/rules/actoreffects.js",
  "js/rules/advancement.js",
  "js/rules/affaire.js",
  "js/rules/ammo.js",
  "js/rules/anarchyatouts.js",
  "js/rules/avis.js",
  "js/rules/bilan.js",
  "js/rules/bonusengine.js",
  "js/rules/briefing.js",
  "js/rules/campaign.js",
  "js/rules/campaignview.js",
  "js/rules/cardzones.js",
  "js/rules/chase.js",
  "js/rules/coherence.js",
  "js/rules/content.js",
  "js/rules/cyberdeck.js",
  "js/rules/dice.js",
  "js/rules/edgeactions.js",
  "js/rules/effects.js",
  "js/rules/esoteric.js",
  "js/rules/flavor.js",
  "js/rules/formule.js",
  "js/rules/foundationgen.js",
  "js/rules/fusion.js",
  "js/rules/implants.js",
  "js/rules/infected.js",
  "js/rules/intrigues.js",
  "js/rules/itemresolver.js",
  "js/rules/leviers.js",
  "js/rules/loadoutengine.js",
  "js/rules/magic.js",
  "js/rules/mapgen.js",
  "js/rules/matrix.js",
  "js/rules/metavariants.js",
  "js/rules/modrefs.js",
  "js/rules/mounts.js",
  "js/rules/movement.js",
  "js/rules/notebooks.js",
  "js/rules/paradigmlens.js",
  "js/rules/piece.js",
  "js/rules/placeview.js",
  "js/rules/pollinations.js",
  "js/rules/prixcatalogue.js",
  "js/rules/projets.js",
  "js/rules/repetition.js",
  "js/rules/resonance.js",
  "js/rules/savoir.js",
  "js/rules/skillcatalog.js",
  "js/rules/skilleffects.js",
  "js/rules/statuses.js",
  "js/rules/suite.js",
  "js/rules/suites.js",
  "js/rules/topologygen.js",
  "js/rules/toposcatalog.js",
  "js/rules/tramegen.js",
  "js/rules/weaponeffects.js",
  "js/rules/weaponroll.js",
  "js/rules/worldstate.js",
  "js/widgets/card/breakdown.js",
  "js/widgets/card/carddelegation.js",
  "js/widgets/card/cardfooter.js",
  "js/widgets/card/cardmenu.js",
  "js/widgets/card/cardpeek.js",
  "js/widgets/card/cardrenderer.anarchy.js",
  "js/widgets/card/cardrenderer.anarchy1.js",
  "js/widgets/card/cardrenderer.js",
  "js/widgets/card/cardrenderer.linked.js",
  "js/widgets/card/cardrenderer.sr5.js",
  "js/widgets/card/cardrenderer.sr6.js",
  "js/widgets/card/cyberdeckrenderer.js",
  "js/widgets/card/personarenderer.js",
  "js/widgets/collection/bulkbar.js",
  "js/widgets/collection/collection.js",
  "js/widgets/collection/reordermode.js",
  "js/widgets/collection/rosterview.js",
  "js/widgets/collection/selectionmode.js",
  "js/widgets/dice/dicelog.js",
  "js/widgets/dice/dicepanel.js",
  "js/widgets/dice/diceroller.js",
  "js/widgets/dice/magicaction.js",
  "js/widgets/dice/opposedroll.js",
  "js/widgets/gear/gearlist.js",
  "js/widgets/graph/flowview.js",
  "js/widgets/graph/graphengine.js",
  "js/widgets/graph/graphprojections.js",
  "js/widgets/graph/graphview.js",
  "js/widgets/graph/scenariograph.js",
  "js/widgets/graph/scenariotemplates.js",
  "js/widgets/graph/scenariovalidators.js",
  "js/widgets/journal/contextselector.js",
  "js/widgets/journal/dossierbar.js",
  "js/widgets/journal/dossiers.js",
  "js/widgets/journal/emoji.js",
  "js/widgets/journal/equipe.js",
  "js/widgets/journal/markdown.js",
  "js/widgets/journal/mentions.js",
  "js/widgets/journal/notepad.js",
  "js/widgets/journal/palette.js",
  "js/widgets/journal/pinrow.js",
  "js/widgets/kit/amplitudeselector.js",
  "js/widgets/kit/catalogpicker.js",
  "js/widgets/kit/contentmodal.js",
  "js/widgets/kit/convokepicker.js",
  "js/widgets/kit/dialog.js",
  "js/widgets/kit/factionpicker.js",
  "js/widgets/kit/focustrap.js",
  "js/widgets/kit/fusionchoix.js",
  "js/widgets/kit/listsheet.js",
  "js/widgets/kit/multiselect.js",
  "js/widgets/kit/profcategories.js",
  "js/widgets/kit/rovinggroup.js",
  "js/widgets/kit/scenariocastpicker.js",
  "js/widgets/kit/sheets.js",
  "js/widgets/kit/sidebartoggle.js",
  "js/widgets/kit/singleselect.js",
  "js/widgets/kit/tagpicker.js",
  "js/widgets/kit/ui.js",
  "js/widgets/play/affairerenderer.js",
  "js/widgets/play/briefingpanel.js",
  "js/widgets/play/campaignpage.js",
  "js/widgets/play/chaserenderer.js",
  "js/widgets/play/contactcreate.js",
  "js/widgets/play/contactedit.js",
  "js/widgets/play/encounterrenderer.js",
  "js/widgets/play/foundationview.js",
  "js/widgets/play/jobspage.js",
  "js/widgets/play/pagejoueurs.js",
  "js/widgets/play/piecepanel.js",
  "js/widgets/play/repetitionbloc.js",
  "js/widgets/play/runpage.js",
  "js/widgets/play/runrenderer.js",
  "js/widgets/play/scenemarge.js",
  "js/widgets/play/serverrenderer.js",
  "js/widgets/play/spectatorview.js",
  "js/widgets/play/summonpanel.js",
  "js/widgets/play/toposedit.js",
  "js/widgets/play/trameblocs.js",
  "js/widgets/tour/nudge.js",
  "js/widgets/tour/onboarding.js",
  "js/widgets/tour/tour.js",
  "js/widgets/tour/toursteps.js",
];
/* <<< généré */

const PREFIXE = "shadowherds-app-";
const CACHE = PREFIXE + EMPREINTE;
const PAGE = "index.html";
const ATTENTE_PAGE = 4000; // ms : au-delà, un réseau qui rame vaut une absence

const url = (chemin) => new URL(chemin, self.registration.scope).href;
const CONNUS = new Set(FICHIERS.map(url));
// Pages ouvertes depuis le cache. Doublé d'une marque DANS le cache : le
// navigateur peut arrêter ce script et perdre l'ensemble, pas la page.
const horsLigne = new Set();
const marque = (id) => url("__hors-ligne__/" + id);

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const reste = [...FICHIERS];
      const lot = async () => {
        for (let f = reste.pop(); f; f = reste.pop()) {
          const r = await fetch(url(f), { cache: "reload" });
          if (!r.ok) throw new Error(`${f} : ${r.status}`);
          await cache.put(url(f), r);
        }
      };
      try {
        await Promise.all(Array.from({ length: 8 }, lot));
      } catch (err) {
        reste.length = 0;
        await caches.delete(CACHE); // tout ou rien : jamais une copie à trous
        throw err;
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const nom of await caches.keys())
        if (nom.startsWith(PREFIXE) && nom !== CACHE) await caches.delete(nom);
      await self.clients.claim();
      for (const c of await self.clients.matchAll()) c.postMessage({ type: "sh-pret", app: APP });
    })(),
  );
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "sh-etat" && e.source) e.source.postMessage({ type: "sh-pret", app: APP });
});

/* Un hébergeur débordé refuse quelques fichiers (429) : un seul module manquant
   et l'app ne démarre pas. C'est une panne de réseau comme une autre. */
const refuse = (r) => r.status === 429 || r.status >= 500;

async function depuisCache(cle) {
  // Pas `caches.open` : il RECRÉERAIT une copie vide que l'utilisateur a retirée.
  return caches.match(cle, { cacheName: CACHE });
}

async function page(e) {
  const abandon = new AbortController();
  const minuteur = setTimeout(() => abandon.abort(), ATTENTE_PAGE);
  try {
    // `no-cache` : on veut une réponse du RÉSEAU. La page gardée quelques minutes
    // par le navigateur ferait passer une absence pour une présence, et le reste
    // viendrait moitié de lui, moitié d'ici.
    const r = await fetch(e.request.url, { cache: "no-cache", signal: abandon.signal });
    if (!refuse(r)) return r;
    throw new Error("serveur indisponible");
  } catch (err) {
    const copie = await depuisCache(url(PAGE));
    if (!copie) throw err;
    const id = e.resultingClientId;
    if (id) {
      horsLigne.add(id);
      const cache = await caches.open(CACHE);
      await cache.put(marque(id), new Response(""));
    }
    return copie;
  } finally {
    clearTimeout(minuteur);
  }
}

async function fichier(e, cle) {
  const id = e.clientId;
  if (id && (horsLigne.has(id) || (await depuisCache(marque(id))))) {
    horsLigne.add(id);
    const copie = await depuisCache(cle);
    if (copie) return copie;
  }
  try {
    const r = await fetch(e.request);
    if (!refuse(r)) return r;
    return (await depuisCache(cle)) || r;
  } catch (err) {
    const copie = await depuisCache(cle);
    if (copie) return copie;
    throw err;
  }
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  u.search = "";
  u.hash = "";
  const estPage = u.href === self.registration.scope || u.href === url(PAGE);
  if (e.request.mode === "navigate") {
    if (estPage) e.respondWith(page(e));
    return;
  }
  // Seuls les fichiers de l'app ; tout le reste ignore ce script.
  if (CONNUS.has(u.href)) e.respondWith(fichier(e, u.href));
});
