"use strict";

/* ============================================================
   IMAGE — copier une image dans l'app, réduite.
   ------------------------------------------------------------
   Tout repasse par un canevas : la copie perd l'adresse d'origine et les
   informations cachées d'une photo (lieu, appareil, date). C'est voulu : ce qui
   sort d'ici peut être donné aux joueurs. Feuille : ne dépend de rien.
   ============================================================ */
export const Images = {
  COTE: 900, // px, le plus grand côté
  POIDS: 130000, // caractères de l'adresse `data:`, soit une centaine de Ko

  /** `source` : un fichier choisi, ou l'adresse d'une image. Rend une adresse
      `data:` ; échoue si l'image est illisible ou si son site refuse la copie. */
  async copier(source) {
    const fichier = source instanceof Blob;
    const url = fichier ? URL.createObjectURL(source) : String(source || "");
    try {
      const img = new Image();
      if (/^https?:/i.test(url)) img.crossOrigin = "anonymous";
      await new Promise((ok, ko) => {
        const garde = setTimeout(() => ko(new Error("Image trop longue à venir.")), 15000);
        img.onload = () => (clearTimeout(garde), ok());
        img.onerror = () => (clearTimeout(garde), ko(new Error("Image illisible.")));
        img.src = url;
      });
      return this._reduire(img);
    } finally {
      if (fichier) URL.revokeObjectURL(url);
    }
  },

  _reduire(img) {
    const [l, h] = [img.naturalWidth, img.naturalHeight];
    if (!l || !h) throw new Error("Image illisible.");
    let k = Math.min(1, this.COTE / Math.max(l, h));
    for (;;) {
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(l * k));
      c.height = Math.max(1, Math.round(h * k));
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; // la transparence deviendrait noire en JPEG
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.82, 0.7, 0.55]) {
        const data = c.toDataURL("image/jpeg", q);
        if (data.length <= this.POIDS || (q === 0.55 && Math.max(c.width, c.height) < 300)) return data;
      }
      k *= 0.8;
    }
  },
};
