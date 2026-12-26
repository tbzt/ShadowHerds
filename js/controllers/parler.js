"use strict";

/* ============================================================
   PARLER — à qui on parle : ses lignes, son avis, « Déjà vu ».
   ------------------------------------------------------------
   Un seul bloc pour la scène sociale et la face « Incarner ». Il sait DANS
   QUELLE CAMPAGNE on se trouve (`contexte`), ce que `Avis` et `Leviers` n'ont
   pas à savoir. Réservé au MJ : ni l'écran joueurs, ni le briefing, ni
   l'impression, ni Foundry ne le lisent.
   ============================================================ */
import { EncounterStore } from "../core/encounterstore.js";
import { RelationsStore } from "../core/relationsstore.js";
import { Utils, toastUndo } from "../core/utils.js";
import { Avis } from "../rules/avis.js";
import { Leviers } from "../rules/leviers.js";
import { Savoir } from "../rules/savoir.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { UI } from "../widgets/kit/ui.js";
import { ContactsBook } from "./contactsbook.js";
import { Dire } from "./dire.js";
import { Encounter } from "./encounter.js";
import { PnjLookup } from "./pnjlookup.js";
import { Shadows } from "./shadows.js";

export const Parler = {
  _lu: "",
  init() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest('[data-action^="parler-"]');
      if (!el) return;
      const { id } = el.closest("[data-parler]").dataset;
      if (el.dataset.action === "parler-tirer") this.tirer(id);
      else if (el.dataset.action === "parler-relancer") this.relancer(id, el.dataset.key);
      else if (el.dataset.action === "parler-ouvrir") {
        const ouvert = el.parentElement.classList.toggle("is-ouvert");
        el.setAttribute("aria-expanded", String(ouvert));
      } else if (el.dataset.action === "parler-avis") {
        // Retoucher l'avis choisi le retire.
        this.deplacer(id, el.getAttribute("aria-pressed") === "true" ? null : el.dataset.cran);
      }
    });
    // On n'écrit que ce qui a été TAPÉ : une ligne redessinée sous le focus
    // (↶) ne doit pas réécrire son ancien texte.
    document.addEventListener("focusin", (e) => {
      if (e.target.dataset && e.target.dataset.levier) this._lu = e.target.textContent;
    });
    document.addEventListener("focusout", (e) => {
      const el = e.target.closest && e.target.closest("[data-levier]");
      if (el && el.textContent !== this._lu) this.ecrire(el.closest("[data-parler]").dataset.id, el.dataset.levier, el.textContent);
    });
    // En capture : Échap ne doit pas fermer la scène pendant qu'on écrit.
    document.addEventListener(
      "keydown",
      (e) => {
        const el = e.target.closest && e.target.closest("[data-levier]");
        if (!el || !["Enter", "Escape"].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") el.textContent = this._lu;
        el.blur();
      },
      true,
    );
  },

  /* ---- De qui, et où ---- */
  /** Le contact et le PNJ qu'il a déployé sont UNE personne : un seul avis. */
  _qui(pnj) {
    const c = pnj.sourceContactId && ContactsBook.data.all.find((x) => x.id === pnj.sourceContactId);
    return c ? c.id : pnj.id;
  },
  _fiches(pnj) {
    const qui = this._qui(pnj);
    return [...new Set([pnj.id, qui, ...Shadows.data.all.filter((p) => p.sourceContactId === qui).map((p) => p.id)])];
  },
  /** La campagne d'un dossier, prête pour `Avis`. */
  campagne(dossierId) {
    if (!dossierId) return { racine: Avis.LIBRE, portee: new Set([Avis.LIBRE]) };
    const racine = Dossiers.rootOf(dossierId);
    return { racine, portee: Dossiers.descendantIds(racine) };
  },
  /** En scène : la campagne de la scène. Sinon le dossier choisi, sinon le seul
      possible. `null` quand rien ne permet de trancher. */
  contexte(pnj) {
    const ids = this._fiches(pnj);
    if (Encounter.state && ids.some((id) => Encounter._find(id))) return { ...this.campagne(Encounter.activeDossierId), enScene: true };
    const choisi = DossierBar.currentNode();
    if (choisi) return this.campagne(choisi.id);
    const siennes = new Set(ids.flatMap((id) => DossierBar.dossiersOf(id)).map((d) => Dossiers.rootOf(d.id)));
    const racines = siennes.size ? [...siennes] : Dossiers.roots().map((d) => d.id);
    if (!racines.length) return this.campagne(null);
    return racines.length === 1 ? this.campagne(racines[0]) : null;
  },
  avisDe(pnj, ou = this.contexte(pnj)) {
    return ou ? Avis.lire(ou.portee, this._qui(pnj)) : null;
  },
  /** Les personnes dont l'avis a changé dans une scène. */
  quiABouge(faits) {
    return (faits || [])
      .filter((f) => f.kind === "avis")
      .map((f) => PnjLookup.find(f.id))
      .filter(Boolean)
      .map((p) => this._qui(p));
  },
  /** Pose un avis sans rien redessiner (↶, débrief). */
  poser(pnj, cran, ou = this.contexte(pnj)) {
    if (ou) Avis.poser(ou, this._qui(pnj), cran);
  },

  /* ---- Les gestes ---- */
  deplacer(id, cran) {
    const pnj = PnjLookup.find(id);
    if (!pnj) return;
    this.poser(pnj, cran);
    this._rafraichir(pnj, cran && `[data-cran="${cran}"]`);
  },
  tirer(id) {
    // Seulement ce qui manque : une phrase écrite reste.
    this._ecrire(id, (pnj) => this.manque(this.lignes(pnj)).map(({ key }) => [key, Leviers.tirer(pnj, key)]), ".parler-relancer");
  },
  relancer(id, key) {
    const pnj = PnjLookup.find(id);
    const avant = pnj ? Leviers.lire(pnj, key) : "";
    this._ecrire(id, (p) => [[key, Leviers.tirer(p, key)]], `[data-key="${key}"]`);
    if (avant) toastUndo("Phrase remplacée.", () => this._ecrire(id, () => [[key, avant]], `[data-key="${key}"]`));
  },
  ecrire(id, key, texte) {
    const pnj = PnjLookup.find(id);
    if (pnj && key.startsWith("fait:")) return Dire.nommer(pnj, key.slice(5), texte);
    if (!pnj || Leviers.lire(pnj, key) === texte.trim()) return;
    this._ecrire(id, () => [[key, texte]]);
  },
  _ecrire(id, lignes, focus = "") {
    const copies = UI._entityCopies(id);
    if (!copies.length) return;
    const l = lignes(copies[0]);
    for (const c of copies) for (const [k, t] of l) Leviers.poser(c, k, t);
    UI.persistEntity(id);
    this._rafraichir(copies[0], focus);
  },
  /** Redessine ses fiches et la scène ; rend le focus au bouton remplacé. */
  _rafraichir(pnj, focus = "") {
    const hote = document.activeElement && document.activeElement.closest("#encounter-overlay, .pnj-card");
    const ou = hote && (hote.id ? `#${hote.id}` : `.pnj-card[data-id="${CSS.escape(pnj.id)}"]`);
    this._memo = null;
    for (const id of this._fiches(pnj)) {
      UI.refreshEntityCard(id);
      Encounter.notifyPnjChanged(PnjLookup.find(id));
    }
    const cible = focus && ou && document.querySelector(`${ou} [data-parler][data-id="${CSS.escape(pnj.id)}"] ${focus}`);
    if (cible) cible.focus({ preventScroll: true });
  },

  /* ---- Le bloc ---- */
  html(pnj) {
    if (!Avis.concerne(pnj) || !UI._entityCopies(pnj.id).length) return "";
    return `<div class="parler" data-parler data-id="${Utils.escHtml(pnj.id)}">${this._lignesHtml(pnj)}${this._avisHtml(pnj)}</div>`;
  },
  /** Ce qu'il a en tête, dans l'ordre où cela se lit : `[{ key, label, texte }]`.
      Un secret du run est une ligne « Cache » comme les autres. Il prend la
      place d'une phrase tirée au sort, jamais d'une phrase écrite ; appris en
      jeu, il devient « Sait ». `su` porte alors le fait et son arête. */
  lignes(pnj) {
    const siens = Dire.deLui(pnj, this.contexte(pnj)).map((x) => ({ ...x, ecart: Dire.ecart(pnj, x) }));
    const sus = siens.filter((x) => x.lui.etat === "sait");
    const caches = sus.filter((x) => !x.lui.joue);
    return Leviers.LIGNES.flatMap(({ key, label }) => {
      const l = { key, label, texte: Leviers.lire(pnj, key) };
      if (key !== "cache") return [l];
      const remplace = caches.length && (!l.texte || Leviers.estTiree(pnj, key));
      return [
        ...(remplace ? [] : [l]),
        ...caches.map((su) => ({ key: `fait:${su.fait.id}`, label, texte: su.lui.cache || Savoir.que(su.fait.fact), su })),
        ...siens
          .filter((x) => x.lui.etat === "croit" && x.lui.cache && !x.ecart)
          .map((x) => ({ key: `fait:${x.fait.id}`, label: "Croit", texte: x.lui.cache })),
        ...sus.filter((x) => x.lui.joue).map((su) => ({ key: "sait", label: "Sait", texte: Savoir.que(su.fait.fact) + Dire.depuis(su.lui), su })),
        ...siens.filter((x) => x.ecart).map((x) => ({ key: "equipe", label: "L'équipe", texte: x.ecart })),
      ];
    });
  },
  /** Les leviers vides, à tirer. Qui a sa part du secret, ou croit ce qui se
      dit, n'a pas besoin d'un autre secret. */
  manque(lignes) {
    return Leviers.LIGNES.filter(
      ({ key }) => key !== "veut" && !lignes.some((l) => l.texte && (l.key === key || (key === "cache" && l.key.startsWith("fait:")))),
    );
  },
  /** Ses lignes remplies, en lecture. */
  enBref(pnj) {
    return Avis.concerne(pnj) ? this.lignes(pnj).filter((l) => l.texte) : [];
  },
  /** Son avis sur l'équipe, en un mot ; "" s'il n'en a pas. */
  avisLabel(pnj) {
    const cran = Avis.concerne(pnj) ? this.avisDe(pnj) : null;
    return cran ? Avis.label(cran) : "";
  },
  _lignesHtml(pnj) {
    const esc = Utils.escHtml;
    const toutes = this.lignes(pnj);
    const enScene = !!(Encounter.state && Encounter._find(pnj.id));
    const lignes = toutes
      .filter((l) => l.texte)
      .map(({ key, label, texte, su }) => {
        const lue = ["sait", "equipe"].includes(key);
        const val = lue
          ? `<span class="parler-lu">${esc(texte)}</span>`
          : `<span class="parler-val" contenteditable="true" spellcheck="false" role="textbox" aria-label="${label}" data-levier="${esc(key)}">${esc(texte)}</span>`;
        // Un secret ne se relance pas : à sa place, le geste qui le fait sortir.
        const fin = !su && key.startsWith("fait:") ? "" : su
          ? enScene
            ? this._ditHtml(pnj, su)
            : ""
          : lue
            ? ""
            : `<button type="button" class="parler-relancer" data-action="parler-relancer" data-key="${key}" title="Relancer « ${label} »" aria-label="Relancer « ${label} »">⟳</button>`;
        return `<div class="parler-ligne${key === "equipe" ? " is-ecart" : ""}"><span class="parler-cle">${label}</span>${val}${fin}</div>${su && enScene ? Dire.questionHtml(pnj, su.fait.id) : ""}`;
      })
      .join("");
    const manque = this.manque(toutes).map((l) => l.label).join(", ");
    return `${lignes}${!manque ? "" : `<button type="button" class="btn-secondary btn-small parler-tirer" data-action="parler-tirer">＋ ${manque}</button>`}`;
  },
  _ditHtml(pnj, su) {
    if (su.estTemoin && su.lui.joue) return ""; // il l'a appris avec elle
    if (su.estTemoin) return `<span class="tampon tampon-petit">Dit</span>`;
    const o = Dire._ouvert;
    if (o && o.id === pnj.id && o.fait === su.fait.id) return "";
    return `<button type="button" class="btn-secondary btn-small parler-dit" data-action="dire-ouvrir" data-fait="${Utils.escHtml(su.fait.id)}">C'est dit</button>`;
  },
  _avisHtml(pnj) {
    const esc = Utils.escHtml;
    // Un tirage pas encore gardé n'a rencontré personne.
    const garde = [Shadows, ContactsBook].some((b) => b.data.all.some((p) => p.id === pnj.id)) || !!Encounter._find(pnj.id);
    if (!garde) return "";
    const ou = this.contexte(pnj);
    if (!ou) return `<p class="parler-note">Ouvrez une campagne pour voir son avis sur l'équipe.</p>`;
    const cran = this.avisDe(pnj, ou);
    const n = cran ? App.getEditionModule(pnj.edition).avisMod(cran) : 0;
    const effet = n ? `<span class="avis-effet">Joueurs : ${n > 0 ? "+" : "−"}${Math.abs(n)} dés</span>` : "";
    const nom = ou.enScene || ou.racine === Avis.LIBRE ? "" : ` (${esc(Dossiers.nameOf(ou.racine) || "")})`;
    const marque = RelationsStore.edgesWhere({ to: this._qui(pnj) }).find((e) => ou.portee.has(e.from) && ["burned", "favor"].includes(e.type));
    return `<div class="avis">
        <span class="avis-titre">Avis sur l'équipe${nom}</span>
        <button type="button" class="avis-actuel" data-action="parler-ouvrir" aria-expanded="false">Avis sur l'équipe : <b>${cran ? Avis.label(cran) : "à choisir"}</b> <span aria-hidden="true">▾</span></button>
        <span class="avis-crans" role="group" aria-label="Avis sur l'équipe">${Avis.CRANS.map(
          (c) => `<button type="button" class="avis-cran" data-action="parler-avis" data-cran="${c.key}" aria-pressed="${c.key === cran}">${c.label}</button>`,
        ).join("")}</span>${effet}${marque ? `<span class="avis-marque">${marque.type === "burned" ? "⚑ grillé" : "★ vous doit une faveur"}</span>` : ""}
      </div>${this._dejaVuHtml(pnj, ou)}`;
  },
  _dejaVuHtml(pnj, ou) {
    const vu = Avis.rencontre(this._traces(ou), this._fiches(pnj));
    if (!vu) return "";
    const dit = { tombe: () => "hors de combat", fuite: () => "a fui", avis: (f) => (f.vers ? `avis : ${Avis.label(f.vers).toLowerCase()}` : "") };
    return `<p class="parler-note">Déjà vu : ${Utils.escHtml([Dossiers.nameOf(vu.scene) || "une scène", ...vu.faits.map((f) => dit[f.kind](f))].filter(Boolean).join(", "))}</p>`;
  },
  /** Relues une fois par rendu, pas une fois par carte. La scène en cours n'est
      pas un souvenir. */
  _memo: null,
  _traces(ou) {
    if (!this._memo) {
      this._memo = new Map();
      queueMicrotask(() => (this._memo = null));
    }
    if (!this._memo.has(ou.racine))
      this._memo.set(ou.racine, EncounterStore.traces([...ou.portee].filter((id) => id !== Encounter.activeDossierId)));
    return this._memo.get(ou.racine);
  },
};

if (document.readyState === "complete") Parler.init();
else document.addEventListener("DOMContentLoaded", () => Parler.init(), { once: true });

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.Parler = Parler;
