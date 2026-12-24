"use strict";

/* ============================================================
   OFFLINE — l'app s'ouvre sans réseau (côté page de `sw.js`).
   ------------------------------------------------------------
   Enregistre le service worker, dit son état dans Paramètres, et ANNONCE une
   nouvelle version sans jamais recharger de lui-même : le rechargement est un
   clic du MJ. Pendant une scène, l'annonce attend la fin de la scène — un
   message de maintenance n'a rien à faire au milieu d'un round.

   Ne touche à aucune donnée de jeu. Réglage global, actif par défaut ; le
   couper retire le service worker ET sa copie.
   ============================================================ */
import { Storage } from "../core/storage.js";
import { Encounter } from "./encounter.js";

const PREFIX = "shadowherds-app-"; // = PREFIXE de sw.js

export const Offline = {
  _KEY: "offline",
  _RECHECK: 60 * 60 * 1000, // une session de jeu dure : revérifier toutes les heures
  _version: "",
  _reg: null,
  _ready: null, // version de la copie hors ligne, une fois complète
  _failed: false,
  _pending: null, // version annoncée ou en attente d'annonce
  _onChange: null,

  supported() {
    return "serviceWorker" in navigator && window.isSecureContext;
  },
  enabled() {
    return Storage.getGlobal(this._KEY, true) !== false;
  },

  init({ version, onChange } = {}) {
    this._version = version;
    this._onChange = onChange || null;
    if (!this.supported()) return;
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data && e.data.type === "sh-pret") this._onReady(e.data.app);
    });
    if (!this.enabled()) return void this._remove();
    // Après le chargement : la copie (quelques Mo) ne dispute pas le démarrage.
    if (document.readyState === "complete") this._register();
    else window.addEventListener("load", () => this._register(), { once: true });
  },

  async _register() {
    try {
      this._reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
      // Coupé pendant que l'enregistrement était en route : il ne survit pas.
      if (!this.enabled()) return void (await this._remove());
      this._reg.addEventListener("updatefound", () => this._watch(this._reg.installing));
      this._watch(this._reg.installing);
      if (this._reg.active) this._reg.active.postMessage({ type: "sh-etat" });
      if (this._timer) return;
      this._timer = setInterval(() => {
        if (this._reg && navigator.onLine) this._reg.update().catch(() => {});
        this._announce();
      }, this._RECHECK);
    } catch (_) {
      this._failed = !this._ready;
      this._changed();
    }
  },

  /** Copie interrompue (réseau coupé, plus de place) : le dire si aucune autre
      n'est là. Le navigateur réessaiera à la prochaine ouverture. */
  _watch(worker) {
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state !== "redundant" || this._ready) return;
      this._failed = true;
      this._changed();
    });
  },

  _onReady(app) {
    if (!this.enabled()) return;
    this._ready = app;
    this._failed = false;
    if (app && app !== this._version) {
      this._pending = app;
      this._announce();
    }
    this._changed();
  },

  _inScene() {
    return !!(Encounter.state && Encounter.state.combatants && Encounter.state.combatants.length);
  },

  /** Appelé à la réception, puis à chaque changement d'écran (App.showPanel) :
      l'annonce retenue pendant une scène part dès qu'elle est finie. Une fois. */
  _announce() {
    if (!this._pending || this._told === this._pending || this._inScene()) return;
    this._told = this._pending;
    toastAction(`Version ${this._pending} disponible.`, "Recharger", () => this.reload(), 12000);
  },
  recheck() {
    this._announce();
  },

  reload() {
    location.reload();
  },

  async setEnabled(on) {
    Storage.setGlobal(this._KEY, !!on);
    this._failed = false;
    if (on) await this._register();
    else await this._remove();
    toast(on ? "Copie hors ligne en cours." : "Copie hors ligne retirée.");
    this._changed();
  },

  async _remove() {
    this._ready = this._pending = null;
    try {
      // La copie d'abord : `unregister` peut attendre une vérification de mise à
      // jour en cours sur un réseau muet.
      for (const k of await caches.keys()) if (k.startsWith(PREFIX)) await caches.delete(k);
      const ici = new URL("./", location.href).href;
      for (const r of await navigator.serviceWorker.getRegistrations())
        if (r.scope === ici) await r.unregister();
    } catch (_) {
      /* rien à retirer */
    }
  },

  /** État en une phrase, pour Paramètres. */
  status() {
    if (!this.supported()) return "Ce navigateur, ou cette adresse, ne permet pas l'ouverture hors ligne.";
    if (!this.enabled()) return "Désactivé : sans réseau, la page ne s'ouvrira pas.";
    if (this._pending) return `Version ${this._pending} disponible. La vôtre : ${this._version}.`;
    if (this._ready) return `Prêt : la version ${this._ready} s'ouvre sans réseau, dans les quatre éditions.`;
    if (this._failed) return "Copie incomplète. Elle reprendra à la prochaine ouverture avec du réseau.";
    return "Copie en cours…";
  },
  pending() {
    return this._pending;
  },
  _changed() {
    if (this._onChange) this._onChange();
  },
};
