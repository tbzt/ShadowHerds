"use strict";

/* ============================================================
   DEBRIEF — VIS-7 · rituel de clôture d'un run (« qu'est-ce que ce
   run a laissé ? »). Un écran de saisie assistée : il LIT ce que les scènes
   ont retenu (`Bilan`), le MJ corrige, puis tout part dans des socles
   déjà là. Une validation s'annule d'un bloc.
   - Ce qui s'est joué → sort des adversaires (`UI.setDestin`) et horloges
     réglées (`ChronicleStore`).
   - Bascules CHIFFRÉES (paie / karma / réputation) → registre daté de
     campagne via `UI.addLedgerEntry` (jumeau du journal) : le solde reste
     DÉRIVÉ (`Campaign.balance`), jamais stocké ; chaque écriture est datée
     et réversible depuis la carte (`UI.removeLedgerEntry`).
   - Bascule NARRATIVE (contact grillé/gagné, retombées) → carnet du run
     via `Notebooks.set` : un paragraphe daté ajouté au document markdown
     (doctrine anti-parseur : une section « ## » dans UN doc, pas de sous-blob).
   *Propose, le MJ ratifie* : rien ne s'applique sans un clic de validation
   (garde-fou « informer, jamais décider », ligne VIS-2/VIS-3).

   La réputation est lue de `App.editionModule.reputationTracks` (neutre `[]`
   pour Anarchy → section vide, ZÉRO branche d'édition ; SR6 y loge « Pression »,
   décrite au livre comme accumulée en fin de séance — le débrief EST son foyer).
   Équipe = `Equipe`, la même qu'en scène et sur la page de campagne. Le MJ
   nomme qui reçoit : aucun montant ne part sans bénéficiaire.

   Contrôleur-feuille : ne possède aucune donnée, orchestre des contrats
   existants et mute par le global `UI`. Aucun `onclick` : overlay propre,
   délégation `data-debrief-action`.
   ============================================================ */
import { CardRenderer } from "../widgets/card/cardrenderer.js";
import { Campaign } from "../rules/campaign.js";
import { CampaignPage } from "../widgets/play/campaignpage.js";
import { DossierBar } from "../widgets/journal/dossierbar.js";
import { Dossiers } from "../widgets/journal/dossiers.js";
import { Equipe } from "../widgets/journal/equipe.js";
import { FocusTrap } from "../widgets/kit/focustrap.js";
import { Notebooks } from "../rules/notebooks.js";
import { Avis } from "../rules/avis.js";
import { Bilan } from "../rules/bilan.js";
import { Savoir } from "../rules/savoir.js";
import { ChronicleStore } from "../core/chroniclestore.js";
import { EncounterStore } from "../core/encounterstore.js";
import { RelationsStore } from "../core/relationsstore.js";
import { ScenarioStore } from "../core/scenariostore.js";
import { UI } from "../widgets/kit/ui.js";
import { Dire } from "./dire.js";
import { Encounter } from "./encounter.js";
import { Parler } from "./parler.js";
import { PnjLookup } from "./pnjlookup.js";
import { RunGen } from "./rungen.js";

export const Debrief = {
  _el: null,
  _runId: null,
  _releaseTrap: null,

  /** Ouvre le débrief d'un run. No-op si l'id ne pointe pas un dossier « run ». */
  open(runId) {
    if (!runId || Dossiers.kindOf(runId) !== "run") return;
    this._runId = runId;
    const overlay = this._ensure();
    overlay.querySelector('[data-debrief="body"]').innerHTML = this._bodyHtml(runId);
    this._majPayes();
    this._majGarder();
    overlay.classList.add("open");
    // D7 : piégé AVANT le déplacement du focus (même ordre que Dialog._open) —
    // le déclencheur mémorisé doit être le vrai bouton cliqué, pas un champ
    // déjà dans la modale.
    this._releaseTrap = FocusTrap.activate(overlay.querySelector(".modal"));
    requestAnimationFrame(() => {
      const first = overlay.querySelector(".debrief-choix button, .debrief-body input");
      if (first) first.focus({ preventScroll: true });
      overlay.querySelector(".debrief-body").scrollTop = 0;
    });
  },

  hide() {
    if (this._el) this._el.classList.remove("open");
    if (this._releaseTrap) {
      this._releaseTrap();
      this._releaseTrap = null;
    }
    this._runId = null;
  },

  /* ---- Dérivations (aucune donnée neuve) ---- */

  /** Personne ne reçoit : les montants se grisent, rien ne peut partir. */
  _majPayes() {
    const tous = [...this._el.querySelectorAll("[data-debrief-paye]")];
    if (!tous.length) return;
    const n = tous.filter((b) => b.getAttribute("aria-pressed") === "true").length;
    this._el.querySelector('[data-debrief="combien"]').textContent = n ? `${n} PJ sur ${tous.length}` : "personne";
    for (const i of this._el.querySelectorAll("[data-debrief-track]")) i.disabled = !n;
  },

  /** Pistes chiffrées proposées à TOUTE l'équipe : devises universelles
      (`Campaign.CORE`) + réputation de l'édition courante. Volontairement PAS
      les compteurs libres par PJ (personnels, pas des bascules de run). */
  _tracks() {
    const rep = (App.editionModule && App.editionModule.reputationTracks) || [];
    return [...Campaign.CORE, ...rep];
  },

  /** Qui peut recevoir : l'équipe, et tout PJ vu en scène pendant ce run.
      `vu` / `equipe` disent ce qu'on sait de chacun, le MJ tranche. */
  _candidats(runId) {
    const equipe = new Set(Equipe.ids(runId));
    const vus = Equipe.vus(runId, Encounter.sceneStatus(runId) === "live" ? Encounter.state : null);
    return (Characters.data.all || [])
      .filter((c) => equipe.has(c.id) || vus.has(c.id))
      .map((c) => ({ id: c.id, nom: c.name || "Sans nom", equipe: equipe.has(c.id), vu: vus.has(c.id) }));
  },

  /** Les notes prises pendant le run, dans l'ordre joué : le carnet du run, les
      scènes rangées par date, la scène vivante, puis celles jamais jouées. */
  _notes(runId) {
    const quand = (id) => {
      if (Encounter.activeDossierId === id) return Infinity;
      const s = EncounterStore.summary(id);
      return s ? new Date(s.rangeeLe || 0).getTime() || 0 : null;
    };
    const scenes = Dossiers.scenesOf(runId).map((s) => ({ id: s.id, nom: s.name, quand: quand(s.id) }));
    const jouees = scenes.filter((s) => s.quand !== null).sort((a, b) => (a.quand === b.quand ? 0 : a.quand - b.quand));
    return [{ id: runId, nom: "Notes du run" }, ...jouees, ...scenes.filter((s) => s.quand === null)]
      .map((s) => ({ ...s, texte: Notebooks.notes(s.id).replace(/^#{1,6} /gm, "") }))
      .filter((s) => s.texte);
  },
  /** Une note telle qu'elle entre dans le débrief, sous le nom de sa scène. */
  _extrait(n) {
    return `${n.nom} :${n.texte.includes("\n") ? "\n" : " "}${n.texte}`;
  },
  _notesHtml(runId) {
    const esc = CardRenderer._esc;
    const notes = this._notes(runId);
    if (!notes.length) return "";
    const tout = notes.length > 1 ? `<div class="cluster"><button type="button" class="btn-secondary btn-small" data-debrief-garder="tout">Tout garder</button></div>` : "";
    return `<div class="debrief-section-title">Vos notes</div>
      <div class="debrief-prises">${notes
        .map(
          (n) => `<div class="debrief-prise"><div class="cluster cluster--between"><span class="debrief-row-label">${esc(n.nom)}${n.quand === null ? ` <span class="debrief-fait-ou">pas jouée</span>` : ""}</span><button type="button" class="btn-secondary btn-small" data-debrief-garder="${esc(n.id)}"></button></div>${CampaignPage._texteHtml(n.texte, `debrief-${n.id}`)}</div>`,
        )
        .join("")}</div>${tout}`;
  },
  /** L'état d'un bouton « Garder » se lit dans le texte lui-même : corrigé ou
      effacé à la main, il ne ment pas. */
  _majGarder() {
    const champ = this._el.querySelector('[data-debrief="notes"]');
    const deja = Notebooks.debriefs(this._runId).map((d) => d.texte);
    const notes = this._notes(this._runId);
    let restent = 0;
    for (const b of this._el.querySelectorAll("[data-debrief-garder]")) {
      const n = notes.find((x) => x.id === b.dataset.debriefGarder);
      if (!n) continue;
      const x = this._extrait(n);
      const la = champ.value.includes(x);
      const avant = deja.some((d) => d.includes(x));
      if (!la && !avant) restent++;
      b.disabled = avant;
      b.setAttribute("aria-pressed", String(la || avant));
      b.setAttribute("aria-label", `${avant ? "Déjà au débrief" : la ? "Gardée" : "Garder"} : ${n.nom}`);
      b.textContent = avant ? "Déjà au débrief" : la ? "✓ Gardée" : "Garder";
    }
    const tout = this._el.querySelector('[data-debrief-garder="tout"]');
    if (tout) tout.disabled = !restent;
  },
  _garder(id) {
    const champ = this._el.querySelector('[data-debrief="notes"]');
    const deja = Notebooks.debriefs(this._runId).map((d) => d.texte);
    for (const n of this._notes(this._runId)) {
      if (id !== "tout" && n.id !== id) continue;
      const x = this._extrait(n);
      if (deja.some((d) => d.includes(x))) continue;
      if (!champ.value.includes(x)) champ.value = [champ.value.trim(), x].filter(Boolean).join("\n\n");
      else if (id !== "tout") champ.value = champ.value.replace(x, () => "").replace(/\n{3,}/g, "\n\n").trim();
    }
    this._majGarder();
  },

  /** Ce que le run a laissé, en lecture : l'onglet Clôture dit la même chose
      que le débrief parce qu'il le lit au même endroit. "" si rien. */
  resumeHtml(runId) {
    const esc = CardRenderer._esc;
    const b = this._bilan(runId);
    const { trouves, total } = b.indices;
    const lignes = [
      ...b.gens.map((g) => [Bilan.phrase(g), Bilan.ou(g)].filter(Boolean).join(", ")),
      ...b.avis.map((f) => [Bilan.phrase({ ...f, kind: "avis" }), f.scene].filter(Boolean).join(", ")),
      ...Dire.deRun(runId).flatMap((x) => [
        x.equipe && [Dire.phraseEquipe(x), Dire.source(x.equipe)].join(". "),
        ...x.factions.filter((f) => f.sait).map((f) => `${f.nom} sait ${Savoir.que(x.fait.fact)}`),
      ].filter(Boolean)),
      ...b.horloges.map((h) => `${h.nom} : horloge à ${h.n} sur ${h.max}`),
      ...(trouves.length ? [`${trouves.length} indice${trouves.length > 1 ? "s" : ""} trouvé${trouves.length > 1 ? "s" : ""} sur ${total}`] : []),
    ];
    const notes = this._notes(runId);
    return `${lignes.length ? `<ul class="debrief-resume">${lignes.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}${notes
      .map((n) => `<div class="debrief-prise"><span class="debrief-row-label">${esc(n.nom)}</span>${CampaignPage._texteHtml(n.texte, `cloture-${n.id}`)}</div>`)
      .join("")}`;
  },

  /** Paie par runner pré-remplie depuis le topos rattaché (« 3 000¥ par
      runner » → 3000) ; 0 si aucun topos ou champ vide. */
  _defaultPaie(runId) {
    const topoi = (typeof RunGen !== "undefined" && RunGen.forDossier(runId)) || [];
    const pay = topoi.length ? String(topoi[0].payment || "") : "";
    const n = parseInt(pay.replace(/[^\d]/g, ""), 10);
    return Number.isFinite(n) ? n : 0;
  },

  /* ---- Ce qui s'est joué ---- */
  /** Les scènes du run et ce qu'elles ont retenu. La scène VIVANTE se lit dans
      le suivi : son vieux rangement peut traîner derrière elle. */
  _bilan(runId) {
    const faits = (id) =>
      (Encounter.activeDossierId === id ? Encounter.state : EncounterStore.readBundle(id) || {}).faits || [];
    const scenes = [
      { id: runId, nom: "", faits: faits(runId) },
      ...Dossiers.scenesOf(runId).map((s) => ({ id: s.id, nom: s.name, faits: faits(s.id) })),
    ];
    return Bilan.deRun({ scenes, trame: ScenarioStore.byRun(runId) });
  },
  /** Un sort se décide pour un PNJ dont la fiche existe encore. Les PJ sont
      nommés, jamais jugés ; un esprit ou un drone n'a pas de sort. */
  _aDecider(g) {
    if (g.pj || g.ci) return false;
    const pnj = PnjLookup.find(g.id);
    return !!pnj && !pnj.isPC && !pnj.pcLight && !["spirit", "sprite", "vehicle"].includes(pnj.type);
  },
  /** La campagne du run : c'est là que se règle une horloge. */
  _campagne(runId) {
    let n = Dossiers.get(runId);
    while (n && n.kind !== "campaign") n = n.parentId ? Dossiers.get(n.parentId) : null;
    return n ? n.id : null;
  },

  /** Rangées de boutons : la valeur est le bouton enfoncé, "" si aucun. */
  _choisi(groupe) {
    const b = groupe.querySelector('[aria-pressed="true"]');
    return b ? b.dataset.valeur : "";
  },
  _enfoncer(groupe, valeur) {
    for (const b of groupe.children) b.setAttribute("aria-pressed", String(b.dataset.valeur === valeur));
  },
  /** Retoucher un sort déjà choisi le retire : la personne reste sans suite. */
  _choisir(btn) {
    const groupe = btn.parentElement;
    const { valeur } = btn.dataset;
    const sorts = [...this._el.querySelectorAll("[data-debrief-sort]")];
    const tous = this._el.querySelector('[data-debrief="tous"]');
    if (groupe === tous) for (const s of sorts) this._enfoncer(s, valeur);
    else if (sorts.includes(groupe) && btn.getAttribute("aria-pressed") === "true") this._enfoncer(groupe, null);
    else this._enfoncer(groupe, valeur);
    if (!tous) return;
    const communs = new Set(sorts.map((s) => this._choisi(s)));
    this._enfoncer(tous, communs.size === 1 ? [...communs][0] : null);
  },

  _joueHtml(runId) {
    const esc = CardRenderer._esc;
    const b = this._bilan(runId);
    const jugeables = b.gens.filter((g) => this._aDecider(g));
    const autres = b.gens.filter((g) => !jugeables.includes(g));
    const boutons = (attrs, nom, choix, choisi) =>
      `<span class="debrief-choix" role="group" aria-label="${esc(nom)}" ${attrs}>${choix
        .map((c) => `<button type="button" class="debrief-choix-btn" data-valeur="${c.key}" aria-pressed="${c.key === choisi}">${c.label}</button>`)
        .join("")}</span>`;
    const ligne = (nom, detail, geste) =>
      `<div class="debrief-fait"><span class="debrief-fait-corps"><span class="debrief-row-label">${esc(nom)}</span>${detail ? `<span class="debrief-fait-ou">${esc(detail)}</span>` : ""}</span>${geste}</div>`;

    const sortDe = (g) => {
      const { destin } = PnjLookup.find(g.id);
      return destin && destin.runId === runId ? destin.etat : g.kind === "fuite" ? "fuite" : "adecider";
    };
    const gens = jugeables
      .map((g) => {
        const verbe = g.kind === "fuite" ? "a fui" : "hors de combat";
        return ligne(
          g.nom,
          `${verbe} ${Bilan.ou(g)}`.trim(),
          boutons(`data-debrief-sort="${esc(g.id)}"`, `Sort de ${g.nom}`, Bilan.SORTS, sortDe(g)),
        );
      })
      .join("");
    const communs = new Set(jugeables.map(sortDe));
    const tous =
      jugeables.length > 1
        ? ligne("Tous", "", boutons(`data-debrief="tous"`, "Le même sort pour tous", Bilan.SORTS, communs.size === 1 ? [...communs][0] : null))
        : "";
    const camp = this._campagne(runId);
    const regles = camp ? ChronicleStore.regles(camp) : new Map();
    const horloges = b.horloges
      .map((h) => {
        const cle = `horloge:${h.id}`;
        const ouverte = h.n < h.max;
        const reglee = regles.get(cle) === String(h.n);
        return ligne(
          h.nom,
          ouverte ? `horloge à ${h.n} sur ${h.max}` : "horloge pleine",
          camp && ouverte
            ? boutons(
                `data-debrief-horloge="${esc(cle)}" data-n="${h.n}"`,
                h.nom,
                [
                  { key: "", label: "Reste en suspens" },
                  { key: "1", label: "Réglée" },
                ],
                reglee ? "1" : "",
              )
            : "",
        );
      })
      .join("");
    const ou = Parler.campagne(runId);
    const avis = b.avis
      .filter((f) => Avis.concerne(PnjLookup.find(f.id)))
      .map((f) =>
        ligne(
          f.nom,
          `avis sur l'équipe : ${Bilan.avis(f)}${f.scene ? `, ${f.scene}` : ""}`,
          boutons(`data-debrief-avis="${esc(f.id)}"`, `Avis de ${f.nom} sur l'équipe`, Avis.CRANS, Parler.avisDe(PnjLookup.find(f.id), ou)),
        ),
      )
      .join("");
    const { trouves, total } = b.indices;
    const indices = total
      ? `<details class="play-pli debrief-indices"><summary>${trouves.length} indice${trouves.length > 1 ? "s" : ""} trouvé${trouves.length > 1 ? "s" : ""} sur ${total}</summary>${trouves.length ? `<ul>${trouves.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</details>`
      : "";
    const nommes = autres.length
      ? `<p class="debrief-hint">Aussi : ${autres.map((g) => esc(`${Bilan.phrase(g)}${g.round ? ` (round ${g.round})` : ""}`)).join(", ")}.</p>`
      : "";
    const corps = tous + gens + avis + horloges;
    if (!corps && !indices && !nommes) return "";
    return `<div class="debrief-section-title">Ce qui s'est joué</div>
      ${corps ? `<div class="debrief-faits">${corps}</div>` : ""}${nommes}${indices}`;
  },

  /* ---- Rendu ---- */
  _bodyHtml(runId) {
    const esc = CardRenderer._esc;
    const gens = this._candidats(runId);
    const runName = Dossiers.nameOf(runId) || "run";
    // Un run déjà clos a déjà payé : on ne propose pas la paie deux fois.
    const paie = Dossiers.isClosed(runId) ? 0 : this._defaultPaie(runId);
    const cote = Dossiers.coteOf(runId);

    // Si rien n'a été joué, « pas vu en scène » ne distinguerait personne.
    const joue = gens.some((g) => g.vu);
    const sansEquipe = !gens.some((g) => g.equipe);
    const lieu = Equipe.lieu(runId);
    const teamHtml = `<div class="debrief-section-title">Qui reçoit <span class="debrief-team-count" data-debrief="combien"></span></div>
      <div class="debrief-choix debrief-payes" role="group" aria-label="Qui reçoit la paie et le karma">${gens
        .map((g) => {
          const dit = joue && !g.vu ? "pas vu en scène" : !sansEquipe && !g.equipe ? "hors de l'équipe" : "";
          return `<button type="button" class="debrief-choix-btn" data-debrief-paye="${esc(g.id)}" aria-pressed="true">${esc(g.nom)}${dit ? ` <span class="debrief-paye-dit">${dit}</span>` : ""}</button>`;
        })
        .join("")}</div>
      ${sansEquipe && lieu ? `<p class="debrief-hint">En validant, ils rejoignent l'équipe de « ${esc(Dossiers.nameOf(lieu))} ».</p>` : ""}`;

    // Une ligne par piste chiffrée (devises + réputation d'édition). Nuyens
    // pré-rempli de la paie du topos ; le reste à 0 (le MJ ratifie ce qui bouge).
    const rows = this._tracks()
      .map((t) => {
        const glyph = t.glyph ? ` <span class="debrief-glyph">${esc(t.glyph)}</span>` : "";
        const def = t.key === "nuyen" ? paie : 0;
        return `<label class="cluster cluster--between debrief-row">
          <span class="debrief-row-label">${esc(t.label)}${glyph}</span>
          <input type="number" class="debrief-input" data-debrief-track="${esc(t.key)}" value="${def}" step="1" inputmode="numeric">
        </label>`;
      })
      .join("");

    const repEmpty =
      !((App.editionModule && App.editionModule.reputationTracks) || []).length;
    const repNote = repEmpty
      ? `<p class="debrief-hint">Cette édition ne chiffre pas la réputation — notez les retombées ci-dessous.</p>`
      : "";

    return `<div class="stack debrief-lead">
        <span class="cluster cluster--between"><span class="debrief-run">${cote ? `<span class="debrief-cote">${esc(cote.text)}</span> ` : ""}${esc(runName)}</span>${Dossiers.isClosed(runId) ? `<span class="tampon">Clos</span>` : ""}</span>
        <span class="debrief-sub">Rien ne s'applique avant votre validation.</span>
      </div>
      ${this._joueHtml(runId)}
      ${this._suHtml(runId)}
      ${gens.length
        ? `${teamHtml}
      <div class="debrief-section-title">Paie &amp; progression <span class="debrief-team-count">pour chacun</span></div>
      <div class="stack stack--tight debrief-tracks">${rows}</div>`
        : `<p class="debrief-warn">Ni paie ni karma : aucun PJ dans l'équipe. Elle se compose sur la page de campagne.</p>`}
      ${repNote}
      ${this._notesHtml(runId)}
      ${this._relationsHtml(runId)}
      <div class="debrief-section-title">Ce que le run a laissé</div>
      ${this._beatsHtml(runId)}
      <p class="debrief-hint">Contact grillé ou gagné, corpo fâchée, faveur due… — ce texte rejoint le carnet du run, daté.</p>
      <textarea class="debrief-notes" data-debrief="notes" rows="5" placeholder="Ex. « Le fixer Hachette est grillé ; la decker Ø-Mercy nous doit une faveur ; Ares a ouvert un dossier sur l'équipe. »"></textarea>`;
  },

  /** Ce qui s'est su : relu, jamais deviné. Une faction n'apprend que si l'un
      des siens a entendu ET que le meneur le dit. */
  _suHtml(runId) {
    const esc = CardRenderer._esc;
    const su = Dire.deRun(runId);
    if (!su.length) return "";
    const ligne = (texte, detail, geste = "") =>
      `<div class="debrief-fait"><span class="debrief-fait-corps"><span class="debrief-row-label">${esc(texte)}</span>${detail ? `<span class="debrief-fait-ou">${esc(detail)}</span>` : ""}</span>${geste}</div>`;
    const lignes = su.flatMap((x) => [
      x.equipe
        ? ligne(`${Dire.phraseEquipe(x)}.`, Dire.source(x.equipe))
        : ligne(`${Dire.enumerer(x.entendu, false).texte} ${x.entendu.length > 1 ? "savent" : "sait"} ${Savoir.que(x.fait.fact)}.`, "L'équipe n'était pas là"),
      ...x.factions.map((f) =>
        ligne(
          `${f.nom} l'apprend ?`,
          `${Dire.enumerer(f.siens, false).texte} ${f.siens.length > 1 ? "l'ont" : "l'a"} entendu`,
          `<span class="debrief-choix" role="group" aria-label="${esc(f.nom)} l'apprend ?" data-debrief-su="${esc(f.cle)}" data-fait="${esc(x.fait.id)}">${[["1", "Oui"], ["", "Non"]]
            .map(([v, l]) => `<button type="button" class="debrief-choix-btn" data-valeur="${v}" aria-pressed="${f.sait ? v === "1" : false}">${l}</button>`)
            .join("")}</span>`,
        ),
      ),
    ]);
    return `<div class="debrief-section-title">Ce qui s'est su</div><div class="debrief-faits">${lignes.join("")}</div>`;
  },

  /** Racine de campagne d'un run (remontée `parentId`) — la portée des arêtes
      de stance grillé/redevable (elles valent pour toute la campagne). */
  _campaignRoot(runId) {
    return Dossiers.rootOf(runId);
  },

  /** VIS-12 (P6) / Trame S6 — « Moments clés » : les bangs des scènes VISITÉES
      de la trame du run (pull `WorldState.beatsForRun`), teintés espoir↑ / peur↓.
      Lecture seule (aucune saisie, aucun handler) ; absent si aucun beat — donc
      inerte tant qu'aucune scène à bang n'a été traversée. */
  _beatsHtml(runId) {
    const esc = CardRenderer._esc;
    const beats =
      typeof WorldState !== "undefined" ? WorldState.beatsForRun(runId) : [];
    if (!beats.length) return "";
    const rows = beats
      .map((b) => {
        const tone = b.arrow === "hope" ? "is-hope" : b.arrow === "fear" ? "is-fear" : "";
        const glyph = b.arrow === "hope" ? "↑" : b.arrow === "fear" ? "↓" : "◆";
        const scene = b.title ? `<span class="debrief-beat-scene">${esc(b.title)}</span>` : "";
        const bang = b.bang ? `<span class="debrief-beat-bang">${esc(b.bang)}</span>` : "";
        const sep = scene && bang ? " — " : "";
        return `<li class="cluster debrief-beat ${tone}"><span class="debrief-beat-arrow" aria-hidden="true">${glyph}</span> ${scene}${sep}${bang}</li>`;
      })
      .join("");
    return `<ul class="stack debrief-beats">${rows}</ul>`;
  },

  /** VIS-12 (P3c) — « Relations de campagne » : marquer chaque contact connu
      grillé (⚑, ne reviendra plus) ou redevable (★, vous doit une faveur). Lu de
      `WorldState.factsFor(racine).contacts` (stance pré-remplie) ; écrit en arêtes
      au `_apply`. Section absente si l'équipe n'a aucun contact connu. */
  _relationsHtml(runId) {
    const esc = CardRenderer._esc;
    const contacts =
      typeof WorldState !== "undefined"
        ? WorldState.factsFor(this._campaignRoot(runId)).contacts
        : [];
    if (!contacts.length) return "";
    // Réutilise des classes existantes (0 CSS neuve, `shadows-contacts.css` étant
    // contendu) : layout `.debrief-row`, état actif via `.btn-primary` vs
    // `.btn-secondary` (swappé au clic).
    const rows = contacts
      .map((c) => {
        const cls = (v) => "btn-small " + ((c.stance || "") === v ? "btn-primary" : "btn-secondary");
        const rel = c.relation ? ` (${esc(c.relation)})` : "";
        return `<div class="cluster cluster--between debrief-row debrief-rel-row" data-contact="${esc(c.id)}">
          <span class="debrief-row-label">${esc(c.name)}${rel}</span>
          <span class="debrief-rel-stances">
            <button type="button" class="${cls("")}" data-debrief-stance="">neutre</button>
            <button type="button" class="${cls("favor")}" data-debrief-stance="favor">★ doit</button>
            <button type="button" class="${cls("burned")}" data-debrief-stance="burned">⚑ grillé</button>
          </span>
        </div>`;
      })
      .join("");
    return `<div class="debrief-section-title">Relations de campagne</div>
      <p class="debrief-hint">Un contact grillé ne sera plus proposé ; un contact qui vous doit une faveur peut resurgir.</p>
      <div class="debrief-relations" data-debrief="relations">${rows}</div>`;
  },

  /* ---- Application (via UI + Notebooks, jamais de Storage direct) ---- */
  _apply() {
    const runId = this._runId;
    if (!runId) return;
    const overlay = this._el;
    const team = [...overlay.querySelectorAll('[data-debrief-paye][aria-pressed="true"]')].map((b) => b.dataset.debriefPaye);
    const runName = Dossiers.nameOf(runId) || "run";
    const reason = `Débrief · ${runName}`;
    const defaire = []; // de quoi retirer CE débrief, d'un bloc

    // 0. Ce qui s'est joué → sort des adversaires, horloges réglées.
    let sorts = 0;
    for (const el of overlay.querySelectorAll("[data-debrief-sort]")) {
      const id = el.dataset.debriefSort;
      const avant = (PnjLookup.find(id) || {}).destin || null;
      const etat = this._choisi(el);
      if ((avant ? avant.etat : "") === etat) continue;
      UI.setDestin(id, etat ? { etat, runId, quand: new Date().toISOString() } : null);
      defaire.push(() => UI.setDestin(id, avant));
      sorts++;
    }
    const ou = Parler.campagne(runId);
    for (const el of overlay.querySelectorAll("[data-debrief-avis]")) {
      const pnj = PnjLookup.find(el.dataset.debriefAvis);
      const avant = pnj && Parler.avisDe(pnj, ou);
      const apres = this._choisi(el) || null;
      if (!pnj || avant === apres) continue;
      Parler.poser(pnj, apres, ou);
      Parler._rafraichir(pnj);
      defaire.push(() => {
        Parler.poser(pnj, avant, ou);
        Parler._rafraichir(pnj);
      });
      sorts++;
    }
    const camp = this._campagne(runId);
    for (const el of overlay.querySelectorAll("[data-debrief-horloge]")) {
      const cle = el.dataset.debriefHorloge;
      const avant = ChronicleStore.regles(camp).get(cle) ?? null;
      const apres = this._choisi(el) ? el.dataset.n : null;
      if ((avant === el.dataset.n) === !!apres) continue;
      ChronicleStore.regler(camp, cle, apres);
      defaire.push(() => ChronicleStore.regler(camp, cle, avant));
      sorts++;
    }

    for (const el of overlay.querySelectorAll("[data-debrief-su]")) {
      const { debriefSu: cle, fait } = el.dataset;
      const avant = Savoir.lire(cle, fait);
      const oui = this._choisi(el) === "1";
      if (oui === Savoir.sait(cle, fait)) continue;
      if (oui) Savoir.apprendre(cle, fait, { ou: Dossiers.nameOf(runId) || "" });
      else Savoir.remettre(cle, fait, null);
      defaire.push(() => Savoir.remettre(cle, fait, avant));
      sorts++;
    }

    // Équipe jamais composée : ceux qu'on paie sont ceux qui ont joué, ils en sont.
    const rattacher = Equipe.ids(runId).length ? [] : team;

    // 1. Bascules chiffrées → une écriture datée par PJ (team-wide). Solde
    //    dérivé, réversible depuis la carte. `UI` persiste et rafraîchit.
    let written = 0;
    if (team.length) {
      for (const input of overlay.querySelectorAll("[data-debrief-track]")) {
        const delta = parseInt(input.value, 10);
        if (!Number.isFinite(delta) || delta === 0) continue;
        const res = input.dataset.debriefTrack;
        for (const pjId of team) {
          const e = UI.addLedgerEntry(pjId, res, delta, reason);
          if (!e) continue;
          defaire.push(() => UI.removeLedgerEntry(pjId, e.ts));
          written++;
        }
      }
    }

    // 2. Bascule narrative → paragraphe daté ajouté au carnet du run (Notebooks
    //    route via Storage). Titre « ## » dans le doc, jamais un sous-blob.
    const notesEl = overlay.querySelector('[data-debrief="notes"]');
    const notes = (notesEl && notesEl.value.trim()) || "";
    if (notes) {
      const avant = Notebooks.get(runId);
      Notebooks.ajouterDebrief(runId, notes);
      const ajout = Notebooks.get(runId).slice(avant.length);
      // Le carnet a pu être complété depuis : on ne retire que notre section.
      defaire.push(() => Notebooks.set(runId, Notebooks.get(runId).replace(ajout, () => "")));
    }

    // 3. Relations de campagne (P3c) → arêtes favor/burned scopées à la campagne
    //    (`from` = racine). On retire les deux types puis on repose le choisi ;
    //    « neutre » efface. WorldState les relira comme `stance`.
    let relChanged = 0;
    if (typeof RelationsStore !== "undefined") {
      const root = this._campaignRoot(runId);
      for (const row of overlay.querySelectorAll('[data-debrief="relations"] .debrief-rel-row')) {
        const cid = row.dataset.contact;
        const active = row.querySelector("[data-debrief-stance].btn-primary");
        const stance = active ? active.dataset.debriefStance : "";
        const avant = [
          ...RelationsStore.edgesWhere({ from: root, to: cid, type: "favor" }),
          ...RelationsStore.edgesWhere({ from: root, to: cid, type: "burned" }),
        ];
        const had = avant.length;
        // `since` = depuis quand. Un débrief qui ne change rien ne rajeunit pas la rancune.
        const meme = avant.find((e) => e.type === stance);
        const since = meme ? meme.since : new Date().toISOString();
        RelationsStore.removeWhere({ from: root, to: cid, type: "favor" });
        RelationsStore.removeWhere({ from: root, to: cid, type: "burned" });
        if (stance) RelationsStore.upsert({ from: root, to: cid, type: stance, ...(since ? { since } : {}) });
        if (stance || had) relChanged++;
        defaire.push(() => {
          RelationsStore.removeWhere({ from: root, to: cid, type: "favor" });
          RelationsStore.removeWhere({ from: root, to: cid, type: "burned" });
          for (const e of avant) RelationsStore.upsert(e);
        });
      }
    }

    // 4. CLÔTURE — arbitrage utilisateur (2026-07-31) : faire le débrief EST le
    //    geste de fin d'un run. Le run s'ouvrait (`RunGen.toDossier`) sans que
    //    rien ne le ferme, donc l'index montrait à jamais des runs joués il y a
    //    six mois comme s'ils tournaient encore. Aucun geste neuf à apprendre :
    //    la clôture SUIT le débrief au lieu de s'ajouter à côté.
    //    Volontairement APRÈS les trois écritures : un débrief vide ne clôt
    //    rien (le MJ a ouvert la modale par curiosité, pas pour finir le run).
    const wroteSomething = !!(sorts || written || notes || relChanged);
    // Un run clos n'a plus de scène en cours : on la range avant de clore.
    const vivante = wroteSomething && Encounter.sceneStatus(runId) === "live" ? Encounter.activeDossierId : null;
    if (vivante) {
      Encounter.stash(runId);
      defaire.push(() => {
        // Rendue à l'écran seulement si la place est libre ; sinon elle reste rangée.
        if (!Encounter.activeDossierId && !Encounter.state.combatants.length) return Encounter.restore(vivante);
      });
    }
    if (wroteSomething)
      for (const pjId of rattacher) {
        const lieu = Equipe.rejoindre(pjId, runId);
        if (lieu) defaire.push(() => Equipe.quitter(pjId, lieu));
      }
    const closed = wroteSomething && !Dossiers.isClosed(runId) && Dossiers.closeRun(runId);

    this.hide();

    if (wroteSomething) {
      // Tout se défait d'un geste, y compris un second débrief sur un run clos.
      toastUndo(closed ? `« ${runName} » est débriefé et clos.` : `Débrief de « ${runName} » enregistré.`, async () => {
        if (closed) Dossiers.closeRun(runId, false);
        for (const f of defaire.reverse()) await f();
        if (typeof Play !== "undefined") Play.render();
        DossierBar.refresh();
        toast(closed ? `Débrief retiré, « ${runName} » est rouvert.` : "Débrief retiré.");
      }, 10000);
      if (typeof Play !== "undefined") Play.render();
      DossierBar.render();
    } else {
      toast("Rien à enregistrer — aucune bascule saisie.");
    }
  },

  _ensure() {
    if (this._el) return this._el;
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay debrief-overlay";
    overlay.id = "debrief-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "debrief-title");
    // Réutilise la coquille .modal-overlay/.modal (thème par édition hérité).
    overlay.innerHTML = `
      <div class="modal debrief-modal">
        <div class="cluster modal-header">
          <span class="modal-title" id="debrief-title">Débrief de séance</span>
          <button class="modal-close" data-debrief-action="cancel" aria-label="Fermer">✕</button>
        </div>
        <div class="modal-body debrief-body" data-debrief="body"></div>
        <div class="cluster cluster--end modal-footer">
          <button class="btn-secondary" data-debrief-action="cancel">Annuler</button>
          <button class="btn-primary" data-debrief-action="apply">Valider le débrief</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener("input", (e) => {
      if (e.target.matches('[data-debrief="notes"]')) this._majGarder();
    });
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) {
        this.hide();
        return;
      }
      const paye = e.target.closest("[data-debrief-paye]");
      if (paye) {
        paye.setAttribute("aria-pressed", String(paye.getAttribute("aria-pressed") !== "true"));
        this._majPayes();
        return;
      }
      const garder = e.target.closest("[data-debrief-garder]");
      if (garder) {
        this._garder(garder.dataset.debriefGarder);
        return;
      }
      const choix = e.target.closest(".debrief-choix-btn");
      if (choix) {
        this._choisir(choix);
        return;
      }
      // P3c : sélection exclusive de la stance d'un contact (neutre/favor/burned).
      const stanceBtn = e.target.closest("[data-debrief-stance]");
      if (stanceBtn) {
        const row = stanceBtn.closest(".debrief-rel-row");
        if (row)
          row.querySelectorAll("[data-debrief-stance]").forEach((b) => {
            b.classList.toggle("btn-primary", b === stanceBtn);
            b.classList.toggle("btn-secondary", b !== stanceBtn);
          });
        return;
      }
      const btn = e.target.closest("[data-debrief-action]");
      if (!btn) return;
      if (btn.dataset.debriefAction === "cancel") this.hide();
      else if (btn.dataset.debriefAction === "apply") this._apply();
    });
    // Échap ferme (annule). Pas de raccourci « Entrée valide » : la zone de
    // notes a besoin des retours à la ligne.
    document.addEventListener("keydown", (e) => {
      if (!overlay.classList.contains("open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        this.hide();
      }
    });
    this._el = overlay;
    return overlay;
  },
};

// Pont couche 5 (migration modules ES) — retiré en fin de migration.
window.Debrief = Debrief;
