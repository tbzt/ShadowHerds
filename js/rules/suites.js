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
     - une faction se dit derrière « chez » : son nom est parfois au pluriel.
   ============================================================ */
const lui = (X) => (X.f ? "elle" : "lui");
const le = (X) => (X.f ? "la" : "le");

export const SUITES = {
  "cible-refuse": ({ C, V, A, P }) => ({
    refuse: [`${C.c} envoie samedi des gens moins patients. ${P.c} les voit arriver.`, `Un contact rappelle l'équipe : on cherche des gardes, pour ${V.c} justement, et du bon côté de la porte.`],
    double: [`${C.c} ne peut se plaindre à personne : il faudrait montrer l'appel au secours, et dire qui l'a écrit. Une autre équipe est déjà payée.`, `${V.c} sait quand elle viendra, et propose de l'attendre à plusieurs.`],
    pris: [`${A.c} ne les frappe pas : ${A.il} veut comprendre. ${A.Il} pose le message devant ${V.c} : « C'est toi qui as écrit ça ? »`, `Ils sortent libres s'ils jurent à ${C.c} que ${V.c} est mort${V.e}.`],
  }),
  "deux-clients": ({ C, A, P, O }) => ({
    refuse: [`L'équipe de ${P.c} vole ${O.le} la même nuit. Trois jours plus tard, tout est dans la presse.`, `${C.c} revient, avec beaucoup plus d'argent : ${C.il} veut savoir qui a payé l'autre équipe.`],
    double: [`${O.Le} a plusieurs acheteurs, et ${C.c} le sait. ${C.Il} n'appelle pas la police : ${C.il} envoie des tueurs.`, `${P.c} offre une cachette, contre une copie ${O.la}.`],
    pris: [`${A.c} pose une seule question : « Vous êtes l'équipe de qui ? » ${A.Il} attendait deux visites.`, `${A.Il} les libère avec un prix à porter à ${C.c}, et garde leur matériel jusqu'à la réponse.`],
  }),
  innocents: ({ C, V, A, T, P, O, k }) =>
    k === "P"
      ? {
          refuse: [`${P.c} fait le travail de l'intérieur et prend la place. La grande table disparaît, et les loyers doublent.`, `${T.c} vient les trouver : quarante personnes se sont cotisées pour engager quelqu'un.`],
          double: [`${V.c} est toujours là, et ${C.c} a payé pour rien. ${C.Il} raconte partout que l'équipe s'est laissé acheter.`, `${V.c} leur offre un toit, et leur demande de garder un œil sur ${P.c}.`],
          pris: [`${A.c} veut savoir qui menace sa part du mois. ${V.c} les regarde sans un mot, et fait apporter à manger.`, `Ils sortent libres s'ils promettent à ${A.c} sa part, même sans ${V.c}. ${P.c} trouve l'idée excellente.`],
        }
      : {
          refuse: [`${C.c} trouve quelqu'un d'autre. Dimanche soir, tout s'éteint, la clinique aussi.`, `${T.c} les appelle dans la nuit : douze malades, plus de courant, et personne pour les porter.`],
          double: [`${O.Le} tourne toujours, et ${C.c} perd le marché. Mais on l'avait prévenu${C.e} du branchement, et ${C.il} ne tient pas à ce que ça se sache.`, `${A.c} a remarqué leur visite. ${A.Il} paie le double pour qu'ils coupent la clinique, et elle seule.`],
          pris: [`${A.c} leur montre le câble en trop. ${A.Il} a l'air presque ravi${A.e}.`, `Ils sortent libres s'ils le coupent eux-mêmes. ${P.c} et ses malades sont au bout.`],
        },
  "faire-taire": ({ C, V, A, P, obj }) => ({
    refuse: [`${C.c} engage des gens qui ne posent pas de questions. ${V.c} a deux jours à vivre.`, `${P.c} apprend que l'équipe a dit non, et veut savoir pourquoi. ${P.Il} leur demande de garder ${V.c} en vie jusqu'à la publication.`],
    double: [
      obj === "liquidation"
        ? `${V.c} est en vie, et ${C.c} croit le travail fait. ${C.Il} demande une preuve, puis reconnaît ${V.c} dans un article.`
        : `${V.c} reste introuvable, et ${C.c} n'en croit rien. Le lendemain, la prime vaut aussi pour l'équipe.`,
      `${V.c} leur confie où est la preuve. Ils peuvent vendre leur silence à ${C.c}, ou ${le(C)} faire tomber.`,
    ],
    pris: [`${A.c} demande qui paie. Pour ${lui(A)}, un nom riche vaut mieux que des morts.`, `S'ils donnent ${C.c}, ${A.il} les envoie lui vendre la preuve, et prend la moitié.`],
  }),
  "client-coupable": ({ C, A, T, P, O, mand }) => ({
    refuse: [`Vendredi arrive, et ${C.c} montre ${T.f ? "une voleuse" : "un voleur"} : ${T.c}, qui a porté la caisse.`, `${T.c} fuit avec sa famille et cherche une équipe pour passer la frontière. En échange, ${T.il} dit qui a vendu ${O.le}.`],
    double: [`${C.c} n'attendait que ça : ${C.il} tient ses voleurs. Vendredi, leurs noms arrivent chez ${mand.n}.`, `${P.c} a gardé le message de vente. ${P.Il} le leur donne, s'ils font tomber ${C.c}.`],
    pris: [`${A.c} ne comprend pas qu'on vienne prendre ce qu'${A.il} a payé. ${A.Il} sort la facture.`, `${A.Il} leur rend ${O.le} s'ils rapportent l'argent, ou ${C.c} en personne.`],
  }),
  "colis-vivant": ({ C, A, P, tiers }) => ({
    refuse: [`${C.c} prend un chauffeur qui n'a pas posé de questions. Le camion est abandonné avant l'aube : quelque chose bougeait, à l'arrière.`, `${P.c} est seul${P.e} sur la route avec le caisson, et le froid baisse. ${P.Il} cherche de l'aide, vite.`],
    double: [`Rien n'est arrivé chez ${tiers.n}. ${C.c} y donne le nom de l'équipe.`, `Demain soir, le froid s'arrête. Ce qui sort du caisson se souvient de la voix de ${C.c}.`],
    pris: [`${A.c} regarde d'abord les voyants du caisson, ensuite l'équipe.`, `${A.Il} oublie tout contre une adresse : celle où ils devaient livrer.`],
  }),
  "objet-faux": ({ C, A, P, O }) => ({
    refuse: [`${C.c} envoie des amateurs. Ils rapportent la copie, et samedi la paix échoue devant tout le monde.`, `${C.c} revient dimanche. ${C.Il} veut l'original, et la personne qui l'a remplacé.`],
    double: [`Ils ont gardé ${O.le} pour ${O.lui} vendre. Le premier acheteur sérieux ${O.lui} fait expertiser, et rit.`, `${P.c} apprend que sa copie circule. ${P.Il} échange l'adresse de l'original contre leur silence.`],
    pris: [`${A.c} leur vante sa pièce : la vitre blindée, le prix, l'acheteur qui vient cette semaine. ${A.Il} ne l'a jamais fait vérifier.`, `Au premier doute, ${A.il} les libère, à une condition : ramener qui l'a rassuré${A.e}. C'est ${P.c}.`],
  }),
  "autre-equipe": ({ C, V, A, P, tiers }) => ({
    refuse: [`Personne ne fait le plus dur à la place de ${P.c}. ${P.Il} finit par entrer, mal, et ${V.c} s'enfuit seul${V.e} dans la nuit.`, `${V.c} cherche une équipe que personne n'a payée contre ${lui(V)}. Ils sont les seuls à avoir dit non.`],
    double: [`${P.c} paie, prend ${V.c}, et rentre sans une égratignure. ${C.c} attend toujours.`, `Mais ${V.c} leur a récité trois chiffres en chemin. Chez ${tiers.n}, on veut savoir qui les a entendus.`],
    pris: [`${A.c} calcule ce qu'ils valent, puis ce qu'on lui doit pour ${V.c} : dix jours de loyer.`, `${A.Il} rend tout le monde contre le retard. Dehors, ${P.c} a entendu le prix, et peut payer ${P.f ? "la première" : "le premier"}.`],
  }),
  "cible-ruinee": ({ C, V, A }) => ({
    refuse: [`${V.c} a entendu parler d'eux et les invite quand même, samedi. Le champagne est servi dans de vieilles bouteilles.`, `${V.Il} leur propose une affaire en or. Cette fois, c'est ${lui(V)} qui veut les plumer.`],
    double: [`${C.c} s'est déjà fait voler une fois. ${C.Il} ne réclame rien : ${C.il} paie quelqu'un pour les retrouver.`, `${V.c} reconnaît des collègues. ${V.Il} sait qui est vraiment riche dans cette histoire : ${A.c}.`],
    pris: [`${A.c} les prend pour des amis de ${V.c}. À ses yeux, des amis paient les dettes.`, `${A.Il} efface leur part s'ils reprennent la voiture et les bijoux avant samedi, sans bruit.`],
  }),
  "deja-plumee": ({ C, V, A, P }) => ({
    refuse: [`Dimanche, ${P.c} part avec l'argent. Lundi, ${A.c} ouvre les comptes, et ${V.c} se cache.`, `${A.c} promet dix pour cent à qui retrouvera ${P.c}. ${C.c} sait où ${P.il} va toujours.`],
    double: [`${C.c} voulait surtout voir ${P.c} tout perdre, et leur pardonne presque. ${A.c}, de son côté, compte ce qui manque.`, `${P.c} n'a plus rien à ${lui(P)}. ${P.Il} propose de partir ensemble dimanche, et de partager.`],
    pris: [`${A.c} demande ce qu'on veut à ${V.c}. Dans la pièce d'à côté, ${V.c} jure que les comptes sont justes.`, `S'ils parlent du trou, ${A.c} leur laisse jusqu'à lundi pour le combler. ${A.Il} sait maintenant qui chercher.`],
  }),
  "client-attaque": ({ C, V, A, P }) => ({
    refuse: [`${C.c} trouve des gardes moins curieux. Les tueurs viennent toujours jeudi soir, par la cour.`, `Mercredi, ${P.c} leur envoie le discours de vendredi, déjà écrit. Il commence par des condoléances.`],
    double: [`${C.c} ne peut rien dire : ${C.il} a payé les gardes et les tueurs. ${C.Il} ajoute l'équipe à la commande de jeudi.`, `${A.c} ouvre sa porte à ${V.c} jusqu'à la signature, et aux gens qui l'accompagnent.`],
    pris: [`${A.c} ne veut aucun mal à ${V.c}. ${A.Il} demande pourquoi une porte reste sans garde jeudi soir.`, `S'ils répondent, ${A.il} les renvoie auprès de ${V.c}, avec quatre de ses gens en renfort.`],
  }),
  "victime-lettres": ({ C, V, A, P }) => ({
    refuse: [`${V.c} écrit une quatrième lettre, bien pire. ${C.c} paie d'autres gardes.`, `${P.c} demande partout qui pourrait chercher avec ${lui(P)}. On lui donne le nom de l'équipe.`],
    double: [`${A.c} achète volontiers ce qu'ils savent. ${A.Il} apprend qui l'a vu${A.e} ce soir-là, et ${V.c} ne passera pas la semaine.`, `${P.c} comprend que quelqu'un a parlé. ${P.Il} ne veut pas se venger, ${P.il} veut une adresse.`],
    pris: [`${A.c} demande une seule chose : ce que ${V.c} leur a raconté.`, `${A.Il} les libère s'ils jurent que ${V.c} a tout inventé. Avec les fausses lettres, on les croira.`],
  }),
  "gardien-complice": ({ C, V, A, T, P, O, k }) => {
    if (k === "P") return {
      refuse: [`${T.c} écrit un second appel au secours, plus pressant. ${V.c} tombe dessus avant qu'il parte.`, `${V.c} écrit à son tour, pour de vrai cette fois : ${T.c} ne ${le(V)} laissera pas parler.`],
      double: [`${C.c} apprend les vols en même temps que le reste, et croit l'équipe complice de ${T.c}.`, `${V.c} sait à qui ${T.c} revend. La prochaine livraison est mardi.`],
      pris: [`${A.c} croit tenir ses voleurs. ${T.c} confirme tout, la main sur le cœur.`, `${A.c} leur laisse une nuit pour prouver le contraire. Les étagères étaient vides avant leur arrivée.`],
    };
    if (k === "L") return {
      refuse: [`Personne ne vient, et le contrôle a lieu. ${T.c} accuse ${P.c}, faux registre à l'appui.`, `${P.c} cherche quelqu'un qui retrouve les pièces neuves. ${P.Il} paie avec ses économies.`],
      double: [`${O.Le} tourne encore, et ${C.c} réclame son argent. ${T.c}, à court de temps, met le feu et donne leur nom.`, `${P.c} sait à qui ${T.c} revend les pièces neuves. La prochaine livraison est mardi.`],
      pris: [`${A.c} croit tenir ses voleurs. ${T.c} confirme tout, la main sur le cœur.`, `${A.c} leur laisse une nuit pour prouver le contraire. La rouille était là avant eux.`],
    };
    return {
      refuse: [`${T.c} donne la cachette à une autre équipe, moins chère. L'inventaire a lieu, et ${T.il} accuse ${P.c}.`, `${P.c} cherche quelqu'un pour suivre la caisse du mardi. ${P.Il} paie avec ses économies.`],
      double: [`${C.c} n'a rien reçu, et ${T.c} jure que l'équipe a tout emporté, même ce qui n'y était plus.`, `${P.c} sait à qui ${T.c} revend. La prochaine livraison est mardi.`],
      pris: [`${A.c} croit tenir ses voleurs. ${T.c} confirme tout, la main sur le cœur.`, `${A.c} leur laisse une nuit pour prouver le contraire. Les étagères étaient vides avant leur arrivée.`],
    };
  },
  "adversaire-attend": ({ C, V, A, P, O, k, obj }) => {
    if (obj === "protection") return {
      refuse: [`Personne ne garde la porte. ${A.c} n'a plus d'idée, et ses chefs envoient quelqu'un d'autre.`, `${V.c} a reconnu l'écriture de la lettre. ${V.Il} demande à l'équipe de porter une réponse à ${A.c}.`],
      double: [`Les chefs de ${A.c} paient bien pour une porte ouverte. ${C.c} l'apprend, et ne paie plus rien.`, `${A.c} vient les voir en secret : il lui faut un faux cadavre avant demain, et des gens qui savent mentir.`],
      pris: [`Les chefs de ${A.c} comptent sur ${lui(A)} pour faire parler l'équipe. ${A.Il} ferme la porte, et baisse la voix.`, `${A.Il} les laisse filer s'ils reviennent avec ${V.c}, pour une fausse mort.`],
    };
    if (k === "P") return {
      refuse: [`Jeudi soir, ${A.c} s'enfuit seul${A.e} avec ${V.c}, sans voiture et sans papiers.`, `${C.c} reçoit une adresse et une heure, et supplie l'équipe d'y aller.`],
      double: [`${C.c} ne voit venir personne. ${C.Il} vend tout ce qui lui reste pour payer une autre équipe.`, `${A.c} connaît les secrets de ses chefs, et cherche un acheteur. ${A.Il} partage avec qui lui trouve un abri.`],
      pris: [`On les enferme à côté de ${V.c}. ${A.c} est de garde, et ne donne pas l'alerte.`, `${A.Il} ouvre les deux portes à la relève, si on lui garde une place dans la voiture.`],
    };
    return {
      refuse: [`${A.c} attend chaque soir, pour rien. ${A.Il} finit par mettre le feu, et ${P.c} voit qui tenait l'allumette.`, `${P.c} raconte tout à l'équipe, contre une revanche. ${O.Le} n'a pas brûlé jusqu'au bout.`],
      double: [`${A.c} paie le double et regarde brûler ${O.le}. ${C.c} reçoit des cendres.`, `${P.c} a pris des photos, la première nuit. ${C.c} les veut, ${A.c} aussi.`],
      pris: [`On leur offre une chaise et un verre. ${A.c} s'excuse pour la première équipe.`, `${A.Il} les laisse partir avec ${O.le}, s'ils promettent d'en faire des cendres.`],
    };
  },
  "client-peur": ({ C, A, P }) => ({
    refuse: [`${C.c} se barricade, et ne répond plus à personne. ${P.c} dort devant la porte.`, `${P.c} vient les voir sans le dire à ${C.c}. ${P.Il} raconte tout, et propose le vrai prix.`],
    double: [`${A.c} paie pour savoir où dort ${C.c}. Le lendemain, il n'y a plus personne pour les payer.`, `${P.c} s'en est sorti${P.e}, et connaît leurs noms. ${P.Il} leur laisse une seule façon de se racheter : ${A.c}.`],
    pris: [`${A.c} les salue poliment, et demande pourquoi ils se mettent entre ${lui(A)} et ${C.c}.`, `${A.Il} les libère avec un message : des excuses, ou de l'argent, avant la fin de la semaine.`],
  }),
  diversion: ({ C, A, P }) => ({
    refuse: [`Une autre équipe fait le bruit, jeudi à minuit. Vingt gardes lui tombent dessus, et le vrai vol réussit.`, `${P.c} n'a pas été payé${P.e}, et a retrouvé la seconde camionnette. ${P.Il} cherche des gens pour l'ouvrir.`],
    double: [`Minuit passe sans un bruit. La seconde équipe trouve les vingt gardes à leur poste, et ${C.c} perd tout.`, `${A.c} veut savoir qui était dehors, et paie bien. ${C.c} paie mieux, pour qu'on se taise.`],
    pris: [`${A.c} les interroge encore quand l'alarme sonne, dans l'autre bâtiment.`, `${A.Il} comprend en même temps qu'eux. ${A.Il} les lâche s'ils rattrapent la seconde équipe.`],
  }),
  "autre-camp": ({ C, A, T, P, de, mand }) => ({
    refuse: [`${C.c} donne le matériel à d'autres, moins curieux. Dans la nuit, la trêve ne tient plus qu'à un fil.`, `${P.c} cherche qui a refusé ce contrat : cette équipe-là, au moins, peut lui décrire ${C.c}.`],
    double: [`${C.c} n'a rien obtenu, et ne peut se plaindre à personne : chez ${mand.n}, on ne ${le(C)} connaît pas.`, `${T.c} l'a vu${C.e} dîner avec ses vrais chefs, et vend l'adresse à l'équipe.`],
    pris: [`${A.c} trouve sur eux la marque ${de(mand)}, et fait réveiller tout le monde.`, `Ils ont jusqu'à l'aube pour lui amener ${C.c}. Après, la trêve est finie.`],
  }),
  "plan-vendu": ({ C, V, A, T, P, O, k }) => ({
    refuse: [`Personne ne monte au deuxième étage. ${A.c} n'a plus besoin de ${P.c}, ni de l'otage.`, `${P.c} vient tout avouer à l'équipe. Il reste une nuit pour sortir l'otage.`],
    double: [`${C.c} ne voit venir personne, et accuse ${P.c}, qui devait ouvrir la porte.`, `${P.c} n'a toujours pas revu l'otage, et plus rien à perdre. ${P.Il} connaît un autre chemin vers la cave.`],
    pris: [`${A.c} les enferme à la cave, faute de place ailleurs. L'otage y est déjà, et ${k === "P" ? V.c : O.le} aussi.`, `${T.c} descend les repas, et oublie de refermer la porte.`],
  }),
  "cible-innocente": ({ C, V, A, T, P }) => ({
    refuse: [`${P.c} offre son aide à ${C.c}, et se charge de ${V.c}.`, `${T.c} n'en dort plus : ${T.il} jouait aux cartes avec ${V.c} ce soir-là. ${T.Il} cherche quelqu'un à qui le dire.`],
    double: [`${C.c} veut toujours un coupable, et l'équipe ferait l'affaire.`, `Dans la nuit, le badge perdu de ${V.c} sert encore. Cette fois, tout le monde sait où était ${V.c}, et ${P.c} s'inquiète.`],
    pris: [`${A.c} ne livre pas quelqu'un sur une rumeur. ${A.Il} demande une preuve, une seule.`, `Ils ont une nuit pour rapporter le registre des portes. ${P.c} sait déjà qu'ils viennent.`],
  }),
  "trop-tard": ({ C, V, A, T, P, O, k }) =>
    k === "P"
      ? {
          refuse: [`${A.c} annonce que ${V.c} est ${V.f ? "partie" : "parti"} avec une équipe. On pense aussitôt à la leur.`, `${V.c} cherche une voiture pour la frontière. ${T.c} lui donne le nom de l'équipe.`],
          double: [`${C.c} a payé pour une chambre vide, et l'apprend par quelqu'un d'autre.`, `${V.c} leur propose un marché : une route sûre, contre la vérité sur ${A.c}.`],
          pris: [`${A.c} leur demande où est ${V.c}. ${A.Il} a vraiment l'air de vouloir le savoir.`, `${A.Il} les libère s'ils cherchent ensemble, et si ses chefs n'en savent rien.`],
        }
      : {
          refuse: [`Un matin, on ouvre la vitrine vide devant tout le monde. ${A.c} accuse l'équipe, qui n'est jamais venue.`, `${T.c} attend toujours le prix de la course. ${T.Il} donne l'adresse à qui la paiera.`],
          double: [`${C.c} attend toujours ${O.le}, et finit par ${O.lui} voir en photo, chez ${P.c}.`, `${P.c} veut d'autres pièces. ${P.Il} paie d'avance, et ne demande jamais d'où elles viennent.`],
          pris: [`${A.c} les conduit devant la vitrine vide, et soupire.`, `${A.Il} les libère contre un service : rapporter ${O.le} avant que ses chefs soulèvent la housse.`],
        },
};
