"use strict";

/* ============================================================
   RUN PAGE — un run sur une seule page : le job, l'intrigue, les indices, les
   PNJ, l'opposition, les conséquences. Toucher un texte, c'est le modifier.
   ------------------------------------------------------------
   Rien n'est gardé ici. Chaque texte porte dans `data-champ` la clé de l'objet
   qui le possède, et y retourne quand on le quitte :
     topos.<champ>            le topos (`RunGen`)
     affaire.<champ>          l'intrigue d'un run sans trame (`RunGen`)
     gens.<i>.<champ>         ses PNJ, pas encore créés
     fait.<id>.fact|dit       l'intrigue, dans la trame (`ScenarioStore`)
     indice.<id>              un indice ; vidé, il disparaît
     front.<id>.<danger>      ce que fait l'opposition
     scene.<id>.bang|body     ce qui se décide, ce qui arrive ensuite
     pnj.<id>.<levier>        ce qu'un PNJ veut, cache, craint (`Parler`)
   `neuf` à la place d'un id : l'objet naît au premier mot écrit.
   ============================================================ */
import { FactionStore } from "../../core/factionstore.js";
import { ScenarioStore } from "../../core/scenariostore.js";
import { Utils, toastUndo } from "../../core/utils.js";
import { Affaire } from "../../rules/affaire.js";
import { Savoir } from "../../rules/savoir.js";
import { DossierBar } from "../journal/dossierbar.js";
import { Dossiers } from "../journal/dossiers.js";
import { TrameBlocs } from "./trameblocs.js";
import { Parler } from "../../controllers/parler.js";
import { PnjLookup } from "../../controllers/pnjlookup.js";
import { RunGen } from "../../controllers/rungen.js";

const esc = (s) => Utils.escHtml(s);
const CHAMP = "article.run-feuille [data-champ]";
const FONCE = "Si l'équipe n'enquête pas : ";
const maj = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

/** Un texte modifiable. `vide` : ce qu'on lit quand il n'y a rien. */
const T = (champ, valeur, vide = "", balise = "span", classe = "") =>
  `<${balise} class="run-texte ${classe}" contenteditable="plaintext-only" role="textbox" spellcheck="false" tabindex="0" data-champ="${esc(champ)}" data-vide="${esc(vide)}" aria-label="${esc(vide || "Texte du run")}">${esc(valeur || "")}</${balise}>`;
const bloc = (titre, corps, attr = "") => `<section${attr}><h2>${titre}</h2>${corps}</section>`;

export const RunPage = {
  init() {
    const lache = (el) => el && el.matches && el.matches(CHAMP) && this._ecrire(el);
    document.addEventListener("focusin", (e) => {
      if (e.target.matches?.(CHAMP)) this._avant = e.target.textContent;
    });
    document.addEventListener("focusout", (e) => lache(e.target));
    // Onglet fermé ou mis de côté en pleine frappe.
    document.addEventListener("visibilitychange", () => document.hidden && lache(document.activeElement));
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey || !e.target.matches?.(CHAMP)) return;
      e.preventDefault();
      e.target.blur();
    });
  },

  _lire(runId) {
    const topos = RunGen.forDossier(runId)[0] || null;
    const trame = ScenarioStore.byRun(runId);
    const scene = (beat, type) => trame && (trame.sceneNodes.find((n) => n.templateBeat === beat) || trame.sceneNodes.find((n) => n.type === type));
    return { runId, topos, trame, x: topos && topos.affaire, scene };
  },

  /* ---- La page ---- */
  html(runId, noms) {
    const r = this._lire(runId);
    return `<article class="run-feuille" data-run="${esc(runId)}">
      ${this._jobHtml(r)}
      <div>${this._intrigueHtml(r)}${this._indicesHtml(r)}</div>
      <div>${this.pnjHtml(runId, noms, r)}</div>
      ${this.oppositionHtml(runId, noms, r)}
      ${this._consequencesHtml(r)}
    </article>`;
  },

  _jobHtml({ topos }) {
    const t = topos || {};
    // Un run d'avant n'a pas de contrat : son objectif en tient lieu.
    const parType = !t.contrat && t.type && !t.affaire;
    const genre = t.affaire && Affaire.GENRES[t.objectif];
    const plus = [
      ["Bonus", "objectif2", String(t.objectif2 || "").replace(/^Bonus : (.)/, (_, c) => c.toUpperCase())],
      ["Contact", "contactHook", t.contactHook],
      ["Difficulté", "difficulte", t.difficulte],
      ["Déjà vu", "memory", t.memory],
      ["Réputation", "reputationNote", t.reputationNote],
      ["Souvenir", "beatsEcho", t.beatsEcho],
      ["Projet", "projet", t.projet],
    ]
      .filter(([, , v]) => v)
      .map(([nom, cle, v]) => `<p>${nom} : ${T(`topos.${cle}`, v, nom)}</p>`)
      .join("");
    return `<header>
      ${T(parType ? "topos.type" : "topos.contrat", parType ? t.type : t.contrat, "Qui les engage, et pour faire quoi ?", "h1")}
      <p class="run-sous">${genre ? `${genre}. ` : ""}${T("topos.payment", t.payment, "Combien ?")} <span aria-hidden="true">·</span> ${T("topos.lieu", maj(t.lieu), "Où ?")}</p>
      <p class="run-sous">Client : ${T("topos.client", t.client, "Qui ?")}</p>
      ${plus ? `<details class="play-pli" data-pli="run-plus"><summary>Détails du job</summary>${plus}</details>` : ""}
    </header>`;
  },

  _intrigueHtml({ topos, trame, x }) {
    const VIDE = "Qu'est-ce que le client ne dit pas ?";
    const faits = trame ? trame.infoNodes : [];
    const plusieurs = faits.length > 1;
    const un = (vrai, dit, cles) => `${T(cles[0], vrai, VIDE, "p")}${dit || (vrai && !plusieurs) ? `<p class="run-sous">Version officielle : ${T(cles[1], dit, "ce que tout le monde croit")}</p>` : ""}`;
    const corps = faits.length
      ? faits.map((f) => un(f.fact, f.dit, [`fait.${f.id}.fact`, `fait.${f.id}.dit`])).join("")
      : x && !trame ? un(x.vrai, x.dit, ["affaire.vrai", "affaire.dit"]) : un("", "", ["fait.neuf.fact", ""]);
    return bloc("L'intrigue", corps + (topos && topos.complication ? T("topos.complication", topos.complication, "Imprévu", "p") : ""));
  },

  _indicesHtml({ trame, x }) {
    const nom = (id) => (PnjLookup.locate(id) || {}).name || "";
    const liste = trame
      ? trame.clues.map((c) => {
          const via = (c.viaContactIds || []).map(nom).filter(Boolean).join(", ");
          const trouve = ScenarioStore.isClueRevealed(trame, c.id) ? ` <span class="run-trouve">Trouvé</span>` : "";
          return this._indice(via && `Interroger ${via}`, `indice.${c.id}`, c.description, trouve);
        })
      : ((x && x.indices) || []).map((i, n) => this._indice(i.par ? `Interroger ${(x.gens.find((g) => g.role === i.par) || {}).nom || i.ou}` : i.ou, `indices.${n}`, i.texte));
    return bloc("Indices", `${liste.join("") || this._indice("", "indice.neuf", "")}
      ${trame || !x ? `<button type="button" class="run-ajout" data-action="run-indice">＋ Indice</button>` : ""}`);
  },
  _indice(ou, cle, texte, plus = "") {
    return `<div class="run-ligne">${ou || plus ? `<span class="run-sous">${esc(ou || "")}${plus}</span>` : ""}${T(cle, texte, "Ce qu'on peut découvrir, et comment", "p")}</div>`;
  },

  /* ---- Les PNJ ---- */
  /** Ceux qui comptent, en entier ; les autres, leur nom. `noms(ids)` rend les
      noms touchables : la consultation appartient à Jouer. */
  _casting(runId, { topos, trame, x }) {
    const faits = new Set(((trame && trame.infoNodes) || []).map((f) => f.id));
    const cles = new Set(((x && x.gens) || []).map((g) => g.pnjId));
    const garde = new Set((topos && topos.pose && topos.pose.pnj) || []);
    const r = { pleins: [], opposition: [], autres: [], factions: [] };
    const parent = (Dossiers.get(runId) || {}).parentId;
    const ici = Dossiers.convokesOf(runId).filter(Boolean);
    const campagne = (parent ? Dossiers.convokesOf(parent) : []).filter((c) => c && !ici.some((y) => y.id === c.id));
    for (const c of [...ici, ...campagne]) {
      if (c.ref === "faction") r.factions.push(c.id);
      if (c.ref !== "entity") continue;
      const loc = PnjLookup.locate(c.id);
      if (!loc || loc.type === "pj") continue;
      const pnj = PnjLookup.find(c.id);
      if (loc.type === "server") r.opposition.push(c.id);
      else if (cles.has(c.id) || (pnj && pnj.leviers) || [...faits].some((f) => Savoir.lire(c.id, f))) r.pleins.push(pnj);
      else if (garde.has(c.id) || (topos && topos.opposition && pnj.faction === topos.opposition)) r.opposition.push(c.id);
      else r.autres.push(c.id);
    }
    return r;
  },
  pnjHtml(runId, noms, r = this._lire(runId)) {
    const { pleins, autres, factions } = this._casting(runId, r);
    const attend = r.x && !r.trame ? r.x.gens.filter((g) => !g.pnjId) : [];
    const lignes =
      pleins.map((p) => this._pnj(p, noms)).join("") +
      attend.map((g) => `<div class="run-ligne"><b>${esc(g.nom)}</b> <span class="run-sous">${esc(g.metier)}</span>${this._phrase([["Veut", "veut"], ["Cache", "cache"], ["Croit", "croit"], ["Cède si", "cede"]].map(([label, k]) => ({ label, texte: g[k], cle: `gens.${r.x.gens.indexOf(g)}.${k}` })))}</div>`).join("");
    return bloc(
      "PNJ",
      `${lignes}
      ${autres.length ? `<p class="run-ligne">${lignes ? "Aussi : " : ""}${noms(autres)}</p>` : ""}
      ${factions.map((id) => FactionStore.get(id)).filter(Boolean).map((f) => `<p class="run-ligne">${esc(f.name)} <span class="run-sous">faction, ${(f.members || []).length} membres</span></p>`).join("")}
      <button type="button" class="run-ajout" data-action="play-cast-convoke" data-dossier="${esc(runId)}">＋ PNJ</button>`,
      ` data-cast="${esc(runId)}" data-part="pnj"`,
    );
  },
  _pnj(p, noms) {
    const cle = (k) => `pnj.${p.id}.${k}`;
    const lignes = Parler.lignes(p)
      .filter((l) => l.key !== "equipe") // l'écart avec l'équipe se lit en scène
      .map((l) => ({ label: l.label, texte: l.texte, cle: cle(l.key), lue: l.key === "sait" }));
    return `<div class="run-ligne"><b>${noms([p.id])}</b> <span class="run-sous">${esc(p.archetype || p.role || "")}</span>${this._phrase(lignes)}</div>`;
  },
  _phrase(lignes) {
    const l = lignes.filter((x) => x.texte);
    return l.length ? `<p>${l.map((x) => `<span class="run-phrase">${x.label} ${x.lue ? esc(x.texte) : T(x.cle, x.texte, x.label)}.</span>`).join(" ")}</p>` : "";
  },

  oppositionHtml(runId, noms, r = this._lire(runId)) {
    const { opposition } = this._casting(runId, r);
    const { trame, x } = r;
    const VIDE = "Qui s'oppose à eux, et pourquoi ?";
    const dangers = ((trame && trame.fronts) || []).flatMap((f) => (f.dangers || []).map((d) => T(`front.${f.id}.${d.id}`, d.impulse, VIDE, "p")));
    const corps = dangers.length ? dangers.join("") : x && !trame ? T("affaire.motif", x.motif, VIDE, "p") : T("front.neuf", "", VIDE, "p");
    return bloc("Opposition", `${corps}${opposition.length ? `<p class="run-sous">Sur place : ${noms(opposition)}</p>` : ""}`, ` data-cast="${esc(runId)}" data-part="opposition"`);
  },

  _consequencesHtml({ topos, trame, x, scene }) {
    const VIDE = "Quel choix difficile à la fin ?";
    const q = scene("recoupement", "décision");
    const f = scene("retombee", "retombée");
    const choix = q ? T(`scene.${q.id}.bang`, q.bang, VIDE, "p") : x && !trame ? T("affaire.question", x.question, VIDE, "p") : T("topos.question", topos && topos.question, VIDE, "p");
    let suite = "";
    if (f) {
      const texte = String(f.body || "");
      const fonce = texte.startsWith(FONCE);
      if (texte) suite = `<p class="run-sous">${fonce ? FONCE : ""}${T(`scene.${f.id}.body`, fonce ? texte.slice(FONCE.length) : texte, "ce qui arrive")}</p>`;
    } else if (x && !trame) suite = `<p class="run-sous">${FONCE}${T("affaire.fonce", x.fonce, "ce qui arrive")}</p>`;
    return bloc("Conséquences", choix + suite);
  },

  /* ---- Écrire ---- */
  _ecrire(el) {
    const texte = el.textContent.replace(/\u00a0$/, "").trim();
    if (!texte) el.textContent = ""; // un reste d'espace cacherait la consigne
    const runId = el.closest("[data-run]").dataset.run;
    const r = this._lire(runId);
    const neuf = el.dataset.champ.includes("neuf");
    const avant = (this._avant || "").trim();
    this._avant = "";
    this._sansRedessiner(() => this._poser(el, el.dataset.champ.split("."), texte, r));
    // Un indice vidé disparaît et porte sa propre annulation.
    if (!texte && avant && !neuf && !el.dataset.champ.startsWith("indice."))
      toastUndo("Texte effacé.", () => {
        this._sansRedessiner(() => this._poser(el, el.dataset.champ.split("."), avant, this._lire(runId)));
        Play.render();
      });
    // Ce qui vient de naître a d'autres champs à montrer, une fois la frappe finie.
    if (neuf && !el.dataset.champ.includes("neuf")) setTimeout(() => !document.activeElement.closest(CHAMP) && Play.render(), 80);
  },
  /** La page porte déjà le texte : ses abonnés n'ont rien à redessiner. */
  _sansRedessiner(ecrire) {
    TrameBlocs.enCours = true;
    try {
      ecrire();
    } finally {
      TrameBlocs.enCours = false;
    }
  },
  _poser(el, [quoi, id, sous], texte, r) {
    const { runId, topos, trame, x } = r;
    const change = (avant) => texte !== String(avant || "").trim();
    switch (quoi) {
      case "topos": {
        const avant = topos ? (id === "lieu" ? maj(topos.lieu) : id === "objectif2" ? String(topos.objectif2 || "").replace(/^Bonus : (.)/, (_, c) => c.toUpperCase()) : topos[id]) : "";
        if (!change(avant)) return;
        RunGen.ecrire(RunGen.assurerTopos(runId).id, { [id]: texte });
        if (id === "contrat") this._nommer(runId, texte);
        return;
      }
      case "affaire":
        if (x && change(x[id])) RunGen.ecrire(topos.id, { affaire: { ...x, [id]: texte } });
        return;
      case "gens":
        if (x && change(x.gens[id][sous])) RunGen.ecrire(topos.id, { affaire: { ...x, gens: x.gens.map((g, i) => (i === +id ? { ...g, [sous]: texte } : g)) } });
        return;
      case "indices":
        if (x && change(x.indices[id].texte)) RunGen.ecrire(topos.id, { affaire: { ...x, indices: x.indices.map((g, i) => (i === +id ? { ...g, texte } : g)) } });
        return;
      case "fait": {
        const t = trame || (texte && this._trame(runId));
        if (!t) return;
        if (id !== "neuf") {
          const f = t.infoNodes.find((n) => n.id === id);
          if (f && change(f[sous])) ScenarioStore.updateInfoNode(t.id, id, { [sous]: texte });
        } else if (texte) {
          const f = this._fait(t);
          ScenarioStore.updateInfoNode(t.id, f.id, { fact: texte });
          el.dataset.champ = `fait.${f.id}.fact`;
        }
        return;
      }
      case "indice":
        return this._indiceEcrit(el, id, texte, trame, runId);
      case "front": {
        if (id === "neuf") {
          if (!texte) return;
          const t = trame || this._trame(runId);
          const f = ScenarioStore.addFront(t.id, { title: "Opposition" });
          const d = ScenarioStore.addDanger(t.id, f.id, { impulse: texte });
          el.dataset.champ = `front.${f.id}.${d.id}`;
          return;
        }
        const d = trame && (trame.fronts.find((f) => f.id === id)?.dangers || []).find((y) => y.id === sous);
        if (!d || !change(d.impulse)) return;
        // La scène où l'on se retrouve en face porte le même texte.
        const n = trame.sceneNodes.find((y) => (d.impulse ? y.body === d.impulse : !y.body && y.templateBeat === "climax"));
        if (n) ScenarioStore.updateSceneNode(trame.id, n.id, { body: texte });
        ScenarioStore.updateDanger(trame.id, id, sous, { impulse: texte });
        return;
      }
      case "scene": {
        const n = trame && trame.sceneNodes.find((y) => y.id === id);
        if (!n) return;
        const debut = sous === "body" && String(n.body || "").startsWith(FONCE) ? FONCE : "";
        if (change(String(n[sous] || "").slice(debut.length))) ScenarioStore.updateSceneNode(trame.id, id, { [sous]: texte && debut + texte });
        return;
      }
      case "pnj": {
        // L'id d'un fait suit « fait: » : jamais de point dans les ids.
        const pnj = PnjLookup.find(id);
        const l = pnj && Parler.lignes(pnj).find((y) => y.key === sous);
        if (l && change(l.texte)) Parler.ecrire(id, sous, texte);
      }
    }
  },
  /** Une page blanche prend le nom de son job, tant qu'on ne l'a pas nommée. */
  _nommer(runId, texte) {
    const d = Dossiers.get(runId);
    if (!texte || !d || d.name !== RunGen.SANS_NOM) return;
    Dossiers.rename(runId, texte.length > 42 ? `${texte.slice(0, 40).replace(/\s+\S*$/, "")}…` : texte.replace(/\.$/, ""));
    DossierBar.render();
  },
  _trame(runId) {
    const t = ScenarioStore.create({ title: Dossiers.nameOf(runId) });
    ScenarioStore.setRunId(t.id, runId);
    return t;
  },
  _fait(t) {
    return t.infoNodes[0] || ScenarioStore.addInfoNode(t.id, { fact: "", role: "progression" });
  },
  _indiceEcrit(el, id, texte, trame, runId) {
    if (id === "neuf") {
      if (!texte) return;
      const t = trame || this._trame(runId);
      const c = ScenarioStore.addClue(t.id, { toInfoNode: this._fait(t).id, description: texte });
      el.dataset.champ = `indice.${c.id}`;
      return;
    }
    const c = trame && trame.clues.find((y) => y.id === id);
    if (!c || c.description === texte) return;
    if (texte) return void ScenarioStore.updateClue(trame.id, id, { description: texte });
    const avant = structuredClone(c);
    ScenarioStore.removeClue(trame.id, id);
    el.closest(".run-ligne").remove();
    toastUndo("Indice retiré.", () => ScenarioStore.addClue(trame.id, avant));
  },
  /** « ＋ Indice » : une ligne vide, prête à écrire. */
  ajouterIndice(bouton) {
    const libre = bouton.parentElement.querySelector('[data-champ="indice.neuf"]');
    if (libre) return void libre.focus();
    bouton.insertAdjacentHTML("beforebegin", this._indice("", "indice.neuf", ""));
    bouton.previousElementSibling.querySelector("[data-champ]").focus();
  },
};

window.RunPage = RunPage;
if (document.readyState === "complete") RunPage.init();
else document.addEventListener("DOMContentLoaded", () => RunPage.init(), { once: true });
