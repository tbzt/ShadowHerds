/* ============================================================
   STORAGE — abstraction localStorage
   Toutes les clés sont préfixées par l'édition active.
   Aucune compatibilité avec les anciens repos SR5_PNJ / SR6_PNJ.
   ============================================================ */
'use strict';

// Import par URL relative simple — pas de specifier nu (import map jugée non
// fiable sur le vrai index.html, cf. plan §10) ni de ?v= (cache géré par les
// en-têtes HTTP de GitHub Pages, pas par un bump manuel).
import { Debug } from "./debug.js";

export const Storage = {
  _edition: 'none',
  _observers: [],

  init(edition) {
    this._edition = edition;
  },

  /** Observe les écritures persistées (clé complète en argument). Générique :
      Storage ignore le sens des clés ; c'est à l'abonné (ex. Sync) de filtrer
      celles qui l'intéressent. N'émet PAS pour les préférences globales. */
  subscribe(cb) {
    if (typeof cb === 'function') this._observers.push(cb);
  },

  _notify(fullKey) {
    for (const cb of this._observers) {
      try { cb(fullKey); }
      catch (e) { Debug.warn("storage", "observateur échoué", { error: e }); }
    }
  },

  /** Un AUTRE onglet a écrit (l'événement natif `storage` ne se déclenche jamais
      dans celui qui écrit). Rend la clé courte et l'édition ("global" pour les
      préférences communes) ; `null` = tout a été vidé. */
  ecouterAilleurs(cb) {
    window.addEventListener("storage", (e) => {
      if (e.key === null) return cb(null, null);
      const m = e.key.match(/^sr_pnj_v2_([^_]+)_(.+)$/);
      if (m) cb(m[2], m[1]);
    });
  },

  /** Une marque courte par clé de l'édition, pour voir au retour sur l'onglet
      si quelque chose a changé sans qu'on ait été prévenu. */
  empreintes(edition = this._edition) {
    const out = new Map();
    for (const key of this.getKeysForEdition(edition)) {
      const t = localStorage.getItem(this._keyForEdition(edition, key)) || "";
      let h = t.length;
      for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0;
      out.set(key, h);
    }
    return out;
  },

  /* ---- D8 (leg « erreur ») ----
     Mesuré : 40 sites appellent set()/setForEdition()/setGlobal() dans
     tout le projet, AUCUN ne vérifie le booléen renvoyé — un échec
     d'écriture (quota localStorage dépassé, cas réel avec les portraits
     en base64) restait signalé au SEUL Debug.warn (console), donc
     invisible pour le MJ : sa fiche croit être sauvegardée, elle ne l'est
     pas. Centralisé ici plutôt que sur 40 sites : Storage est le seul
     entonnoir par lequel TOUTE écriture passe. `_writeFailNotified` évite
     un toast à chaque frappe si l'échec persiste (ex. autosave d'un champ
     note) — un seul avertissement tant qu'aucune écriture n'a réussi
     depuis ; il se réarme dès qu'un set() aboutit. */
  _writeFailNotified: false,

  _notifyWriteFailure(e) {
    if (this._writeFailNotified) return;
    this._writeFailNotified = true;
    const quota = !!e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014);
    if (typeof toast === "function") {
      toast(
        quota
          ? "Stockage plein : cette modification n'est PAS enregistrée. Libérez de la place (ex. supprimer des portraits) ou exportez une sauvegarde."
          : "Échec d'enregistrement : cette modification n'est PAS enregistrée localement.",
        "danger",
        6000,
      );
    }
  },

  _key(key) {
    return `sr_pnj_v2_${this._edition}_${key}`;
  },

  _keyForEdition(edition, key) {
    return `sr_pnj_v2_${edition}_${key}`;
  },

  _globalKey(key) {
    return `sr_pnj_v2_global_${key}`;
  },

  /** Préférences globales, communes à toutes les éditions (UI, dés...). */
  getGlobal(key, fallback = null) {
    try {
      const raw = localStorage.getItem(this._globalKey(key));
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      Debug.warn("storage", "lecture globale échouée", { key, error: e });
      return fallback;
    }
  },

  setGlobal(key, value) {
    try {
      localStorage.setItem(this._globalKey(key), JSON.stringify(value));
      Debug.log("storage", "setGlobal", { key });
      this._writeFailNotified = false;
      return true;
    } catch (e) {
      Debug.warn("storage", "écriture globale échouée", { key, error: e });
      this._notifyWriteFailure(e);
      return false;
    }
  },

  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(this._key(key));
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      Debug.warn("storage", "lecture échouée", { key, error: e });
      return fallback;
    }
  },

  /** Le texte tel qu'enregistré, sans le décoder : comparer deux textes coûte
      mille fois moins que relire une grosse clé. `null` si absente. */
  brut(key) {
    try {
      return localStorage.getItem(this._key(key));
    } catch {
      return null;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(this._key(key), JSON.stringify(value));
      Debug.log("storage", "set", { key });
      this._notify(this._key(key));
      this._writeFailNotified = false;
      return true;
    } catch (e) {
      Debug.warn("storage", "écriture échouée", { key, error: e });
      this._notifyWriteFailure(e);
      return false;
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(this._key(key));
      Debug.log("storage", "remove", { key });
    } catch { /* noop */ }
  },

  getFromEdition(edition, key, fallback = null) {
    try {
      const raw = localStorage.getItem(this._keyForEdition(edition, key));
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      Debug.warn("storage", "lecture d'édition échouée", { edition, key, error: e });
      return fallback;
    }
  },

  setForEdition(edition, key, value) {
    try {
      localStorage.setItem(this._keyForEdition(edition, key), JSON.stringify(value));
      Debug.log("storage", "setForEdition", { edition, key });
      this._notify(this._keyForEdition(edition, key));
      this._writeFailNotified = false;
      return true;
    } catch (e) {
      Debug.warn("storage", "écriture d'édition échouée", { edition, key, error: e });
      this._notifyWriteFailure(e);
      return false;
    }
  },

  getKeysForEdition(edition) {
    const prefix = `sr_pnj_v2_${edition}_`;
    return Object.keys(localStorage)
      .filter(k => k.startsWith(prefix))
      .map(k => k.slice(prefix.length));
  },

  listEditions() {
    const editionsSet = new Set();
    const prefix = 'sr_pnj_v2_';
    Object.keys(localStorage)
      .filter(k => k.startsWith(prefix))
      .forEach(k => {
        const afterPrefix = k.slice(prefix.length);
        const editionEndIdx = afterPrefix.indexOf('_');
        if (editionEndIdx > 0) {
          editionsSet.add(afterPrefix.slice(0, editionEndIdx));
        }
      });
    return Array.from(editionsSet);
  },

  /** Efface toutes les données de l'édition courante */
  clearEdition() {
    const prefix = `sr_pnj_v2_${this._edition}_`;
    const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix));
    keys.forEach(k => localStorage.removeItem(k));
    Debug.warn("storage", "clearEdition", { edition: this._edition, removed: keys.length });
  },

  /** Efface toutes les données de toutes les éditions */
  clearAll() {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('sr_pnj_v2_'));
    keys.forEach(k => localStorage.removeItem(k));
    Debug.warn("storage", "clearAll", { removed: keys.length });
  },

  /** Dernière version de schéma connue. Incrémenter à chaque nouvelle entrée
      ajoutée à `_MIGRATIONS`. Publique (contrairement à `_MIGRATIONS`) : les
      paquets exportés (`Backup`) la tamponnent pour savoir, à l'import, s'ils
      ont besoin d'être migrés. Voir CONTRIBUTING.md § Versionner les schémas. */
  SCHEMA_VERSION: 13,

  /** Chaîne de migrations de schéma, ordonnée par version croissante. Chaque
      `up()` mute le stockage brut qu'on lui passe : le vrai au démarrage, une
      boîte en mémoire pour un paquet importé (`migrerPaquet`). Il ne dépend pas
      de `_edition` et
      doit pouvoir être rejouée sans effet si son travail est déjà fait. */
  _MIGRATIONS: [
    {
      v: 1,
      /** L'ancien identifiant d'édition "anarchy" désignait Anarchy 2e.
          Depuis l'ajout d'Anarchy 1re il devient "anarchy2". Renomme les clés
          `sr_pnj_v2_anarchy_*` → `sr_pnj_v2_anarchy2_*` et réécrit les champs
          `"edition":"anarchy"` dans les valeurs (PNJ, contacts, véhicules,
          esprits liés). */
      up(localStorage) {
        const oldPrefix = 'sr_pnj_v2_anarchy_';
        const oldKeys = Object.keys(localStorage).filter(k => k.startsWith(oldPrefix));
        oldKeys.forEach(k => {
          const newKey = 'sr_pnj_v2_anarchy2_' + k.slice(oldPrefix.length);
          let raw = localStorage.getItem(k);
          if (raw !== null) {
            raw = raw.split('"edition":"anarchy"').join('"edition":"anarchy2"');
            localStorage.setItem(newKey, raw);
          }
          localStorage.removeItem(k);
        });
        if (oldKeys.length)
          Debug.warn("storage", "migration v1 (anarchyId)", { migrated: oldKeys.length });
      },
    },
    {
      v: 2,
      /** L'état de tour (Encounter) n'était pas versionné et portait des
          champs ajoutés après coup (pass, serverId) que `load()` complétait
          à la volée à chaque lecture. On tamponne `v:1` (version de la FORME
          d'un `encounter_current` — distincte de ce `schemaVersion` global,
          qui versionne la chaîne de migrations elle-même) sur les scènes
          persistées avant l'ajout du versionnage, avec les mêmes défauts que
          l'ancien rétro-compat. Une scène déjà tamponnée est ignorée. */
      up(localStorage) {
        const suffix = '_encounter_current';
        const keys = Object.keys(localStorage).filter(
          (k) => k.startsWith('sr_pnj_v2_') && k.endsWith(suffix)
        );
        let migrated = 0;
        keys.forEach((k) => {
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let data;
          try { data = JSON.parse(raw); }
          catch { return; }
          if (data.v != null) return;
          data.v = 1;
          if (data.pass == null) data.pass = 1;
          if (data.serverId === undefined) data.serverId = null;
          localStorage.setItem(k, JSON.stringify(data));
          migrated++;
        });
        if (migrated)
          Debug.warn("storage", "migration v2 (encounterVersion)", { migrated });
      },
    },
    {
      v: 3,
      /** Les notes de contact passent du champ scalaire `notes` (textarea
          unique, écrasée) au journal de fiche daté `journal = [{ts, text}]`,
          commun aux PNJ (UI.addJournalEntry). Chaque contact portant une note
          non vide la voit convertie en une première entrée datée du jour de la
          migration (la note d'origine n'était pas horodatée), puis `notes` est
          vidée. Idempotent : garde sur `notes` non vide + absence de `journal`,
          donc rejouable sans effet une fois la conversion faite. */
      up(localStorage) {
        const suffix = '_contacts_all';
        const keys = Object.keys(localStorage).filter(
          (k) => k.startsWith('sr_pnj_v2_') && k.endsWith(suffix)
        );
        let migrated = 0;
        keys.forEach((k) => {
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let list;
          try { list = JSON.parse(raw); }
          catch { return; }
          if (!Array.isArray(list)) return;
          let changed = false;
          const now = Date.now();
          for (const c of list) {
            if (c && typeof c.notes === 'string' && c.notes.trim() && !Array.isArray(c.journal)) {
              c.journal = [{ ts: now, text: c.notes.trim() }];
              c.notes = '';
              changed = true;
              migrated++;
            }
          }
          if (changed) localStorage.setItem(k, JSON.stringify(list));
        });
        if (migrated)
          Debug.warn("storage", "migration v3 (contactNotesToJournal)", { migrated });
      },
    },
    {
      v: 4,
      /** Un decker ne portait son cyberdeck
          qu'en texte libre dans son équipement/ses atouts ("Cyberdeck
          (Attaque 4, Firewall 4)", "Cyberdeck Shiawase Cyber-5 (Att 8, FW 7,
          DP 5)", "Cyberdeck Erika MCD-1 (Firewall 1, …, relance 1 échec)").
          Structure `pnj.cyberdeck` à partir de la première ligne "Cyberdeck…"
          trouvée dans equip/augs/edges (les 3 champs selon l'édition — cf.
          js/rules/bonusengine.js et js/editions/anarchy*.js), SANS retirer la
          ligne d'origine de sa liste (gardée intacte + copiée telle quelle
          dans cyberdeck.legacyText — garde-fou si le parsing est imparfait).
          Parseur autonome (pas de dépendance à Cyberdeck/App.editionModule :
          les migrations mutent le JSON brut, cf. commentaire de _MIGRATIONS,
          et tous les modules d'édition ne sont pas chargés au moment où les
          migrations tournent). Idempotent : ignore les PNJ qui ont déjà un
          `cyberdeck`. */
      up(localStorage) {
        const suffixes = ["_shadows_all", "_characters_all", "_gen_pool"];
        const keys = Object.keys(localStorage).filter(
          (k) => k.startsWith("sr_pnj_v2_") && suffixes.some((s) => k.endsWith(s)),
        );
        const numFrom = (str, re) => {
          const m = str.match(re);
          return m ? parseInt(m[1], 10) : 0;
        };
        const parseDeck = (str) => {
          const nameMatch = str.match(/^Cyberdeck\s+([^(]+?)\s*\(/i);
          return {
            name: nameMatch ? nameMatch[1].trim() : "",
            attrs: {
              attack: numFrom(str, /(?:attaque|att)\s*[:\s]?\s*(\d+)/i),
              sleaze: numFrom(str, /(?:corruption|corr|sleaze)\s*[:\s]?\s*(\d+)/i),
              dataProcessing: numFrom(str, /(?:traitement de donn[ée]es|tdd|dp)\s*[:\s]?\s*(\d+)/i),
              firewall: numFrom(str, /(?:firewall|fw)\s*[:\s]?\s*(\d+)/i),
            },
            programs: [],
            reroll: numFrom(str, /relance\s+(?:de\s+)?(\d+)\s+[ée]chec/i),
            biofeedbackFilter: /biofeedback/i.test(str),
            filled: 0,
            legacyText: str,
          };
        };
        let migrated = 0;
        keys.forEach((k) => {
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let list;
          try { list = JSON.parse(raw); }
          catch { return; }
          if (!Array.isArray(list)) return;
          let changed = false;
          for (const pnj of list) {
            if (!pnj || pnj.cyberdeck) continue;
            const pools = [...(pnj.equip || []), ...(pnj.augs || []), ...(pnj.edges || [])];
            const found = pools.find((s) => typeof s === "string" && /cyberdeck/i.test(s));
            if (!found) continue;
            pnj.cyberdeck = parseDeck(found);
            changed = true;
            migrated++;
          }
          if (changed) localStorage.setItem(k, JSON.stringify(list));
        });
        if (migrated)
          Debug.warn("storage", "migration v4 (cyberdeckStructure)", { migrated });
      },
    },
    {
      v: 5,
      /** R0 (PLAN_RANGER_LA_RUN.md) : une run rangée dans un dossier n'était
          reliée que par `dossierName` (nom), fragile au renommage — un
          dossier renommé cassait le lien affiché par la carte de run et le
          bandeau du Hub. Résout chaque `run.dossierName` vers l'`id` du
          dossier de même nom (même édition) et écrit `dossierId`. Garde
          `dossierName` intact (secours d'affichage 1 release). Idempotent :
          ignore les runs qui ont déjà un `dossierId`. */
      up(localStorage) {
        const suffix = "_gen_runs";
        const keys = Object.keys(localStorage).filter(
          (k) => k.startsWith("sr_pnj_v2_") && k.endsWith(suffix),
        );
        let migrated = 0;
        keys.forEach((k) => {
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let runs;
          try { runs = JSON.parse(raw); }
          catch { return; }
          if (!Array.isArray(runs) || !runs.length) return;
          const editionPrefix = k.slice(0, -suffix.length); // "sr_pnj_v2_<edition>"
          const dossiersRaw = localStorage.getItem(`${editionPrefix}_dossiers`);
          let dossiers = [];
          if (dossiersRaw !== null) {
            try { dossiers = JSON.parse(dossiersRaw); }
            catch { dossiers = []; }
          }
          if (!Array.isArray(dossiers) || !dossiers.length) return;
          const idByName = new Map(dossiers.map((d) => [d.name, d.id]));
          let changed = false;
          for (const run of runs) {
            if (!run || run.dossierId || !run.dossierName) continue;
            const id = idByName.get(run.dossierName);
            if (id) {
              run.dossierId = id;
              changed = true;
              migrated++;
            }
          }
          if (changed) localStorage.setItem(k, JSON.stringify(runs));
        });
        if (migrated)
          Debug.warn("storage", "migration v5 (runDossierId)", { migrated });
      },
    },
    {
      v: 6,
      /** Refonte du modèle d'acteur (PLANS/PLAN_REFONTE_ACTEUR.md, V2) : chaque
          attribut plat `attrs.FOR = 5` devient un Trait `{base:5, mods:[],
          total:5}` porteur de provenance (les mods étiquetés viendront de
          BonusEngine à la (re)génération). Reboot assumé (sole user) : la base
          d'un PNJ migré = son ancien total (bonus déjà cuits, non ré-itemisés) ;
          les mods se re-peuplent au prochain recalc/regénération. Migration
          autonome (mute le JSON brut, sans dépendre d'Actor — cf. _MIGRATIONS).
          Idempotent : ignore un attribut déjà objet. Couvre PNJ, PJ, pool de
          génération ET esprits/créatures sauvegardés (mêmes collections). */
      up(localStorage) {
        const suffixes = ["_shadows_all", "_characters_all", "_gen_pool"];
        const keys = Object.keys(localStorage).filter(
          (k) => k.startsWith("sr_pnj_v2_") && suffixes.some((s) => k.endsWith(s)),
        );
        let migrated = 0;
        keys.forEach((k) => {
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let list;
          try { list = JSON.parse(raw); }
          catch { return; }
          if (!Array.isArray(list)) return;
          let changed = false;
          for (const pnj of list) {
            if (!pnj || !pnj.attrs || typeof pnj.attrs !== "object") continue;
            for (const key of Object.keys(pnj.attrs)) {
              const v = pnj.attrs[key];
              if (typeof v === "number") {
                pnj.attrs[key] = { base: v, mods: [], total: v };
                changed = true;
                migrated++;
              }
            }
          }
          if (changed) localStorage.setItem(k, JSON.stringify(list));
        });
        if (migrated)
          Debug.warn("storage", "migration v6 (attrTraits)", { migrated });
      },
    },
    {
      v: 7,
      /** La scène gagne un ensemble de moteurs actifs `motors: []`
          (extensible, pas un `type` figé), préalable à l'intrusion en scène
          et à la scène Matrice seule. Une scène déjà persistée sans ce champ
          tourne forcément en
          combat classique : backfill `motors: ["combat"]` + `v: 2` (forme
          locale `Encounter._V`, distincte de ce schemaVersion global — cf.
          migration v2). Idempotente : ignore les scènes déjà à `v >= 2`. */
      up(localStorage) {
        const suffix = '_encounter_current';
        const keys = Object.keys(localStorage).filter(
          (k) => k.startsWith('sr_pnj_v2_') && k.endsWith(suffix)
        );
        let migrated = 0;
        keys.forEach((k) => {
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let data;
          try { data = JSON.parse(raw); }
          catch { return; }
          if (data.v >= 2) return;
          data.v = 2;
          if (!Array.isArray(data.motors)) data.motors = ["combat"];
          localStorage.setItem(k, JSON.stringify(data));
          migrated++;
        });
        if (migrated)
          Debug.warn("storage", "migration v7 (sceneMotors)", { migrated });
      },
    },
    {
      v: 8,
      /** L'état vivant d'intrusion quitte `srv.intrusion` (Actif, un seul
          serveur affiché à
          la fois) pour la scène : `state.matrix{serverId → intrusion}`, qui
          admet PLUSIEURS serveurs actifs en parallèle. Un serveur dont
          l'intrusion n'a jamais bougé (toujours à l'état neuf) n'a rien à
          préserver — seuls les serveurs avec une progression réelle sont
          déplacés dans la scène de LEUR édition ; `intrusion` est ensuite
          retiré du serveur (redevenu une pure définition). Idempotente :
          ignore les scènes déjà à `v >= 3` et les serveurs sans `intrusion`. */
      up(localStorage) {
        const srvSuffix = "_servers_all";
        const srvKeys = Object.keys(localStorage).filter(
          (k) => k.startsWith("sr_pnj_v2_") && k.endsWith(srvSuffix)
        );
        const isPristine = (i) =>
          !i.open && !i.alerted && !i.turn &&
          !(i.ics && Object.keys(i.ics).length) &&
          !i.marks && !i.ss && !(i.ssLog && i.ssLog.length) &&
          !i.illUser && !i.illAdmin && !i.access && !i.minor && !i.critical && !i.converged;
        let migrated = 0;
        srvKeys.forEach((k) => {
          const editionPrefix = k.slice(0, -srvSuffix.length); // "sr_pnj_v2_<edition>"
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let servers;
          try { servers = JSON.parse(raw); }
          catch { return; }
          if (!Array.isArray(servers)) return;
          const toMove = [];
          let changed = false;
          servers.forEach((srv) => {
            if (!srv || !srv.intrusion) return;
            if (!isPristine(srv.intrusion)) toMove.push([srv.id, srv.intrusion]);
            delete srv.intrusion;
            changed = true;
          });
          if (changed) localStorage.setItem(k, JSON.stringify(servers));
          if (!toMove.length) return;
          const sceneKey = `${editionPrefix}_encounter_current`;
          const sceneRaw = localStorage.getItem(sceneKey);
          let scene;
          try { scene = sceneRaw !== null ? JSON.parse(sceneRaw) : null; }
          catch { scene = null; }
          // Pas de scène persistée dans cette édition (l'intrusion a pu être
          // touchée depuis la bibliothèque sans jamais ouvrir le tracker) :
          // en créer une, même forme que Encounter._empty() — sinon la
          // progression migrée n'aurait nulle part où vivre (perte silencieuse).
          if (!scene) {
            scene = {
              v: 3, round: 1, pass: 1, turnIndex: 0, combatants: [],
              serverId: null, noise: 0, focusId: null, motors: ["combat"], matrix: {},
            };
          } else if (scene.v >= 3) {
            return;
          } else {
            scene.v = 3;
            scene.matrix ||= {};
          }
          toMove.forEach(([id, intr]) => { scene.matrix[id] = intr; });
          localStorage.setItem(sceneKey, JSON.stringify(scene));
          migrated += toMove.length;
        });
        if (migrated)
          Debug.warn("storage", "migration v8 (intrusionToScene)", { migrated });
      },
    },
    {
      v: 9,
      /** Un technomancien (`special === "Technomancien"`, SR5/SR6) créé
          avant ce chantier n'a pas de `pnj.persona` — contrairement au
          cyberdeck (v4), il n'y a rien à parser depuis un texte libre : le
          persona incarné se calcule depuis les attributs mentaux + RES
          (js/rules/resonance.js), la seule structure à poser est la coquille
          vide `{ alloc: {} }` qui portera un jour la répartition SR6 choisie
          par le joueur. Idempotente : ignore les PNJ qui ont déjà un
          `persona`. */
      up(localStorage) {
        const suffixes = ["_shadows_all", "_characters_all", "_gen_pool"];
        const keys = Object.keys(localStorage).filter(
          (k) => k.startsWith("sr_pnj_v2_") && suffixes.some((s) => k.endsWith(s)),
        );
        let migrated = 0;
        keys.forEach((k) => {
          const raw = localStorage.getItem(k);
          if (raw === null) return;
          let list;
          try { list = JSON.parse(raw); }
          catch { return; }
          if (!Array.isArray(list)) return;
          let changed = false;
          for (const pnj of list) {
            if (!pnj || pnj.persona || pnj.special !== "Technomancien") continue;
            pnj.persona = { alloc: {} };
            changed = true;
            migrated++;
          }
          if (changed) localStorage.setItem(k, JSON.stringify(list));
        });
        if (migrated)
          Debug.warn("storage", "migration v9 (personaStructure)", { migrated });
      },
    },
    {
      v: 10,
      /** VIS-16 (1-bis) — l'appartenance dossier↔entité (`*_groups`) était keyée
          par NOM de dossier : fragile au renommage (casse silencieuse) et
          imposant l'unicité globale des noms. On re-key par ID de dossier ; le
          nom redevient un simple libellé (et deux scènes peuvent partager un
          nom). Déterministe : les noms sont uniques avant cette migration (chaque
          nom ↦ l'id de son nœud `Dossiers`). Le nœud « Favoris » réservé est
          mappé via son id ; s'il manque alors que des favoris existent, on le
          crée pour ne rien perdre. Idempotent : une clé déjà égale à un id de
          nœud n'est pas re-mappée ; une clé-nom sans nœud est laissée telle
          quelle (inerte, jamais supprimée). */
      up(localStorage) {
        const P = "sr_pnj_v2_";
        const FAV = "★ Favoris";
        const suffixes = ["shadows_groups", "contacts_groups", "servers_groups", "characters_groups"];
        const uid = () => "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        const mergeMembers = (a, b) => {
          const bb = Array.isArray(b) ? b : [];
          return Array.isArray(a) ? [...new Set([...a, ...bb])] : [...bb];
        };
        // Éditions concernées = segment entre le préfixe et un suffixe connu
        // (robuste aux noms d'édition contenant un underscore, ex. « anarchy2 »).
        const editions = new Set();
        for (const suf of suffixes) {
          const tail = "_" + suf;
          for (const k of Object.keys(localStorage))
            if (k.startsWith(P) && k.endsWith(tail))
              editions.add(k.slice(P.length, k.length - tail.length));
        }
        let migrated = 0;
        for (const ed of editions) {
          const dkey = P + ed + "_dossiers";
          let tree;
          try { tree = JSON.parse(localStorage.getItem(dkey) || "[]"); } catch { tree = []; }
          if (!Array.isArray(tree)) tree = [];
          const ids = new Set();
          const nameToId = {};
          for (const n of tree)
            if (n && n.id) { ids.add(n.id); if (n.name != null) nameToId[n.name] = n.id; }
          let treeChanged = false;
          const ensureFav = () => {
            if (nameToId[FAV]) return nameToId[FAV];
            const id = uid();
            tree.push({ id, name: FAV, parentId: null });
            nameToId[FAV] = id; ids.add(id); treeChanged = true;
            return id;
          };
          for (const suf of suffixes) {
            const gkey = P + ed + "_" + suf;
            const raw = localStorage.getItem(gkey);
            if (raw === null) continue;
            let groups;
            try { groups = JSON.parse(raw); } catch { continue; }
            if (!groups || typeof groups !== "object" || Array.isArray(groups)) continue;
            const next = {};
            let changed = false;
            for (const [key, members] of Object.entries(groups)) {
              if (ids.has(key)) { next[key] = mergeMembers(next[key], members); continue; }
              const id = nameToId[key] || (key === FAV ? ensureFav() : null);
              if (id) { next[id] = mergeMembers(next[id], members); changed = true; }
              else next[key] = mergeMembers(next[key], members); // orphelin réel : inerte
            }
            if (changed) { localStorage.setItem(gkey, JSON.stringify(next)); migrated++; }
          }
          if (treeChanged) localStorage.setItem(dkey, JSON.stringify(tree));
        }
        if (migrated) Debug.warn("storage", "migration v10 (groupsByDossierId)", { migrated });
      },
    },
    {
      v: 11,
      /** VIS-15 (B0) — l'arête PJ→contact (`pnj.contactLinks`, portée par
          l'entité dans `characters_all`/`shadows_all`/`gen_pool`) migre vers
          le registre d'arêtes unique `entity_relations` (par édition), en
          records `type:"contact"` (`from`=PJ, `to`=contact, `weight`=loyauté,
          `label`=relation). Après conversion, `contactLinks` est retiré de
          l'entité — plus deux foyers d'arêtes. Idempotent : dé-doublonne sur
          (from,to,type) contre les arêtes déjà présentes, et la suppression de
          `contactLinks` rend un second passage inerte. Mute le JSON brut (aucune
          dépendance à RelationsStore/_edition, cf. commentaire de _MIGRATIONS). */
      up(localStorage) {
        const P = "sr_pnj_v2_";
        const suffixes = ["_shadows_all", "_characters_all", "_gen_pool"];
        const uid = () => "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        const editions = new Set();
        for (const suf of suffixes)
          for (const k of Object.keys(localStorage))
            if (k.startsWith(P) && k.endsWith(suf))
              editions.add(k.slice(P.length, k.length - suf.length));
        let migrated = 0;
        for (const ed of editions) {
          const rkey = P + ed + "_entity_relations";
          let edges;
          try { edges = JSON.parse(localStorage.getItem(rkey) || "[]"); } catch { edges = []; }
          if (!Array.isArray(edges)) edges = [];
          const seen = new Set(
            edges.filter((e) => e && e.type === "contact").map((e) => e.from + "\u0000" + e.to),
          );
          let storeChanged = false;
          for (const suf of suffixes) {
            const kkey = P + ed + suf;
            const raw = localStorage.getItem(kkey);
            if (raw === null) continue;
            let list;
            try { list = JSON.parse(raw); } catch { continue; }
            if (!Array.isArray(list)) continue;
            let listChanged = false;
            for (const pnj of list) {
              if (!pnj || !Array.isArray(pnj.contactLinks)) continue;
              for (const link of pnj.contactLinks) {
                if (!link || !link.contactId) continue;
                const sig = pnj.id + "\u0000" + link.contactId;
                if (seen.has(sig)) continue;
                edges.push({
                  id: uid(), from: pnj.id, to: link.contactId, type: "contact",
                  weight: link.loyalty ?? null, label: link.relation || "",
                });
                seen.add(sig); storeChanged = true; migrated++;
              }
              delete pnj.contactLinks;
              listChanged = true;
            }
            if (listChanged) localStorage.setItem(kkey, JSON.stringify(list));
          }
          if (storeChanged) localStorage.setItem(rkey, JSON.stringify(edges));
        }
        if (migrated) Debug.warn("storage", "migration v11 (contactLinksToEdges)", { migrated });
      },
    },
    {
      v: 12,
      /** CODIR D10 (2026-09-04) — le réglage global `dicePrefs.preRollEdge`
          repasse de "pill" (défaut C-010) à "panel" : `setDicePrefs` écrit
          toutes les clés à chaque modification, donc un profil qui a touché
          n'importe quel réglage de dés porte "pill" en dur et le nouveau défaut
          ne l'atteindrait jamais. Un seul utilisateur, décision explicite :
          on bascule une fois. "off" est un choix (rien de proposé) : conservé.
          Mute le JSON brut de la clé globale, idempotent (un second passage ne
          trouve plus "pill"). */
      up(localStorage) {
        const key = "sr_pnj_v2_global_dicePrefs";
        const raw = localStorage.getItem(key);
        if (raw === null) return;
        let prefs;
        try { prefs = JSON.parse(raw); } catch { return; }
        if (!prefs || prefs.preRollEdge !== "pill") return;
        prefs.preRollEdge = "panel";
        localStorage.setItem(key, JSON.stringify(prefs));
        Debug.warn("storage", "migration v12 (preRollEdge pill→panel)");
      },
    },
    {
      v: 13,
      /** 1.221.0 : la fiche d'un PJ créé par l'assistant (SR5, SR6) porte
          `gear`, l'équipement STRUCTURÉ, dont `equip` est projeté
          (`creation.applyGear`). Forme ADDITIVE : un PJ sans `gear` reste en
          texte, rien à réécrire. Le numéro dit qu'un profil ou un export peut
          contenir des PJ à `gear` — une app restée à 12 refuse proprement un
          paquet tamponné 13 au lieu de l'ingérer sans le comprendre. */
      up() {},
    },
  ],

  /** Un profil qui a déjà des données mais pas encore de `schemaVersion` est
      un profil antérieur à VR1 : il doit rejouer les migrations depuis 0.
      Un profil réellement neuf (aucune clé) n'en a besoin d'aucune. */
  _hasLegacyData() {
    const schemaKey = this._globalKey("schemaVersion");
    return Object.keys(localStorage).some(
      (k) => k.startsWith('sr_pnj_v2_') && k !== schemaKey
    );
  },

  /** Point d'entrée unique des migrations, appelé une fois au boot avant tout
      accès applicatif. La version stockée n'avance qu'après un `up()` réussi,
      migration par migration : une erreur stoppe la chaîne sans faire sauter
      les paliers suivants (retentée au prochain boot). Voir CONTRIBUTING.md
      § Versionner les schémas. */
  runMigrations() {
    const stored = this.getGlobal("schemaVersion", null);
    const baseline = stored !== null
      ? stored
      : (this._hasLegacyData() ? 0 : this.SCHEMA_VERSION);
    const pending = this._MIGRATIONS
      .filter((m) => m.v > baseline)
      .sort((a, b) => a.v - b.v);
    if (!pending.length) {
      if (stored === null) this.setGlobal("schemaVersion", baseline);
      return;
    }
    for (const m of pending) {
      try {
        m.up.call(this, localStorage);
        this.setGlobal("schemaVersion", m.v);
      } catch (e) {
        Debug.warn("storage", "migration échouée", { v: m.v, error: e });
        return;
      }
    }
  },

  /** La même chaîne, pour un paquet importé (`{édition: {clé: valeur}}`) venu
      d'un schéma antérieur. Ne touche pas au vrai stockage. */
  migrerPaquet(data, depuis) {
    const pending = this._MIGRATIONS.filter((m) => m.v > depuis).sort((a, b) => a.v - b.v);
    if (!pending.length) return data;
    const boite = Object.create({
      getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; },
      setItem(k, v) { this[k] = String(v); },
      removeItem(k) { delete this[k]; },
    });
    for (const [ed, cles] of Object.entries(data))
      for (const [cle, v] of Object.entries(cles || {})) boite.setItem(this._keyForEdition(ed, cle), JSON.stringify(v));
    for (const m of pending) m.up.call(this, boite);
    const out = {};
    for (const k of Object.keys(boite)) {
      const m = k.match(/^sr_pnj_v2_([^_]+)_(.+)$/);
      if (m) (out[m[1]] ||= {})[m[2]] = JSON.parse(boite[k]);
    }
    return out;
  },
};

// Pont couche 1 (voir PLANS/PLAN_MODULES_ES.md) : accessible en global
// classique tant que les couches hautes n'ont pas basculé en `import`.
window.Storage = Storage;
