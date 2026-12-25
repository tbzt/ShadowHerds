"use strict";

/* ============================================================
   CAMPAIGN VIEW — les faits d'une campagne, réunis pour être LUS.
   ------------------------------------------------------------
   Trois réponses (qui nous en veut, ce qui est en suspens, ce qui s'est
   passé) tirées de ce que l'app sait déjà. N'écrit rien, ne connaît pas
   l'arbre des dossiers : l'appelant lui passe les runs de la campagne.

     campagne = { id, racine, runs: [{ id, name, cote, closedAt }], courant }

   Règle du module : un run JAMAIS JOUÉ n'apprend rien sur le monde. Son
   topos nomme une opposition que l'équipe n'a pas encore croisée.

   Un fait = { cle, trace, nom, pourquoi, quand, runId? }. `cle` + `trace`
   servent au « réglé » (ChronicleStore) : même clé, trace changée → le fait
   a bougé, il revient. `cle` vide = rien à régler, le fait tombe tout seul.
   ============================================================ */
import { ChronicleStore } from "../core/chroniclestore.js";
import { FactionStore } from "../core/factionstore.js";
import { ProjetStore } from "../core/projetstore.js";
import { RelationsStore } from "../core/relationsstore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { Storage } from "../core/storage.js";
import { Notebooks } from "./notebooks.js";
import { Projets } from "./projets.js";
import { Avis } from "./avis.js";
import { WorldState } from "./worldstate.js";

const ms = (iso) => (iso && Date.parse(iso)) || 0;

export const CampaignView = {
  /** Les runs de la campagne, avec ce qu'il faut pour les lire. */
  runs(campagne) {
    return campagne.runs.map((r) => {
      const debriefs = Notebooks.debriefs(r.id);
      const quand = ms(r.closedAt) || debriefs.at(-1)?.quand || 0;
      return { ...r, ref: r.cote || r.name, debriefs, quand, joue: !!(r.closedAt || debriefs.length), trame: ScenarioStore.byRun(r.id) };
    });
  },

  faits(campagne) {
    const runs = this.runs(campagne);
    const joues = runs.filter((r) => r.joue);
    const contacts = this._contacts(campagne.racine);
    const tri = (l) => l.sort((a, b) => (a.quand === b.quand ? 0 : b.quand - a.quand));
    const hostiles = tri([...this._factions(joues), ...contacts.burned, ...this._menaces(runs)]);
    const suspens = [
      ...this._indices(runs.find((r) => r.id === campagne.courant)),
      ...tri([...this._horloges(runs), ...contacts.favor]),
      ...runs
        .filter((r) => !r.closedAt && r.id !== campagne.courant)
        .map((r) => ({ cle: "", nom: r.name, pourquoi: `${r.cote ? `${r.cote}, ` : ""}pas encore clos`, quand: 0, runId: r.id })),
    ];
    const regles = ChronicleStore.regles(campagne.id);
    const regle = (f) => !!f.cle && regles.get(f.cle) === String(f.trace);
    const projets = this._projets(campagne.id, runs);
    // Un projet se lit avec les autres griefs de sa faction ; sans grief, il est en suspens.
    const griefs = hostiles.filter((f) => !regle(f));
    const contre = (f) => f.hostile || griefs.some((g) => g.ancre === f.ancre);
    const ouverts = projets.filter((f) => !regle(f));
    return {
      hostiles: this._reunir([...griefs, ...ouverts.filter(contre)]),
      suspens: [...ouverts.filter((f) => !contre(f)), ...suspens.filter((f) => !regle(f))],
      regles: [...hostiles, ...suspens, ...projets].filter(regle),
      aRepondre: this._aRepondre(campagne.id, joues),
      chronologie: this._chronologie(campagne.id, joues),
      dernier: joues.slice().sort((a, b) => b.quand - a.quand)[0] || null,
    };
  },

  /** Une faction affrontée ET qui poursuit un plan : une ligne, pas deux. La
      liste est triée, donc le plus récent des deux garde sa place. `aussi` =
      les autres faits de la ligne, à régler avec elle. */
  _reunir(liste) {
    const par = new Map();
    const out = [];
    for (const f of liste) {
      const tete = f.ancre && par.get(f.ancre);
      if (!tete) {
        const l = { ...f, aussi: [] };
        if (f.ancre) par.set(f.ancre, l);
        out.push(l);
        continue;
      }
      tete.aussi.push({ cle: f.cle, trace: f.trace });
      tete.pourquoi += `. ${f.pourquoi}`;
      tete.runId ||= f.runId;
      tete.lancer ||= f.lancer;
    }
    return out;
  },

  /** Le projet et l'avis de chaque faction. `lancer` = la clé d'un projet
      abouti qui attend son run. Un projet joué jusqu'au bout se tait. */
  _projets(campaignId, runs) {
    return ProjetStore.deCampagne(campaignId).flatMap((p) => {
      const nom = Projets.nom(p.cle);
      const suite = p.runId && runs.find((r) => r.id === p.runId);
      const hostile = ["ennemi", "hostile"].includes(p.avis);
      const abouti = ProjetStore.abouti(p);
      const projet =
        !p.but || (suite && suite.joue) ? ""
        : abouti ? `Projet abouti : ${p.but}${suite ? ` (${suite.ref})` : ""}`
        : `Projet : ${p.but}${p.etapes.length ? `, ${Projets.ou(p)}` : ""}`;
      if (!nom || (!projet && !hostile)) return [];
      return {
        cle: `projet:${p.cle}`,
        ancre: p.cle,
        trace: [p.but, p.fait, p.avis || ""].join("|"),
        nom,
        pourquoi: [projet, p.avis ? `Avis sur l'équipe : ${Avis.label(p.avis).toLowerCase()}` : ""].filter(Boolean).join(". "),
        quand: 0,
        hostile,
        lancer: projet && abouti && !suite ? p.cle : "",
      };
    });
  },
  /** Combien de factions peuvent bouger depuis les runs sans réponse. */
  _aRepondre(campaignId, joues) {
    if (!Projets.sansReponse(campaignId, joues).length) return 0;
    return Projets.factions(campaignId, joues).filter((f) => f.raisons.length || Projets.enCours(f.projet)).length;
  },

  /** Les factions affrontées, un seul fait par faction. */
  _factions(joues) {
    const parRun = new Map(joues.map((r) => [r.id, r]));
    const par = new Map();
    for (const t of Storage.get("gen_runs", []) || []) {
      const run = t && parRun.get(t.dossierId);
      const cle = run && (t.opposition || t.factionId);
      const nom = cle && Projets.nom(cle);
      if (!nom) continue;
      if (!par.has(cle)) par.set(cle, { nom, runs: new Set() });
      par.get(cle).runs.add(run);
    }
    return [...par].map(([cle, { nom, runs }]) => {
      const l = joues.filter((r) => runs.has(r));
      return {
        cle: `faction:${cle}`,
        ancre: cle,
        trace: l.map((r) => r.id).sort().join(),
        nom,
        pourquoi: `Affrontée dans ${this._liste(l.map((r) => r.ref))}`,
        quand: Math.max(...l.map((r) => r.quand)),
        runId: l.length === 1 ? l[0].id : "",
      };
    });
  },

  /** Contacts grillés et faveurs dues, posés au débrief (`from` = racine). */
  _contacts(racine) {
    const noms = new Map((Storage.get("contacts_all", []) || []).map((c) => [c.id, c.name]));
    const de = (type, pourquoi) =>
      RelationsStore.edgesWhere({ from: racine, type })
        .filter((e) => noms.has(e.to))
        .map((e) => ({
          cle: `contact:${e.to}`,
          trace: `${type} ${e.since || ""}`,
          nom: noms.get(e.to) || "Un contact",
          pourquoi,
          quand: ms(e.since),
        }));
    return { burned: de("burned", "Contact grillé"), favor: de("favor", "Vous doit une faveur") };
  },

  /** Les dangers des fronts dont au moins une étape s'est produite. */
  _menaces(runs) {
    return runs.flatMap((r) =>
      ((r.trame && r.trame.fronts) || []).flatMap((f) =>
        (f.dangers || []).flatMap((d) => {
          const n = ScenarioStore.frontPortent(r.trame, d.id);
          const total = (d.grimPortents || []).length;
          if (!n || !total) return [];
          const faction = FactionStore.get(f.factionId) || {};
          const qui = Projets.nom(Projets.cleDe(faction)) || f.title || "Menace";
          return {
            ancre: Projets.cleDe(faction),
            cle: `danger:${d.id}`,
            trace: n,
            nom: qui,
            pourquoi: `${d.impulse ? `${d.impulse}, ` : ""}${Math.min(n, total)} étape${n > 1 ? "s" : ""} sur ${total} (${r.ref})`,
            quand: r.quand || Infinity, // run ouvert : ça se passe maintenant
            runId: r.id,
          };
        }),
      ),
    );
  },

  _horloges(runs) {
    return runs.flatMap((r) =>
      ((r.trame && r.trame.clocks) || []).flatMap((c) => {
        const n = ScenarioStore.clockFill(r.trame, c.id);
        if (n <= 0 || n >= c.segments) return [];
        return {
          cle: `horloge:${c.id}`,
          trace: n,
          nom: c.title || "Horloge",
          pourquoi: `Horloge à ${n} sur ${c.segments} (${r.ref})`,
          quand: r.quand || Infinity,
          runId: r.id,
        };
      }),
    );
  },

  /** Une seule ligne : la liste entière vit dans le run. */
  _indices(run) {
    const sc = run && run.trame;
    const reste = ((sc && sc.clues) || []).filter((c) => !ScenarioStore.isClueRevealed(sc, c.id));
    if (!reste.length) return [];
    return [{
      cle: "",
      nom: reste.length > 1 ? `${reste.length} indices à trouver` : "1 indice à trouver",
      pourquoi: `Dans ${run.ref}`,
      quand: Infinity,
      runId: run.id,
    }];
  },

  /** Du plus récent au plus ancien : runs joués et événements ajoutés. */
  _chronologie(campaignId, joues) {
    return [
      ...joues.map((r) => ({
        type: "run",
        id: r.id,
        nom: r.name,
        cote: r.cote,
        clos: !!r.closedAt,
        rang: r.quand,
        date: r.quand,
        texte: r.debriefs.map((d) => d.texte).filter(Boolean).join("\n\n"),
        moments: WorldState.beatsForRun(r.id).map((b) => b.bang || b.title).filter(Boolean),
      })),
      ...ChronicleStore.evenements(campaignId).map((e) => ({
        type: "evenement",
        id: e.id,
        texte: e.texte,
        fiction: e.fiction || "",
        rang: e.rang || 0,
        date: ms(e.creeLe),
      })),
    ].sort((a, b) => b.rang - a.rang);
  },

  /** La place d'un événement une fois déplacé d'un cran. `sens` -1 = vers le
      haut (plus tard), +1 = vers le bas. Null aux bords. Les voisins de même
      instant se franchissent ensemble, sinon le geste ne changerait rien. */
  rangVoisin(liste, id, sens) {
    const i = liste.findIndex((x) => x.id === id && x.type === "evenement");
    let j = i + sens;
    if (i < 0 || !liste[j]) return null;
    while (liste[j + sens] && liste[j + sens].rang === liste[j].rang) j += sens;
    const franchi = liste[j].rang;
    const au_dela = liste[j + sens];
    return au_dela ? (franchi + au_dela.rang) / 2 : franchi - sens * 1000;
  },

  _liste(noms) {
    return noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0];
  },
};
