"use strict";

/* ============================================================
   INSTALL — poser l'app sur l'écran d'accueil (`assets/manifest.json`).
   ------------------------------------------------------------
   Trois cas, dits dans Paramètres et nulle part ailleurs (l'app ne réclame
   jamais d'être installée) :
     · le navigateur sait demander (Chrome, Edge, Android) → un bouton ;
     · iPhone et iPad : Apple ne laisse aucun site le demander → le geste.
       L'app installée y a son PROPRE stockage, vide au départ : il faut le
       dire avant, sinon le MJ croit avoir perdu ses fiches ;
     · les autres → le menu du navigateur.
   Une fois dans l'app installée, il n'y a plus rien à proposer.
   ============================================================ */
export const Install = {
  _demande: null, // l'invite du navigateur, gardée jusqu'au clic
  _faite: false,
  _onChange: null,

  init({ onChange } = {}) {
    this._onChange = onChange || null;
  },
  /** Déjà dans l'app installée, ou installée à l'instant. */
  installee() {
    return this._faite || navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  },
  _apple() {
    // Un iPad récent se présente comme un Mac ; aucun Mac n'a d'écran tactile.
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  },
  /** "bouton" | "apple" | "menu" | null (rien à proposer). */
  mode() {
    if (this.installee()) return null;
    if (this._demande) return "bouton";
    return this._apple() ? "apple" : "menu";
  },

  async demander() {
    const d = this._demande;
    if (!d) return;
    this._demande = null; // une invite ne sert qu'une fois
    d.prompt();
    await d.userChoice;
    this._changer();
  },
  _changer() {
    if (this._onChange) this._onChange();
  },
};

// Écouté dès le chargement du module : le navigateur n'annonce qu'une fois.
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // pas de bandeau du navigateur : le bouton attend dans Paramètres
  Install._demande = e;
  Install._changer();
});
window.addEventListener("appinstalled", () => {
  Install._faite = true;
  Install._demande = null;
  Install._changer();
});
