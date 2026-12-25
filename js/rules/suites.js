"use strict";

/* ============================================================
   SUITES — et s'ils refusent, doublent le client, se font prendre ?
   ------------------------------------------------------------
   Données pures. Par intrigue (`INTRIGUES`, même id), une fonction du même
   contexte qui rend trois réponses, chacune `[ce qui se passe, par où ça
   repart]`. Rien n'est stocké : `Affaire.suites` les relit du tirage.

   Règles d'écriture :
     - la seconde phrase met quelqu'un de NOMMÉ devant l'équipe, avec une raison
       d'agir : c'est par là que l'histoire repart ;
     - `f` tire des variantes au hasard, que rien ne retient : ne jamais citer
       ici un détail qui n'en est qu'une ;
     - jamais « de les » ni « à les » devant un verbe : `Affaire` contracte ;
     - une faction se dit derrière « chez » : son nom est parfois au pluriel ;
     - même français que les intrigues : ce qui se passe, sans image ni chute.
   ============================================================ */
const le = (X) => (X.f ? "la" : "le");
const maj = (s) => s[0].toUpperCase() + s.slice(1);

export const SUITES = {
  "cible-refuse": ({ C, V, A, P }) => ({
    refuse: [`Samedi, ${C.c} envoie des gens moins scrupuleux. ${P.c} les voit arriver.`, `Un contact rappelle l'équipe : ${V.c} cherche des gardes du corps.`],
    double: [`${C.c} ne peut pas se plaindre sans avouer qui a écrit l'appel au secours. ${C.Il} engage donc une autre équipe.`, `${V.c} apprend quand elle doit venir et propose aux runners de lui tendre un piège.`],
    pris: [`${A.c} ne comprend pas ce que l'équipe vient faire là. ${A.Il} montre l'appel au secours à ${V.c} et lui demande qui l'a écrit.`, `${A.Il} libère l'équipe si elle accepte de dire à ${C.c} que ${V.c} est mort${V.e}.`],
  }),
  "deux-clients": ({ C, A, P, O }) => ({
    refuse: [`L'équipe engagée par ${P.c} vole ${O.le} la même nuit. Trois jours plus tard, l'affaire est dans la presse.`, `${C.c} revient avec une bien meilleure offre : ${C.il} veut savoir qui a payé l'autre équipe.`],
    double: [`${C.c} apprend que ${O.le} est à vendre et envoie des tueurs récupérer la preuve.`, `${P.c} propose une planque à l'équipe, en échange d'une copie ${O.la}.`],
    pris: [`${A.c} attendait deux équipes et veut savoir pour qui travaille celle-ci.`, `${A.Il} libère l'équipe si elle transmet son prix à ${C.c}, et garde son matériel jusqu'à la réponse.`],
  }),
  innocents: ({ C, V, A, T, P, O, k }) =>
    k === "P"
      ? {
          refuse: [`${P.c} se débarrasse de ${V.c} et prend sa place. Il n'y a plus de repas, et les loyers doublent.`, `${T.c} vient trouver l'équipe : les quarante personnes se sont cotisées pour l'engager.`],
          double: [`${C.c} a payé pour rien et raconte partout que l'équipe s'est laissé acheter.`, `${V.c} offre un logement à l'équipe et lui demande de garder ${P.c} à l'œil.`],
          pris: [`${A.c} veut savoir qui menace ses revenus. ${V.c} s'interpose et demande qu'on ne fasse pas de mal à l'équipe.`, `${A.c} libère l'équipe si elle lui garantit sa part, avec ou sans ${V.c}. ${P.c} saute sur l'occasion.`],
        }
      : {
          refuse: [`${C.c} engage quelqu'un d'autre. Dimanche soir, l'installation s'arrête, et la clinique n'a plus de courant.`, `${T.c} appelle l'équipe en pleine nuit : il faut évacuer les patients.`],
          double: [`${O.Le} fonctionne toujours, et ${C.c} perd le marché. Mais on l'avait prévenu${C.e} du raccordement, et ${C.il} ne veut surtout pas que ça se sache.`, `${A.c} a remarqué l'équipe. ${A.Il} lui propose le double pour ne couper que la clinique.`],
          pris: [`${A.c} montre à l'équipe le raccordement de la clinique. ${A.Il} cherchait justement un moyen de s'en débarrasser.`, `${A.Il} libère l'équipe si elle coupe elle-même le courant. ${P.c} et ses patients sont encore à l'intérieur.`],
        },
  "faire-taire": ({ C, V, A, P, obj }) => ({
    refuse: [`${C.c} engage une équipe moins regardante. ${V.c} n'a plus que deux jours devant ${V.f ? "elle" : "lui"}.`, `${P.c} apprend que l'équipe a refusé et veut savoir pourquoi. ${P.Il} lui demande de protéger ${V.c} jusqu'à la publication.`],
    double: [
      obj === "liquidation"
        ? `${C.c} croit ${V.c} mort${V.e}, mais réclame une preuve. Peu après, ${C.il} tombe sur son témoignage dans la presse.`
        : `${C.c} ne croit pas que ${V.c} soit introuvable. Le lendemain, ${C.il} met aussi à prix la tête des runners.`,
      `${V.c} révèle à l'équipe où se trouve la preuve. Elle peut faire chanter ${C.c}, ou ${le(C)} dénoncer.`,
    ],
    pris: [`${A.c} veut savoir qui paie l'équipe. Le nom d'un client fortuné l'intéresse plus que des cadavres.`, `Si l'équipe lui donne ${C.c}, ${A.il} l'envoie lui vendre la preuve et prend la moitié de l'argent.`],
  }),
  "client-coupable": ({ C, A, T, P, O, mand }) => ({
    refuse: [`Vendredi, ${C.c} fait accuser ${T.c}, qui a participé à la livraison.`, `${T.c} s'enfuit avec sa famille et cherche une équipe pour passer la frontière. En échange, ${T.il} dira qui a vendu ${O.le}.`],
    double: [`${C.c} tient enfin ses voleurs. Vendredi, ${C.il} donne le nom des runners à ${mand.n}.`, `${P.c} a gardé le message de vente. ${P.Il} le confie à l'équipe si elle fait tomber ${C.c}.`],
    pris: [`${A.c} ne comprend pas qu'on vienne lui prendre ce qu'${A.il} a payé, et montre la facture.`, `${A.Il} remet ${O.le} à l'équipe si elle lui rapporte son argent, ou si elle lui livre ${C.c}.`],
  }),
  "colis-vivant": ({ C, A, P, tiers }) => ({
    refuse: [`${C.c} engage un chauffeur qui ne pose pas de questions. Il entend du bruit à l'arrière, prend peur et abandonne le camion.`, `${P.c} se retrouve seul${P.e} sur la route avec le caisson, dont la réfrigération faiblit. ${P.Il} appelle à l'aide.`],
    double: [`La livraison n'arrive jamais chez ${tiers.n}. ${C.c} rejette la faute sur l'équipe et donne son nom.`, `La personne enfermée dans le caisson se réveille. Elle a entendu ${C.c} parler et peut ${le(C)} reconnaître.`],
    pris: [`${A.c} vérifie d'abord l'état du caisson, et ne s'occupe de l'équipe qu'ensuite.`, `${A.Il} libère l'équipe si elle lui donne l'adresse de livraison.`],
  }),
  "objet-faux": ({ C, A, P, O }) => ({
    refuse: [`${C.c} engage des amateurs, qui rapportent la copie. Samedi, l'accord de paix échoue devant tout le monde.`, `Dimanche, ${C.c} revient voir l'équipe. ${C.Il} veut l'original et le nom du faussaire.`],
    double: [`L'équipe garde ${O.le} pour ${O.lui} vendre. Le premier acheteur sérieux découvre que c'est une copie.`, `${P.c} apprend que sa copie circule. ${P.Il} propose l'adresse de l'original en échange du silence de l'équipe.`],
    pris: [`${A.c} est très ${A.f ? "fière" : "fier"} de sa pièce et en vante la valeur. ${A.Il} ne l'a jamais fait expertiser par quelqu'un d'autre que ${P.c}.`, `Si l'équipe lui met la puce à l'oreille, ${A.il} la libère à condition qu'elle lui ramène ${P.c}.`],
  }),
  "autre-equipe": ({ C, V, A, P, tiers }) => ({
    refuse: [`${P.c} finit par donner l'assaut, et l'opération tourne mal. ${V.c} s'enfuit seul${V.e} dans la nuit.`, `${V.c} cherche une équipe à qui se fier. Les runners sont les seuls à avoir refusé ce contrat.`],
    double: [`${P.c} paie l'équipe et repart avec ${V.c} sans avoir combattu. ${C.c} attend toujours.`, `En chemin, ${V.c} a eu le temps de révéler quelques chiffres à l'équipe. ${maj(tiers.n)} ${tiers.a === "ont" ? "l'apprennent et veulent" : "l'apprend et veut"} la faire taire.`],
    pris: [`${A.c} se demande s'${A.il} peut tirer de l'argent de l'équipe, puisque personne ne paie plus pour ${V.c}.`, `${A.Il} libère tout le monde si on règle ce qui lui est dû. Mais ${P.c} l'apprend et peut payer avant l'équipe.`],
  }),
  "cible-ruinee": ({ C, V, A }) => ({
    refuse: [`${V.c} a entendu parler de l'équipe et l'invite quand même à sa réception de samedi.`, `${V.Il} lui propose une affaire en or. Cette fois, c'est ${V.f ? "elle" : "lui"} qui essaie de plumer les runners.`],
    double: [`${C.c} s'est déjà fait voler une fois, et ne le supporte pas une deuxième. ${C.Il} paie quelqu'un pour retrouver l'équipe.`, `${V.c} propose aux runners de s'associer. ${V.Il} sait qui a vraiment de l'argent dans cette histoire : ${A.c}.`],
    pris: [`${A.c} prend les runners pour des amis de ${V.c} et leur réclame la dette.`, `${A.Il} les laisse partir s'ils récupèrent discrètement la voiture et les bijoux avant samedi.`],
  }),
  "deja-plumee": ({ C, V, A, P }) => ({
    refuse: [`Dimanche, ${P.c} disparaît avec l'argent. Lundi, ${A.c} vérifie les comptes, et ${V.c} doit se cacher.`, `${A.c} promet dix pour cent de la somme à qui retrouvera ${P.c}. ${C.c} sait où ${P.il} se réfugie d'habitude.`],
    double: [`${C.c} voulait surtout que ${P.c} perde tout, et ne poursuit pas l'équipe. En revanche, ${A.c} découvre ce qui manque.`, `${P.c} se retrouve sans rien. ${P.Il} propose à l'équipe de s'enfuir ensemble dimanche et de partager ce qu'il reste à prendre.`],
    pris: [`${A.c} demande ce que l'équipe veut à ${V.c}, qui jure que les comptes sont justes.`, `Si l'équipe lui dit qu'il manque de l'argent, ${A.c} lui laisse jusqu'à lundi pour le retrouver.`],
  }),
  "client-attaque": ({ C, V, A, P }) => ({
    refuse: [`${C.c} engage des gardes moins curieux. L'attaque est toujours prévue jeudi soir.`, `Mercredi, ${P.c} envoie à l'équipe le discours prévu pour vendredi. C'est l'éloge funèbre de ${V.c}.`],
    double: [`${C.c} ne peut pas se plaindre sans se trahir. ${C.Il} demande aux tueurs d'éliminer aussi l'équipe.`, `${A.c} propose d'héberger ${V.c} jusqu'à la signature, avec ses gardes du corps.`],
    pris: [`${A.c} ne veut aucun mal à ${V.c}. ${A.Il} demande à l'équipe pourquoi la porte de la cour ne sera pas gardée jeudi soir.`, `Si elle joue franc jeu, ${A.il} la renvoie auprès de ${V.c} avec quatre hommes en renfort.`],
  }),
  "victime-lettres": ({ C, V, A, P }) => ({
    refuse: [`${V.c} écrit une quatrième lettre, encore plus menaçante. ${C.c} engage d'autres gardes.`, `${P.c} cherche quelqu'un pour l'aider dans ses recherches. On lui donne le nom de l'équipe.`],
    double: [`L'équipe vend ce qu'elle sait à ${A.c}, qui apprend l'existence d'un témoin. ${V.c} est en danger de mort.`, `${P.c} comprend que l'équipe a parlé. ${P.Il} ne cherche pas à se venger, mais veut savoir où chercher.`],
    pris: [`${A.c} veut savoir exactement ce que ${V.c} a raconté.`, `${A.Il} libère l'équipe si elle jure que ${V.c} a tout inventé. À cause des fausses lettres, tout le monde la croira.`],
  }),
  "gardien-complice": ({ C, V, A, T, P, O, k }) => {
    const pris = (preuve) => [`${A.c} croit tenir ses voleurs, et ${T.c} s'empresse de confirmer.`, `${A.c} laisse une nuit à l'équipe pour prouver son innocence. ${preuve}`];
    if (k === "P") return {
      refuse: [`${T.c} écrit un second appel au secours, plus pressant. ${V.c} le découvre avant qu'il soit envoyé.`, `${V.c} contacte l'équipe à son tour : ${T.c} compte l'empêcher de parler.`],
      double: [`${C.c} apprend les vols et croit l'équipe complice de ${T.c}.`, `${V.c} sait à qui ${T.c} revend la marchandise. La prochaine livraison a lieu mardi.`],
      pris: pris("Les étagères étaient vides bien avant son arrivée."),
    };
    if (k === "L") return {
      refuse: [`Le contrôle a lieu. ${T.c} accuse ${P.c}, avec un registre truqué à l'appui.`, `${P.c} engage l'équipe pour retrouver les pièces neuves. Toutes ses économies y passent.`],
      double: [`${O.Le} fonctionne toujours, et ${C.c} réclame son argent. ${T.c} met le feu et donne le nom de l'équipe.`, `${P.c} sait à qui ${T.c} revend les pièces neuves. La prochaine livraison a lieu mardi.`],
      pris: pris("L'installation était en ruine bien avant son arrivée."),
    };
    return {
      refuse: [`${T.c} indique la cachette à une autre équipe. Après l'inventaire, ${T.il} fait accuser ${P.c}.`, `${P.c} engage l'équipe pour prendre ${T.c} sur le fait. Toutes ses économies y passent.`],
      double: [`${C.c} n'a rien reçu. ${T.c} jure que l'équipe a tout emporté, y compris ce qui avait déjà disparu.`, `${P.c} sait à qui ${T.c} revend la marchandise. La prochaine livraison a lieu mardi.`],
      pris: pris("Les étagères étaient vides bien avant son arrivée."),
    };
  },
  "adversaire-attend": ({ C, V, A, P, O, k, obj }) => {
    if (obj === "protection") return {
      refuse: [`Il n'y a personne pour protéger ${V.c}. Les supérieurs de ${A.c} envoient quelqu'un d'autre.`, `${V.c} a reconnu l'écriture de la lettre et demande à l'équipe de porter une réponse à ${A.c}.`],
      double: [`Les supérieurs de ${A.c} paient l'équipe pour qu'elle les laisse entrer. ${C.c} l'apprend et refuse de la payer.`, `${A.c} vient voir l'équipe en secret : il lui faut un cadavre crédible avant demain.`],
      pris: [`On charge ${A.c} d'interroger l'équipe. ${A.Il} ferme la porte et lui explique la situation à voix basse.`, `${A.Il} laisse l'équipe s'enfuir si elle accepte de simuler la mort de ${V.c}.`],
    };
    if (k === "P") return {
      refuse: [`Jeudi soir, ${A.c} s'enfuit avec ${V.c}, sans voiture ni papiers.`, `${C.c} apprend où se cachent les fugitifs et supplie l'équipe d'aller les chercher.`],
      double: [`${C.c} attend en vain le retour de ${V.c}. ${C.Il} vend tous ses biens pour engager une autre équipe.`, `${A.c} connaît les secrets de ses supérieurs et cherche un acheteur. ${A.Il} partagera l'argent avec ceux qui lui trouveront une planque.`],
      pris: [`L'équipe est enfermée à côté de ${V.c}. C'est ${A.c} qui monte la garde.`, `${A.Il} fait sortir tout le monde pendant la relève, si l'équipe accepte de l'emmener.`],
    };
    return {
      refuse: [`${A.c} perd patience et fait tout brûler. ${P.c} assiste à la scène.`, `${P.c} raconte tout à l'équipe et lui propose une revanche. Une partie de la preuve a échappé aux flammes.`],
      double: [`${A.c} paie le double, et ${O.le} part en fumée. ${C.c} n'a plus rien à récupérer.`, `${P.c} avait pris des photos la première nuit. ${C.c} et ${A.c} veulent tous les deux les acheter.`],
      pris: [`${A.c} reçoit l'équipe poliment et présente ses excuses pour la fusillade précédente.`, `${A.Il} laisse partir l'équipe avec ${O.le}, si elle promet de tout détruire.`],
    };
  },
  "client-peur": ({ C, A, P }) => ({
    refuse: [`${C.c} se barricade chez ${C.f ? "elle" : "lui"} et ne répond plus à personne.`, `${P.c} vient trouver l'équipe en cachette. ${P.Il} lui raconte tout et propose une meilleure paie.`],
    double: [`L'équipe révèle à ${A.c} où trouver ${C.c}. Le lendemain, ${C.c} est mort${C.e}.`, `${P.c} a survécu et connaît le nom des runners. Pour se racheter, ils doivent lui livrer ${A.c}.`],
    pris: [`${A.c} reste ${A.f ? "courtoise" : "courtois"} et demande à l'équipe pourquoi elle se met en travers de son chemin.`, `${A.Il} la charge d'un message pour ${C.c} : des excuses ou de l'argent, avant la fin de la semaine.`],
  }),
  diversion: ({ C, A, P }) => ({
    refuse: [`Jeudi à minuit, une autre équipe sert de diversion. Vingt gardes lui tombent dessus, et le vrai vol réussit.`, `${P.c} n'a pas été payé${P.e}. ${P.Il} a retrouvé la seconde camionnette et cherche de l'aide pour l'ouvrir.`],
    double: [`L'alarme ne sonne pas. La seconde équipe tombe sur les vingt gardes, et ${C.c} perd tout.`, `${A.c} offre une récompense à qui lui dira qui était derrière ce vol. ${C.c} propose plus à l'équipe pour qu'elle se taise.`],
    pris: [`${A.c} interroge encore l'équipe quand l'alarme sonne dans le bâtiment d'en face.`, `${A.Il} comprend qu'on s'est joué de tout le monde, et libère l'équipe si elle rattrape les voleurs.`],
  }),
  "autre-camp": ({ C, A, T, P, de, mand }) => ({
    refuse: [`${C.c} confie le matériel à une équipe moins méfiante. Dans la nuit, la trêve ne tient plus qu'à un fil.`, `${P.c} cherche l'équipe qui a refusé le contrat : elle peut lui décrire ${C.c}.`],
    double: [`${C.c} n'a rien obtenu et ne peut se plaindre à personne : ${C.il} n'a jamais travaillé pour ${mand.n}.`, `${T.c} sait où ${C.c} retrouve ses véritables employeurs, et vend l'adresse à l'équipe.`],
    pris: [`${A.c} trouve sur l'équipe du matériel ${de(mand)} et ordonne à ses hommes de se tenir prêts.`, `L'équipe a jusqu'à l'aube pour lui amener ${C.c}. Passé ce délai, la trêve est rompue.`],
  }),
  "plan-vendu": ({ C, V, A, T, P, O, k }) => ({
    refuse: [`Personne ne vient. ${A.c} n'a plus besoin de ${P.c}, ni de l'otage.`, `${P.c} vient tout avouer à l'équipe. Il ne reste qu'une nuit pour sauver l'otage.`],
    double: [`${C.c} attend en vain, et accuse ${P.c}, qui devait ouvrir la porte.`, `${P.c} n'a toujours pas revu l'otage et n'a plus rien à perdre. ${P.Il} connaît un autre accès à la cave.`],
    pris: [`${A.c} enferme l'équipe à la cave avec l'otage. ${maj(k === "P" ? V.c : O.le)} s'y trouve aussi.`, `${T.c} apporte les repas et repart en laissant la porte ouverte.`],
  }),
  "cible-innocente": ({ C, V, A, T, P }) => ({
    refuse: [`${P.c} propose à ${C.c} de s'occuper de ${V.c} à la place de l'équipe.`, `${T.c} a mauvaise conscience : ${T.il} sait que ${V.c} n'a pas pu faire le coup. ${T.Il} finit par en parler à l'équipe.`],
    double: [`${C.c} veut toujours un coupable, et soupçonne maintenant l'équipe.`, `L'ancien badge de ${V.c} sert encore une fois, alors que tout le monde sait où était ${V.c}. ${P.c} commence à s'inquiéter.`],
    pris: [`${A.c} refuse de livrer ${V.c} sur une simple rumeur et demande une preuve.`, `L'équipe a une nuit pour rapporter le registre des portes. Mais ${P.c} l'apprend.`],
  }),
  "trop-tard": ({ C, V, A, T, P, O, k }) =>
    k === "P"
      ? {
          refuse: [`${A.c} raconte que ${V.c} s'est enfui${V.e} avec l'aide d'une équipe. Tout le monde pense à celle des joueurs.`, `${V.c} cherche une voiture pour passer la frontière. ${T.c} lui donne le nom de l'équipe.`],
          double: [`${C.c} apprend par quelqu'un d'autre qu'il n'y avait plus personne dans la chambre.`, `${V.c} propose un marché à l'équipe : un passage sûr, en échange de ce qu'${V.il} sait sur ${A.c}.`],
          pris: [`${A.c} demande à l'équipe où est ${V.c}. ${A.Il} n'en a vraiment aucune idée.`, `${A.Il} la libère si elle participe aux recherches et n'en dit rien à ses supérieurs.`],
        }
      : {
          refuse: [`On finit par découvrir que la vitrine est vide. ${A.c} accuse l'équipe, qui n'y a jamais mis les pieds.`, `${T.c} n'a toujours pas été payé${T.e} pour la livraison. ${T.Il} donnera l'adresse à qui réglera la course.`],
          double: [`${C.c} attend toujours ${O.le}, puis apprend que ${P.c} ${O.lui} possède.`, `${P.c} veut d'autres pièces pour sa collection. ${P.Il} paie d'avance et ne demande jamais d'où elles viennent.`],
          pris: [`${A.c} finit par montrer à l'équipe que la vitrine est vide.`, `${A.Il} la libère si elle rapporte ${O.le} avant que ses supérieurs découvrent la vente.`],
        },
};
