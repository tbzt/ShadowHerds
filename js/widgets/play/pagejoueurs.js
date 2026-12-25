"use strict";

/* ============================================================
   PAGE JOUEURS — la feuille qu'on aperçoit, imprime et enregistre.

   Partagé par le briefing et les pièces. L'aperçu EST ce qui part : une seule
   page, dans une iframe sans script, où l'app et ses textes MJ n'entrent pas.
   Ne sait rien de ce que la page raconte.
   ============================================================ */
import { CardRenderer } from "../card/cardrenderer.js";

const A4_LARGEUR = 794; // 210 mm à 96 ppp
const A4_HAUTEUR = 1123; // 297 mm

export const PageJoueurs = {
  /** Feuille de style complète du fichier : `styles` (dans `css/`) + les
      `@font-face` utiles de `css/fonts.css`, fontes embarquées. Une fonte
      absente n'empêche rien : la page retombe sur celle du système. */
  async feuille(fontes, styles = ["briefing"]) {
    const texte = async (url) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${url} : ${r.status}`);
      return r.text();
    };
    const [faces, ...regles] = await Promise.all(["fonts", ...styles].map((n) => texte(`css/${n}.css`)));
    const blocs = faces.match(/@font-face\s*{[^}]*}/g) || [];
    const embarquees = await Promise.all(
      fontes.map(async (nom) => {
        const bloc = blocs.find((b) => b.includes(`/${nom}.woff2`));
        if (!bloc) return "";
        try {
          const r = await fetch(`assets/fonts/${nom}.woff2`);
          if (!r.ok) return "";
          return bloc.replace(/url\([^)]*\)/, `url(${await this._data(await r.blob())})`);
        } catch {
          return "";
        }
      }),
    );
    return embarquees.join("\n") + regles.join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  },
  _data(blob) {
    return new Promise((ok, ko) => {
      const l = new FileReader();
      l.onload = () => ok(l.result.replace(/^data:[^;]*/, "data:font/woff2"));
      l.onerror = ko;
      l.readAsDataURL(blob);
    });
  },

  /** L'aperçu : l'alerte au-dessus, la feuille dessous. */
  apercuHtml(titre) {
    return `<div class="brief-apercu">
            <p class="brief-alerte" data-brief="alerte" role="status" hidden></p>
            <div class="brief-feuille" data-brief="feuille">
              <iframe title="${titre}" sandbox="allow-same-origin allow-modals" tabindex="-1"></iframe>
            </div>
          </div>`;
  },
  /** Met la feuille à l'échelle de sa colonne. Rend `true` si elle déborde
      d'une page, `null` si elle n'est pas encore là. */
  mesurer(el) {
    const cadre = el.querySelector(".brief-apercu iframe");
    const page = cadre.contentDocument?.querySelector(".b-page");
    const place = el.querySelector(".brief-apercu").clientWidth;
    if (!page || !place) return null;
    const h = page.scrollHeight;
    const k = Math.min(1, place / A4_LARGEUR);
    cadre.style.height = `${h}px`;
    cadre.style.transform = `scale(${k})`;
    const feuille = el.querySelector('[data-brief="feuille"]');
    feuille.style.width = `${A4_LARGEUR * k}px`;
    feuille.style.height = `${h * k}px`;
    return h > A4_HAUTEUR + 1;
  },

  /** Deux boutons, l'un enfoncé. */
  choix(action, attrs, on, [oui, non] = ["Joueurs", "MJ"], nom = "") {
    const b = (v, t) =>
      `<button type="button" class="chip${v === on ? " is-active" : ""}" data-action="${action}" ${attrs} data-on="${v ? 1 : 0}" aria-pressed="${v === on}">${t}</button>`;
    return `<div class="brief-choix" role="group" aria-label="${CardRenderer._esc(nom)}">${b(true, oui)}${b(false, non)}</div>`;
  },

  /** Imprime l'aperçu, que `rafraichir` remet à jour d'abord : une frappe
      toute fraîche ne doit pas manquer au papier. */
  imprimer(cadre, rafraichir) {
    cadre.addEventListener(
      "load",
      async () => {
        const doc = cadre.contentDocument;
        await doc.fonts?.ready;
        await Promise.all([...doc.images].map((i) => i.decode().catch(() => {})));
        cadre.contentWindow.focus();
        cadre.contentWindow.print();
      },
      { once: true },
    );
    rafraichir();
  },
  enregistrer(html, nom) {
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
