"use strict";

/* ============================================================
   BACKUP — export / import global des Ombres et Contacts

   Sauvegarde portable de toutes les éditions (SR5 + SR6 + Anarchy)
   dans un seul fichier JSON, incluant PNJ (Ombres portées) et
   Contacts, avec leurs groupes.

   - export()            → télécharge un .json daté
   - importFromFile(file)→ lit un fichier local
   - importFromUrl(url)  → récupère un fichier distant (NAS, http(s))
   - apply(data, mode)   → 'merge' (fusionne) ou 'replace' (écrase)

   Le format est versionné pour rester lisible à l'avenir. Les clés
   localStorage sous-jacentes ont la forme sr_pnj_v2_<edition>_<clé>.

   Contrat de l'enveloppe (format/version/schemaVersion/data), clés
   incluses et règle d'évolution figée : ARCHITECTURE.md § 6
   « Le paquet exporté (Backup) — contrat gelé ». `encounter_current` (la
   scène vivante) est incluse pour couvrir la reprise d'une scène en cours
   sur un autre appareil (ordinateur → téléphone) — voir la règle de
   fusion dédiée sur `_mergeEdition`, distincte des autres clés.
   ============================================================ */
import { Dialog } from "../widgets/kit/dialog.js";
import { Fusion } from "../rules/fusion.js";
import { FusionChoix } from "../widgets/kit/fusionchoix.js";
import { Notepad } from "../widgets/journal/notepad.js";
import { Play } from "./play.js";
import { Storage } from "../core/storage.js";
import { Sync } from "./sync.js";

const NOMS_EDITIONS = { sr5: "SR5", sr6: "SR6", anarchy1: "Anarchy 1", anarchy2: "Anarchy 2" };

export const Backup = {
  FORMAT: "shadowherds-backup",
  VERSION: 1,
  EDITIONS: ["sr5", "sr6", "anarchy2", "anarchy1"],
  KEYS: [
    // A4-bis.3b : les clés `<col>_groups` (appartenance de dossier) ne sont plus
    // synchronisées — l'appartenance est retirée (§4.1). Le casting vit dans
    // `dossiers` (convokes) et `entity_factions` (rosters), déjà couverts.
    "shadows_all",
    "characters_all",
    "contacts_all",
    "servers_all",
    "entity_relations", // VIS-15 B0 : registre d'arêtes (liens contact…) par édition
    "entity_factions", // Monde et Jeu A1 : rosters transverses (factions) par édition
    "dossiers", // arbre de dossiers (structure {id,name,parentId}) — CH sync
    "encounter_by_dossier", // R1 (Ranger la run) : rencontres rangées par dossier
    "notebooks", // R2 (Ranger la run) : carnets de notes par dossier
    "gen_runs", // runs générées, rattachées aux dossiers (RunGen)
    "scenarios", // trames scénaristiques (graphe de scènes + couches) par édition
    "campaign_projects", // projets et avis des factions, par campagne (ProjetStore)
    "campaign_events", // page de campagne : événements et « réglé » (ChronicleStore)
    "places", // lieux gardés dans Liens (PlaceStore)
    "encounter_current", // la scène VIVANTE (round/init/combattants) — reprise sur un autre appareil
  ],

  /* ---- Construction du paquet exportable ---- */
  build() {
    const data = {};
    for (const ed of this.EDITIONS) {
      const bucket = {};
      for (const key of this.KEYS) {
        const val = Storage.getFromEdition(ed, key, null);
        if (val !== null) bucket[key] = val;
      }
      if (Object.keys(bucket).length) data[ed] = bucket;
    }
    return {
      format: this.FORMAT,
      version: this.VERSION,
      schemaVersion: Storage.SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      app: "ShadowHerds",
      data,
    };
  },

  /** Statistiques lisibles d'un paquet (pour confirmation). Lit toujours le
      paquet migré (`_migrate`) : un vieux paquet non renommé (édition
      "anarchy") doit compter dans les bons totaux avant même d'être importé. */
  stats(pkg) {
    const out = { pnj: 0, contacts: 0, servers: 0, trames: 0, editions: [] };
    const data = this._migrate(pkg);
    for (const ed of this.EDITIONS) {
      const b = data[ed];
      if (!b) continue;
      const pnj = (b.shadows_all || []).length;
      const contacts = (b.contacts_all || []).length;
      const servers = (b.servers_all || []).length;
      const trames = (b.scenarios || []).length;
      if (pnj || contacts || servers || trames) {
        out.editions.push({ edition: ed, pnj, contacts, servers, trames });
        out.pnj += pnj;
        out.contacts += contacts;
        out.servers += servers;
        out.trames += trames;
      }
    }
    return out;
  },

  /* ---- Export : téléchargement d'un .json ---- */
  export() {
    const pkg = this.build();
    const s = this.stats(pkg);
    if (s.pnj === 0 && s.contacts === 0 && s.servers === 0 && s.trames === 0) {
      toast("Rien à exporter pour le moment.", "info");
      return;
    }
    const json = JSON.stringify(pkg, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `shadowherds-sauvegarde-${date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Export : ${s.pnj} PNJ, ${s.contacts} contacts, ${s.servers} serveurs, ${s.trames} trames.`);
    // Alimente le rappel de sauvegarde : même horodatage que la synchro.
    if (typeof Sync !== "undefined" && Sync.noteLocalSave) Sync.noteLocalSave();
    // Alimente aussi le rappel d'archive téléchargée (#47), distinct : un
    // sync cloud ne doit pas faire taire le besoin d'archive locale.
    if (typeof Sync !== "undefined" && Sync.noteLocalExport) Sync.noteLocalExport();
  },

  /* ---- Validation d'un paquet importé ---- */
  validate(pkg) {
    if (!pkg || typeof pkg !== "object") return "Fichier illisible.";
    if (pkg.format && pkg.format !== this.FORMAT)
      return "Ce fichier n'est pas une sauvegarde ShadowHerds.";
    if (!pkg.data || typeof pkg.data !== "object")
      return "Sauvegarde sans données exploitables.";
    // Un paquet sans schemaVersion est antérieur à ce champ (donc plus ancien
    // que le schéma courant) : `undefined > SCHEMA_VERSION` vaut toujours
    // faux, il n'est jamais refusé ici — seulement migré par `_migrate`.
    if (pkg.schemaVersion > Storage.SCHEMA_VERSION)
      return "Cette sauvegarde vient d'une version plus récente de ShadowHerds. Mettez à jour l'application avant de l'importer.";
    return null; // ok
  },

  /** Aligne le `data` d'un paquet importé sur le schéma courant. Un paquet
      déjà à jour (export du jour) traverse cette fonction sans modification.
      Ne touche jamais `localStorage` : ne transforme que l'objet en mémoire,
      avant `apply`/`stats`. Mise à jour au fil de l'eau, en miroir de
      `Storage._MIGRATIONS` : seules les migrations qui affectent la FORME
      d'un paquet Backup (les clés listées dans `KEYS`) ont besoin d'une
      contrepartie ici — appelant garanti d'avoir déjà passé `validate`. */
  _migrate(pkg) {
    const from = pkg.schemaVersion || 0;
    let data = pkg.data;
    if (from < 1) data = this._migrateAnarchyBucket(data);
    return data;
  },

  /** Contrepartie, pour un paquet importé, de la migration v:1 de Storage
      (édition "anarchy" renommée "anarchy2"). Un éventuel bucket "anarchy2"
      déjà présent dans le paquet garde la priorité sur les clés migrées. */
  _migrateAnarchyBucket(data) {
    if (!data.anarchy) return data;
    const { anarchy, ...rest } = data;
    const renamed = JSON.parse(
      JSON.stringify(anarchy).split('"edition":"anarchy"').join('"edition":"anarchy2"')
    );
    rest.anarchy2 = { ...renamed, ...(rest.anarchy2 || {}) };
    return rest;
  },

  /* ---- Import : depuis un fichier local ---- */
  importFromFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("Aucun fichier."));
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const pkg = JSON.parse(reader.result);
          resolve(pkg);
        } catch {
          reject(new Error("Le fichier n'est pas un JSON valide."));
        }
      };
      reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
      reader.readAsText(file);
    });
  },

  /* ---- Import : depuis une URL (NAS, http(s)) ---- */
  async importFromUrl(url) {
    if (!url || !/^https?:\/\//i.test(url)) {
      throw new Error("URL invalide (doit commencer par http:// ou https://).");
    }
    let resp;
    try {
      resp = await fetch(url, { mode: "cors", cache: "no-store" });
    } catch (e) {
      // Souvent un blocage CORS : le serveur (NAS) doit autoriser l'origine.
      throw new Error(
        "Récupération impossible. Vérifiez l'URL et que le serveur autorise l'accès distant (CORS).",
      );
    }
    if (!resp.ok) {
      throw new Error(`Le serveur a répondu ${resp.status}.`);
    }
    let pkg;
    try {
      pkg = await resp.json();
    } catch {
      throw new Error("La réponse n'est pas un JSON valide.");
    }
    return pkg;
  },

  /* ---- Application d'un paquet validé ----
     mode 'replace' : écrase intégralement les données existantes
     mode 'merge'   : réunit les deux (passer par `fusionner`, qui fait trancher)
  ---- */
  apply(pkg, mode = "merge", { silent = false, choix = {} } = {}) {
    const err = this.validate(pkg);
    if (err) {
      if (!silent) toast(err);
      return false;
    }
    const data = this._migrate(pkg);

    for (const ed of this.EDITIONS) {
      const incoming = data[ed];
      if (!incoming) continue;

      if (mode === "replace") {
        for (const key of this.KEYS) {
          if (incoming[key] !== undefined) {
            this._writeRaw(ed, key, incoming[key]);
          }
        }
      } else {
        this._mergeEdition(ed, incoming, choix[ed]);
      }
    }

    // Recharger les modules en mémoire pour l'édition courante
    this._reloadActive();
    if (!silent) {
      const s = this.stats(pkg);
      toast(
        `Import ${mode === "replace" ? "(remplacement)" : "(fusion)"} : ${s.pnj} PNJ, ${s.contacts} contacts, ${s.servers} serveurs, ${s.trames} trames.`,
      );
    }
    return true;
  },

  _writeRaw(edition, key, value) {
    Storage.setForEdition(edition, key, value);
  },

  _readRaw(edition, key, fallback) {
    return Storage.getFromEdition(edition, key, fallback);
  },

  /** Le contenu local d'une édition, à la forme d'un paquet. */
  _local(edition) {
    return Object.fromEntries(this.KEYS.map((k) => [k, this._readRaw(edition, k, null)]).filter(([, v]) => v !== null));
  },
  /** Réunit les deux versions (`Fusion`) ; `choix` = les écarts où l'autre
      l'emporte. Ce qui n'existe que d'un côté est toujours gardé. */
  _mergeEdition(edition, incoming, choix) {
    for (const [key, value] of Object.entries(Fusion.unir(this._local(edition), incoming, choix))) this._writeRaw(edition, key, value);
  },

  /** Fusionne en faisant trancher ce qui a changé des deux côtés. Rend `false`
      si le paquet est refusé ou si le meneur ferme : rien n'est alors écrit. */
  async fusionner(pkg, opts = {}) {
    const err = this.validate(pkg);
    if (err) {
      toast(err);
      return false;
    }
    const data = this._migrate(pkg);
    const eds = this.EDITIONS.filter((ed) => data[ed]);
    const lignes = eds.flatMap((ed) => Fusion.ecarts(this._local(ed), data[ed]).map((e) => ({ ...e, ed })));
    const plusieurs = new Set(lignes.map((l) => l.ed)).size > 1;
    const autres = lignes.length
      ? await FusionChoix.demander(lignes.map((l) => ({ ...l, edition: plusieurs ? NOMS_EDITIONS[l.ed] : "" })))
      : [];
    if (!autres) return false;
    const choix = {};
    for (const l of autres) (choix[l.ed] ||= new Set()).add(Fusion.cleEcart(l));
    return this.apply(pkg, "merge", { ...opts, choix });
  },

  /** Recharge les collections en mémoire pour refléter l'import/la synchro. */
  _reloadActive() {
    if (Shadows.load) {
      Shadows.load();
      if (Shadows.render) Shadows.render();
    }
    if (typeof Characters !== "undefined" && Characters.load) {
      Characters.load();
      if (Characters.render) Characters.render();
    }
    if (ContactsBook.load) {
      ContactsBook.load();
      if (ContactsBook.render) ContactsBook.render();
    }
    if (Servers.load) {
      Servers.load();
      if (Servers.render) Servers.render();
    }
    // Registre d'arêtes (liens contact…) : recharger la vérité fusionnée.
    if (typeof RelationsStore !== "undefined" && RelationsStore.load) RelationsStore.load();
    // Rosters transverses (factions) : oubliés jusqu'ici — laissaient les
    // poches de faction d'une édition importée/atomisée affichées en RAM.
    if (typeof FactionStore !== "undefined" && FactionStore.load) FactionStore.load();
    // Trames scénaristiques (graphe de scènes) : même oubli.
    if (typeof ScenarioStore !== "undefined" && ScenarioStore.load) ScenarioStore.load();
    // Scène vivante (round/init/combattants) : sinon un combat en cours
    // survit en mémoire à une remise à zéro de l'édition.
    if (typeof Encounter !== "undefined" && Encounter.load) {
      Encounter.load();
      if (Encounter.render) Encounter.render();
    }
    // Pool de génération, éphémère (pas dans Backup.KEYS) mais doit suivre :
    // une remise à zéro ne doit pas laisser des PNJ générés en attente.
    if (typeof Gen !== "undefined") Gen.vider();
    // Dossiers (arbre de dossiers) : recharger la structure + rafraîchir la barre.
    if (typeof Dossiers !== "undefined" && Dossiers.load) Dossiers.load();
    if (typeof DossierBar !== "undefined" && DossierBar.refresh) DossierBar.refresh();
    Notepad.relire(); // un carnet ouvert suit l'import
    Play.render(); // la page de campagne aussi
  },

  /* ========================================================
     UI — petite boîte de dialogue d'import
     ======================================================== */
  openImportDialog() {
    this._ensureDialog();
    const d = document.getElementById("backup-dialog");
    d.removeAttribute("hidden");
    void d.offsetWidth;
    d.classList.add("show");
    // reset état
    document.getElementById("backup-url").value = "";
    this._pending = null;
    this._setStage("choose");
  },

  _closeDialog() {
    const d = document.getElementById("backup-dialog");
    if (!d) return;
    d.classList.remove("show");
    clearTimeout(d._t);
    d._t = setTimeout(() => d.setAttribute("hidden", ""), 200);
  },

  _ensureDialog() {
    if (document.getElementById("backup-dialog")) return;
    const d = document.createElement("div");
    d.id = "backup-dialog";
    d.className = "backup-overlay";
    d.setAttribute("hidden", "");
    d.innerHTML = `
      <div class="stack backup-panel" role="dialog" aria-label="Importer une sauvegarde">
        <div class="backup-head">
          <span class="backup-title">Importer une sauvegarde</span>
          <button class="backup-close" id="backup-close" aria-label="Fermer">✕</button>
        </div>

        <div class="stack backup-stage" data-stage="choose">
          <p class="backup-hint">Depuis un fichier local, ou une URL (NAS, serveur).</p>
          <button class="btn-primary backup-full" id="backup-pick-file">Choisir un fichier…</button>
          <input type="file" id="backup-file-input" accept=".json,application/json" hidden>
          <div class="backup-or">ou</div>
          <div class="cluster backup-url-row">
            <input type="text" id="backup-url" placeholder="https://mon-nas.local/pnj.json">
            <button class="btn-secondary" id="backup-fetch-url">Charger</button>
          </div>
        </div>

        <div class="stack backup-stage" data-stage="confirm" hidden>
          <p class="backup-summary" id="backup-summary"></p>
          <p class="backup-hint">Comment intégrer ces données ?</p>
          <div class="cluster backup-actions">
            <button class="btn-secondary" id="backup-merge">Fusionner</button>
            <button class="btn-danger-soft" id="backup-replace">Remplacer tout</button>
          </div>
          <button class="backup-back" id="backup-back">‹ Retour</button>
        </div>

        <div class="stack backup-stage" data-stage="loading" hidden>
          <p class="backup-hint">Chargement…</p>
        </div>
      </div>`;
    document.body.appendChild(d);

    d.addEventListener("click", (e) => {
      if (e.target === d) this._closeDialog();
    });
    document.getElementById("backup-close").addEventListener("click", () =>
      this._closeDialog(),
    );

    // Fichier local
    const fileInput = document.getElementById("backup-file-input");
    document
      .getElementById("backup-pick-file")
      .addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      this._setStage("loading");
      try {
        const pkg = await this.importFromFile(file);
        this._presentConfirm(pkg);
      } catch (e) {
        toast(e.message || "Import impossible.");
        this._setStage("choose");
      }
      fileInput.value = "";
    });

    // URL distante
    document
      .getElementById("backup-fetch-url")
      .addEventListener("click", async () => {
        const url = document.getElementById("backup-url").value.trim();
        this._setStage("loading");
        try {
          const pkg = await this.importFromUrl(url);
          this._presentConfirm(pkg);
        } catch (e) {
          toast(e.message || "Récupération impossible.");
          this._setStage("choose");
        }
      });

    // Confirmation
    document
      .getElementById("backup-merge")
      .addEventListener("click", () => this._confirm("merge"));
    document
      .getElementById("backup-replace")
      .addEventListener("click", () => this._confirm("replace"));
    document
      .getElementById("backup-back")
      .addEventListener("click", () => this._setStage("choose"));
  },

  _setStage(stage) {
    document
      .querySelectorAll("#backup-dialog .backup-stage")
      .forEach((el) => {
        if (el.dataset.stage === stage) el.removeAttribute("hidden");
        else el.setAttribute("hidden", "");
      });
  },

  _presentConfirm(pkg) {
    const err = this.validate(pkg);
    if (err) {
      toast(err);
      this._setStage("choose");
      return;
    }
    this._pending = pkg;
    const s = this.stats(pkg);
    const parts = s.editions
      .map(
        (e) =>
          `${e.edition.toUpperCase()} : ${e.pnj} PNJ${e.contacts ? `, ${e.contacts} contacts` : ""}${e.trames ? `, ${e.trames} trames` : ""}`,
      )
      .join(" · ");
    document.getElementById("backup-summary").innerHTML =
      `<strong>${s.pnj}</strong> PNJ, <strong>${s.contacts}</strong> contacts` +
      `${s.trames ? ` et <strong>${s.trames}</strong> trames` : ""} trouvés.` +
      (parts ? `<br><span class="backup-detail">${parts}</span>` : "");
    this._setStage("confirm");
  },

  async _confirm(mode) {
    if (!this._pending) return;
    if (mode === "replace") {
      const ok = await Dialog.confirm({
        title: "Remplacer les données ?",
        message:
          "Remplacer écrasera définitivement vos PNJ et contacts actuels. Continuer ?",
        confirmLabel: "Remplacer",
        danger: true,
      });
      if (!ok) return;
    }
    if (mode === "replace") this.apply(this._pending, mode);
    else if (!(await this.fusionner(this._pending))) return; // l'import reste ouvert
    this._pending = null;
    this._closeDialog();
  },
};

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.Backup = Backup;
