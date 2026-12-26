"use strict";

/* ============================================================
   INTRIGUES — ce qu'un contrat raconte, et ce qu'il cache.
   ------------------------------------------------------------
   Données pures. Une intrigue est une fonction : elle reçoit les gens, l'objet
   et les factions tirés par `Affaire`, et rend tous les textes d'une affaire.
   Aucun lieu ni aucune faction en dur : ils viennent du topos.

     id, titre  l'identité (une campagne ne la retire pas deux fois) et son nom
     fam        client | cible | tiers | vrai : qui tient le secret. Un client
                sur quatre ment, pas plus (`Affaire._choisir`)
     pour       objectifs du catalogue ; sauf : types de site exclus ;
                pasLieu : noms de site exclus ; mand : type du mandant ("*" = une
                vraie faction, pas un particulier)
     objet, metier  imposés par l'intrigue

   Ce que `f` reçoit :
     C client, V cible, A adversaire, T témoin, P proche. X.n nom entier, X.c
     nom court, X.m métier, X.il / X.Il / X.e accords, X.f féminin
     O objet du contrat ; obj l'objectif ; k = P personne, O objet, L lieu
     opp, mand, tiers = { n, a } (a : « a » ou « ont ») ; de(f), a(f) contractent

   Règles d'écriture, tirées des essais à la table :
     - la vérité explique pourquoi CE contrat existe, et sa première phrase
       suffit à la dire : c'est elle qu'on lit derrière « sait que… » ;
     - la cible du contrat est dans la vérité, et dans un indice ou la suite ;
     - quatre indices, trois sources au moins, chacun en deux versions ;
     - l'adversaire a toujours un motif, écrit ;
     - « veut / cache / croit / cede » sont des fragments : ils se lisent
       derrière leur mot, sans majuscule ni point.
     - un français qui se lit à voix haute : le texte dit ce qui se passe, sans
       image inventée ni chute ; une locution si elle est exacte, une par passage.
   ============================================================ */
import { Utils } from "../core/utils.js";

const r = (l) => Utils.rand(l);
const lui = (X) => (X.f ? "elle" : "lui");
const le = (X) => (X.f ? "la" : "le");
const maj = (s) => s[0].toUpperCase() + s.slice(1);
const p = (x, m, veut, su, cede) => ({ x, m, veut, ...su, cede });
const K = (cache) => ({ cache });
const B = (croit) => ({ croit });
const client = (C) => (C.f ? "La cliente" : "Le client");
const i = (ou, mode, a, b, x = null) => ({ ou, mode, t: [a, b], x });
const parle = (X, a, b) => i(X.c, "parler", a, b, X);

export const INTRIGUES = [
  {
    id: "cible-refuse", titre: "La cible ne veut pas partir", fam: "cible", resume: "L'appel au secours vient du client.",
    pour: ["extraction", "escorte", "chasse_a_la_prime"], sauf: ["abandonne", "naturel"],
    f: ({ C, V, A, P, obj, opp }) => {
      const [raison, trace, cede] = r([
        [`qui est ${C.f ? "sa mère" : "son père"} et n'a jamais accepté son départ`, "une photo de famille où un visage a été découpé", `on lui remet une lettre de ${V.c}`],
        [`qui refuse que ${V.c} travaille pour la concurrence`, "un brevet déposé hier à son nom", "on lui propose de racheter le brevet"],
        ["qui veut récupérer les données volées dans son implant mémoriel", "une ordonnance contre les migraines causées par un implant mémoriel", "on lui rend les données"],
      ]);
      return {
        mission: {
          extraction: `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n}.`,
          escorte: `Escorter ${V.n}, ${V.m}, de chez ${opp.n} jusqu'à ${C.n}.`,
          chasse_a_la_prime: `Retrouver ${V.n}, ${V.m}, et ${le(V)} ramener en vie à ${C.n}. ${V.Il} serait chez ${opp.n}.`,
        }[obj] + " Un appel au secours est arrivé lundi. Jeudi soir, il y aura moins de gardes que d'habitude.",
        dit: `${V.n} est ${V.f ? "retenue" : "retenu"} contre son gré.`,
        vrai: `${V.n} est ici de son plein gré et n'a rien demandé à personne. L'appel au secours a été écrit par ${C.n}, ${raison}.`,
        gens: [
          p(V, V.m, "qu'on l'oublie", K("la vraie raison de son départ"), "on lui montre l'appel au secours"),
          p(C, client(C), "son retour, de gré ou de force", K(`qu'${C.il} a écrit l'appel au secours`), cede),
          p(P, `Vit avec ${V.c}`, `rester avec ${V.c}`, K(`que ${C.c} a déjà envoyé quelqu'un`), "on baisse les armes"),
          p(A, A.m, `que ${V.c} reste, sans effusion de sang`, B("à une tentative d'enlèvement"), `${V.c} lui explique la situation`),
        ],
        ind: [
          parle(V, "« Quel appel au secours ? Je n'ai rien envoyé. »", "« Je suis ici chez moi. Partez, ou j'appelle les gardes. »"),
          i("Sur place", "regarder", `La porte ne se verrouille que de l'intérieur. On trouve un bail à son nom et ${trace}.`, `La table est mise pour deux. Dans un tiroir, on trouve ${trace}.`),
          parle(P, `Raconte que ${C.c} a déjà envoyé quelqu'un, et comment ça s'est terminé.`, `« C'est encore ${C.c} qui vous envoie ? Vous perdez votre temps. »`),
          i("L'appel au secours", "pirater", `Le message a été envoyé depuis le bureau de ${C.c}.`, `Un brouillon du message se trouve sur le commlink de ${C.c}.`),
        ],
        motif: `${A.n} protège ${V.c} et croit à un enlèvement. Ses gardes tireront sur l'équipe, mais feront tout pour ne pas toucher ${V.c}.`,
        q: `L'équipe peut emmener ${V.c} de force, mentir à ${C.c}, ou organiser une rencontre entre les deux.`,
        fonce: `L'équipe livre quelqu'un qui se débat. ${P.c} a vu le visage des runners et fera tout pour les retrouver.`,
      };
    },
  },

  {
    id: "deux-clients", titre: "Deux clients pour un contrat", fam: "tiers", resume: "Ils travaillent pour la même entreprise et veulent le contraire l'un de l'autre.",
    pour: ["vol_donnees"], mand: "corpo",
    f: ({ C, P, T, A, O, opp, mand, a }) => {
      const [scandale, sujet] = r([
        ["une fuite toxique dans un immeuble habité", "l'immeuble"],
        ["la mort de onze personnes dans l'incendie d'un atelier", "l'atelier"],
        ["des essais menés sur des malades sans leur accord", "les malades"],
      ]);
      return {
        mission: `Voler ${O.un}, sous la garde de ${opp.n}. Personne ne doit en lire le contenu avant ${C.n}.`,
        dit: `${O.Le} contient des secrets de fabrication.`,
        vrai: `${O.Le} prouve que ${mand.n} ${mand.a} caché ${scandale}. ${A.n} s'en sert pour faire chanter l'entreprise. ${C.n} veut détruire cette preuve. ${P.n}, qui travaille aussi pour ${mand.n}, veut la rendre publique et a engagé une autre équipe pour la même nuit.`,
        gens: [
          p(C, client(C), "faire disparaître la preuve", K(`ce que contient ${O.le}`), `on lui parle de ${sujet}`),
          p(P, P.f ? "L'autre cliente" : "L'autre client", "faire tomber ses supérieurs", K("qu'une autre équipe est déjà engagée"), "on promet de tout publier"),
          p(T, T.m, "garder ses deux pourboires", K("que quelqu'un d'autre lui a posé les mêmes questions"), "on paie plus que l'autre équipe"),
          p(A, A.m, `vendre ${O.le} au plus offrant`, K("que deux acheteurs l'ont déjà contacté" + A.e), "on lui fait une offre ferme"),
        ],
        ind: [
          parle(T, "« Votre collègue est déjà passé. » L'équipe n'a pourtant envoyé personne.", "« Vous aussi, vous voulez savoir où c'est rangé ? Décidément. »"),
          i("Sur place", "regarder", "Quelqu'un a déjà fait un repérage : il a laissé des marques à la craie près des caméras.", "Une grille d'aération a été dévissée, puis simplement remise en place."),
          parle(P, `Propose le double et explique ce que ${C.c} veut cacher.`, `Montre une photo de ${sujet} : « Demandez à ${C.c} ce qui s'est passé. »`),
          parle(A, "« J'ai déjà deux acheteurs. Il va falloir faire mieux. »", `Montre deux offres pour ${O.le}. Elles viennent de la même entreprise.`),
        ],
        motif: `${A.n} compte sur l'argent du chantage. Sans ${O.le}, ${A.il} n'a plus aucun moyen de pression.`,
        q: `L'équipe peut remettre ${O.le} à ${C.c}, ${O.lui} confier à ${P.c}, ou faire monter les enchères.`,
        fonce: `${C.c} paie et détruit la preuve. L'autre équipe, arrivée trop tard, a perdu son contrat et veut savoir qui l'a doublée.`,
      };
    },
  },

  {
    id: "innocents", titre: "Le client dit vrai, mais des innocents en pâtiront", fam: "vrai", resume: "Il n'a pas pris la peine de se renseigner.",
    pour: ["sabotage", "intimidation", "liquidation", "arnaque"], sauf: ["naturel", "abandonne"],
    f: (x) => {
      if (x.k === "P") return quarante(x);
      const { O, C, A, T, P, opp, de } = x;
      return {
        mission: `Mettre hors service ${O.le} ${de(opp)} avant lundi, sans faire de victime.`,
        dit: `La panne ne gênera que ${opp.n}.`,
        vrai: `Une clinique clandestine dépend de l'installation que l'équipe doit saboter. Elle y est raccordée sans autorisation, et ses appareils s'arrêteront en même temps. ${C.n} ne ment pas : si le site ferme, ${C.il} récupère le marché. ${C.Il} n'a simplement pas vérifié.`,
        gens: [
          p(P, "Dirige la clinique", "deux jours pour déplacer ses patients", B("que le courant vient du réseau de la ville"), "on lui fournit un camion"),
          p(T, T.m, "que la clinique reste ouverte", K(`qu'${T.il} a fait le raccordement`), "on promet d'épargner la clinique"),
          p(C, client(C), "que ce soit fait avant lundi", K(`qu'on l'a prévenu${C.e} d'un raccordement suspect`), "on l'emmène voir les patients"),
          p(A, A.m, "un prétexte pour fermer la clinique", K(`qu'${A.il} est au courant du raccordement`), `on lui propose d'épargner ${O.le}`),
        ],
        ind: [
          i("Sur place", "regarder", "Un câble qui ne figure sur aucun plan part vers la rue voisine.", "Un compteur récent, sans numéro de série, tourne à plein régime."),
          parle(T, "« Coupez ce que vous voulez, mais ne touchez pas à ce câble. »", "Veut savoir quel jour aura lieu la coupure, et combien de temps elle durera."),
          parle(P, "Fait visiter la clinique : douze lits, tous occupés.", "« En mars, on a eu une coupure d'une heure. On a perdu deux patients. »"),
          i("Le réseau", "pirater", "Une consommation constante, jour et nuit, qui n'est facturée à personne.", `Un rapport signé ${A.c} signale un raccordement illégal, « à garder sous le coude ».`),
        ],
        motif: `${A.n} défend ${O.le}, mais laisserait volontiers l'équipe couper le courant de la clinique à sa place.`,
        q: "L'équipe peut provoquer la panne, déplacer d'abord les patients, ou trouver un autre moyen de fermer le site.",
        fonce: `Le contrat est rempli. Au matin, des patients sont morts et ${P.c} cherche les responsables.`,
      };
    },
  },

  {
    id: "faire-taire", titre: "Le client veut faire taire un témoin", fam: "client", resume: "La cible détient une preuve contre lui.",
    pour: ["liquidation", "chasse_a_la_prime"], sauf: ["naturel"],
    f: ({ C, V, A, P, obj, opp, de, a }) => {
      const [crime, preuve, sujet] = r([
        ["a laissé onze personnes mourir dans l'incendie d'un atelier fermé à clé", "une liste de onze noms", "l'atelier"],
        ["a dissimulé une fuite toxique dans un immeuble habité", "un plan d'immeuble où les logements des malades sont cochés", "l'immeuble"],
        ["a livré trois collègues à des trafiquants d'organes", "trois photos d'identité et une date", "ses trois collègues"],
      ]);
      return {
        mission: (obj === "liquidation"
          ? `Éliminer ${V.n}, ${V.m}, sous la protection ${de(opp)}.`
          : `Retrouver ${V.n}, ${V.m}, et ${le(V)} livrer à ${C.n}. ${V.Il} se cache chez ${opp.n}.`) + ` ${V.Il} aurait causé la mort de deux employés.`,
        dit: `${V.n} a tué deux employés.`,
        vrai: `${C.n} ${crime}. ${V.n} en détient la preuve et l'a promise ${a(opp)} en échange d'une protection. Les deux employés morts n'ont jamais existé.`,
        gens: [
          p(C, client(C), "enterrer l'affaire", K(`ce qui est arrivé à ${sujet}`), `on lui parle de ${sujet}`),
          p(V, V.m, "trouver quelqu'un qui accepte de l'écouter", K("où se trouve la preuve"), "on prend le temps de l'écouter"),
          p(P, "Journaliste", "publier l'affaire, avec ou sans autorisation", K(`qu'${P.il} a rendez-vous avec ${V.c} demain`), "on lui promet l'exclusivité"),
          p(A, A.m, "récupérer la preuve pour la vendre", K(`qu'${A.il} compte se débarrasser de ${V.c} ensuite`), "on lui offre plus que ce que vaut la preuve"),
        ],
        ind: [
          parle(V, "Raconte tout, pour peu qu'on accepte de l'écouter.", `« C'est ${C.c} qui vous envoie ? Est-ce qu'${C.il} vous a dit pourquoi ? »`),
          i("Chez " + V.c, "regarder", `Une valise prête et, glissés dans un carnet, des documents : ${preuve}.`, `Sous le matelas, ${preuve}. Le numéro de ${C.c} est noté au dos.`),
          parle(P, `Demande pourquoi tant de monde cherche ${V.c} en même temps.`, "« Deux employés morts ? J'ai vérifié : il n'y en a aucun. »"),
          i("Les deux victimes", "pirater", "Leurs noms n'apparaissent dans aucun registre du personnel.", `Un dossier médical prouve que ${V.c} était à l'hôpital le jour des faits.`),
        ],
        motif: `${A.n} ne protège ${V.c} que pour l'argent. Une fois la preuve vendue, ${A.il} ne lèvera plus le petit doigt.`,
        q: `L'équipe peut remplir le contrat, aider ${V.c} à disparaître, ou l'aider à témoigner.`,
        fonce: `L'équipe est payée. Un mois plus tard, ${P.c} publie toute l'affaire, avec la description des runners.`,
      };
    },
  },

  {
    id: "client-coupable", titre: "Le client est le coupable", fam: "client", resume: "Il a vendu lui-même ce qu'il prétend volé.",
    pour: ["enquete", "recuperation_objet"], mand: "corpo",
    f: ({ C, A, T, P, O, a, de, obj, opp, mand }) => {
      const [raison, cede] = r([
        ["éponger une dette de jeu", "on lui parle de ses dettes"],
        ["payer l'opération de son fils", "on lui demande des nouvelles de son fils"],
        ["acheter le silence d'un maître chanteur", "on lui propose de s'occuper du maître chanteur"],
      ]);
      return {
        mission: obj === "enquete"
          ? `Découvrir qui a volé ${O.un} chez ${mand.n}, et ${O.lui} rapporter avant le contrôle de vendredi. La piste mène chez ${opp.n}.`
          : `Reprendre ${O.un}, volé${O.ee} chez ${mand.n}, avant le contrôle de vendredi. La piste mène chez ${opp.n}.`,
        dit: `${O.Le} a été volé${O.ee} par quelqu'un ${de(opp)}.`,
        vrai: `Il n'y a jamais eu de vol. ${C.n} a vendu ${O.le} ${a(opp)} il y a un mois pour ${raison}. Avant le contrôle de vendredi, ${C.il} doit remettre la main dessus ou désigner un coupable. L'équipe ferait un coupable idéal.`,
        gens: [
          p(C, client(C), "passer le contrôle sans encombre", K(`qu'${C.il} a vendu ${O.le}`), cede),
          p(T, T.m, "quitter la ville avec sa famille", K(`qu'${T.il} a participé à la livraison`), "on lui paie le voyage"),
          p(A, A.m, "garder ce qui a été payé", K("le nom du vendeur"), "on propose un remboursement"),
          p(P, `Travaille avec ${C.c}`, `prendre la place de ${C.c}`, K(`qu'${P.il} a gardé une copie du message de vente`), `on promet de faire tomber ${C.c}`),
        ],
        ind: [
          parle(T, `« C'est ${C.f ? "une dame en tailleur" : "un monsieur en costume"} qui m'a tout remis, en main propre. »`, `« Un vol ? On m'a donné un pourboire pour ${O.lui} porter jusqu'à la voiture. »`),
          i("Sur place", "regarder", `Un reçu daté du mois dernier, signé d'une simple initiale : ${C.c[0]}.`, "La serrure est intacte. Le voleur avait la clé."),
          parle(P, `Possède le message dans lequel ${C.c} fixe son prix.`, `« Demandez à ${C.c} pourquoi l'alarme était coupée ce soir-là. »`),
          parle(A, "« Un vol ? J'ai payé, et cher. »", "Montre la facture. Le nom du vendeur a été rayé, mais il reste lisible."),
        ],
        motif: `${A.n} a payé ${O.le} et ne ${O.lui} rendra que contre remboursement.`,
        q: `L'équipe peut remettre ${O.le} à ${C.c}, ${O.lui} rapporter à ses supérieurs, ou ${O.lui} laisser à ${A.c}.`,
        fonce: `L'équipe rapporte ${O.le} sans se douter de rien. ${A.c} réclame son argent, et ${C.c} fait accuser l'équipe du vol.`,
      };
    },
  },

  {
    id: "colis-vivant", titre: "Il y a quelqu'un dans le caisson", fam: "cible", resume: "Et cette personne commence à se réveiller.",
    pour: ["escorte"], objet: ["un caisson réfrigéré", "le caisson", 0],
    f: ({ C, A, T, P, opp, a, tiers }) => {
      const [qui, bruit, vitre, astral] = r([
        ["un enfant capable de parler aux esprits", "une voix d'enfant chantonne à l'intérieur", "Le givre dessine un visage sur la vitre.",
          ["Une aura paisible, bien plus grande que le caisson.", "Trois petits esprits montent la garde autour du caisson."]],
        ["un témoin endormi de force", "quelqu'un frappe de l'intérieur", "Quand on frappe contre la paroi, quelqu'un répond.",
          ["L'aura d'une personne endormie et très affaiblie.", "Des traces de peur, encore vives, autour du caisson."]],
        ["le clone d'une vedette de la trid", "une voix célèbre récite une réplique à l'intérieur", "Derrière la vitre, on reconnaît le visage d'une vedette de la trid.",
          ["L'aura d'une personne en bonne santé, mais qui n'a jamais rien vécu.", "Une aura aussi neutre que celle d'un nouveau-né."]],
      ]);
      return {
        mission: `Escorter un caisson réfrigéré hors de la ville avant l'aube, malgré ${opp.n}. Il est interdit de l'ouvrir.`,
        dit: "Le caisson contient du matériel médical.",
        vrai: `Le caisson contient ${qui}. ${C.n} l'a fait enlever chez ${opp.n} pour ${tiers.n}. La réfrigération ne tiendra que jusqu'à demain soir. Ensuite, son occupant mourra.`,
        gens: [
          p(C, client(C), "que la livraison se fasse sans questions", K("ce que contient le caisson"), `on ouvre le caisson devant ${lui(C)}`),
          p(P, P.f ? "Infirmière" : "Infirmier", "libérer la personne enfermée dans le caisson", K(`qu'${P.il} a de quoi la réveiller`), "on accepte de l'emmener"),
          p(A, A.m, "récupérer ce qu'on lui a volé", K("combien vaut le caisson"), "on lui rend le caisson intact"),
          p(T, T.m, "que ce caisson s'en aille", B("que le caisson est hanté"), "on prend sa peur au sérieux"),
        ],
        ind: [
          i("Le caisson", "regarder", `Des trous d'aération ont été percés à la main, et ${bruit}.`, vitre),
          parle(P, "Suit le caisson depuis deux jours avec une couverture et des seringues.", "« Si on ne l'ouvre pas avant demain soir, il y aura un mort. »"),
          parle(T, `Refuse de rester seul${T.e} à côté du caisson.`, "« Cette nuit, j'ai entendu du bruit là-dedans. Je n'invente rien. »"),
          i("Le caisson", "astral", astral[0], astral[1]),
        ],
        motif: `${A.n} suit le convoi pour récupérer le caisson, et tient à ce qu'il reste intact.`,
        q: `L'équipe peut livrer le caisson ${a(tiers)}, l'ouvrir, ou le rendre à ${A.c}.`,
        fonce: `L'équipe livre à l'heure. Quelques jours plus tard, ${P.c} la retrouve et lui apprend ce qu'il y avait à l'intérieur.`,
      };
    },
  },

  {
    id: "objet-faux", titre: "L'objet est un faux", fam: "cible", resume: "Celui qui le garde ne le sait pas.",
    pour: ["recuperation_objet"],
    f: ({ C, A, T, P, O, opp }) => ({
      mission: `Reprendre ${O.un}, sous la garde de ${opp.n}, avant samedi. ${C.n} doit l'offrir ce jour-là pour sceller un accord de paix.`,
      dit: `L'original est chez ${opp.n}.`,
      vrai: `L'original n'est plus chez ${opp.n} : il n'y reste qu'une copie. ${P.n} a fabriqué cette copie et vendu l'original. Ni ${C.n} ni ${A.n} ne sont au courant. Si quelqu'un s'en aperçoit samedi, l'accord de paix tombe à l'eau.`,
      gens: [
        p(P, "Faussaire", "quitter la ville avant qu'on découvre la copie", K("où se trouve l'original"), "on admire son travail"),
        p(A, A.m, "trouver un acheteur cette semaine", B("posséder l'original"), `on fait expertiser l'objet devant ${lui(A)}`),
        p(C, client(C), "récupérer l'original avant samedi", K("ce qui arrivera si l'accord échoue"), "on lui dit que l'objet est peut-être faux"),
        p(T, T.m, "un pourboire", K(`que ${P.c} est venu${P.e} deux fois`), "on paie d'avance"),
      ],
      ind: [
        i("Sur place", "regarder", "Sur la photo fournie par le client, l'objet a une rayure. Ici, elle n'y est pas.", "En regardant de près, on voit que l'usure a été peinte."),
        parle(T, "« Quelqu'un est venu l'expertiser avec une mallette. Elle avait l'air plus lourde en repartant. »", `« ${P.f ? "L'experte" : "L'expert"} est venu${P.e} deux fois. La deuxième fois, ${P.il} n'en menait pas large. »`),
        parle(P, "Garde deux copies ratées dans son atelier. Cherche tout de suite à négocier.", "« Vous n'aviez rien remarqué ? Tant mieux, j'y ai passé des semaines. »"),
        i("Les photos de la vente", "pirater", "La rayure est visible sur la photo de lundi, mais plus sur celle de mardi.", "Deux photos prises à un jour d'écart ne montrent pas le même objet."),
      ],
      motif: `${A.n} croit posséder une fortune et la défendra en conséquence.`,
      q: `L'équipe peut livrer la copie sans rien dire, prévenir ${C.c}, ou partir à la recherche de l'original.`,
      fonce: `Samedi, un invité s'aperçoit que c'est un faux. ${C.c} accuse l'équipe d'avoir gardé l'original.`,
    }),
  },

  {
    id: "autre-equipe", titre: "Une autre équipe attend dehors", fam: "tiers", resume: "Elle laisse les runners faire le plus dur.",
    pour: ["chasse_a_la_prime"],
    f: ({ C, V, A, T, P, opp, de, tiers }) => ({
      mission: `Retrouver ${V.n}, ${V.m}, et l'amener en vie à ${C.n}. ${V.Il} se cache chez ${opp.n}.`,
      dit: `Personne d'autre ne cherche ${V.n}.`,
      vrai: `${V.n} a vu la comptabilité secrète ${de(tiers)}. ${C.n} dit vrai et veut l'interroger. Mais ${P.n} dirige une autre équipe, payée pour empêcher cette rencontre. Elle compte attendre dehors et s'emparer de ${V.c} à la sortie.`,
      gens: [
        p(P, P.f ? "Cheffe de l'autre équipe" : "Chef de l'autre équipe", "se faire payer sans perdre personne", K("qu'un membre de son équipe est blessé"), "on lui propose un médecin"),
        p(V, V.m, "cesser de se cacher", K(`qu'${V.il} connaît les chiffres par cœur`), "on lui apprend qui attend dehors"),
        p(C, client(C), `interroger ${V.c} avant tout le monde`, K(`que ${V.c} a vu les comptes ${de(tiers)}`), `on lui demande de qui se cache ${V.c}`),
        p(A, A.m, "toucher l'argent de la planque", K("qu'on ne l'a pas payé" + A.e + " depuis dix jours"), "on règle ce qui lui est dû"),
        p(T, T.m, "vendre ce qu'" + T.il + " a vu", K("quel véhicule utilise l'autre équipe"), "on paie mieux que les autres"),
      ],
      ind: [
        parle(T, "« Vous êtes les deuxièmes à me demander l'heure de la relève. »", "« Il y a déjà des gens qui surveillent l'entrée. Ils ne sont pas avec vous ? »"),
        i("Dehors", "regarder", "Une camionnette est garée là depuis deux nuits. Quatre personnes y dorment à tour de rôle.", "En face, quelqu'un surveille l'entrée avec une paire de jumelles."),
        parle(P, "Accepte de discuter : un membre de son équipe est blessé et ne peut plus attendre.", `« Laissez-nous ${V.c}, et personne d'autre ne sera blessé. »`),
        i("Les communications", "pirater", "Un autre groupe communique tout près, sur un canal chiffré.", `Le même message est envoyé toutes les heures : « ${V.c} n'est pas encore ${V.f ? "sortie" : "sorti"}. »`),
      ],
      motif: `${A.n} défend ${V.c} parce qu'on lui doit de l'argent. Une fois payé${A.e}, ${A.il} laissera passer l'équipe.`,
      q: `L'équipe peut s'entendre avec ${P.c}, l'envoyer sur une fausse piste, ou tenter une sortie en force avec ${V.c}.`,
      fonce: `L'équipe sort affaiblie, avec ${V.c}. ${P.c} l'attend dehors et n'a pas encore tiré un seul coup de feu.`,
    }),
  },

  {
    id: "cible-ruinee", titre: "La cible est ruinée", fam: "cible", resume: "Elle cherche elle-même quelqu'un à plumer.",
    pour: ["arnaque"],
    f: ({ C, V, A, T, opp, de, somme }) => {
      const fete = r(["la vente de charité de samedi", "la soirée de samedi", "l'inauguration de samedi"]);
      return {
        mission: `Soutirer ${somme} à ${V.n}, ${V.m}, avant ${fete}. C'est la somme qu'${V.il} a volée à ${C.n}. ${V.Il} est sous la protection ${de(opp)}.`,
        dit: `${V.n} est riche.`,
        vrai: `${V.n} n'a plus un sou. ${V.Il} a bien volé l'argent de ${C.n}, mais ${V.il} a tout perdu. ${A.n} finance son train de vie et veut être remboursé${A.e} samedi. ${V.c} compte donc plumer les premiers venus, autrement dit l'équipe.`,
        gens: [
          p(V, V.m, `trouver ${somme} avant samedi`, K(`qu'${V.il} a tout perdu`), "on lui propose de monter un coup ensemble"),
          p(C, client(C), `récupérer son argent, ou se venger de ${V.c}`, B("que l'argent existe encore"), "on lui montre l'appartement vide"),
          p(A, A.m, `être remboursé${A.e} samedi`, K("que les bijoux et la voiture lui appartiennent"), "on propose de régler la dette"),
          p(T, T.m, "toucher ses trois mois de salaire en retard", K("que les bijoux sont faux"), "on lui paie un mois"),
        ],
        ind: [
          parle(T, `« On me doit trois mois de salaire. On m'a payé${T.e} en bijoux, et ils sont faux. »`, "« Le champagne ? C'est du mousseux que je verse dans de vieilles bouteilles. »"),
          i("Chez " + V.c, "regarder", "Des marques sur les murs montrent que les tableaux ont été enlevés.", "Une seule pièce est chauffée : celle où l'on reçoit les invités."),
          parle(A, "« Sa fortune ? C'est moi qui la lui prête. »", "« Faites-en ce que vous voulez, mais après samedi. Je veux d'abord mon argent. »"),
          i("Son compte", "pirater", "La même somme entre et sort chaque mois, pour faire illusion.", "Une liste de personnes à escroquer, avec une somme en face de chaque nom."),
        ],
        motif: `${A.n} se moque de ${V.c}, mais tient à son argent. Personne ne touchera à ${V.c} avant samedi.`,
        q: `L'équipe peut monter un coup avec ${V.c}, ${le(V)} livrer à ${A.c}, ou annoncer à ${C.c} que l'argent n'existe plus.`,
        fonce: `${V.c} signe sans discuter. L'argent n'arrive jamais, et ${A.c} réclame la dette à l'équipe.`,
      };
    },
  },

  {
    id: "deja-plumee", titre: "La cible se fait déjà escroquer", fam: "tiers", resume: "Le client a participé à l'escroquerie, puis s'en est fait évincer.",
    pour: ["arnaque"],
    f: ({ C, V, A, P, opp, de, a, somme }) => {
      const [projet, faux, du, son] = r([
        ["une mine", "La mine n'existe pas", "de la mine", "de sa mine"],
        ["un hôpital", "L'hôpital n'existe pas", "de l'hôpital", "de son hôpital"],
        ["un film", "Le film n'existe pas", "du film", "de son film"],
      ]);
      return {
        mission: `Faire signer à ${V.n}, ${V.m}, un virement de ${somme} avant dimanche. ${V.Il} gère l'argent ${de(opp)} et se laisse facilement convaincre.`,
        dit: `Personne d'autre ne s'intéresse à l'argent de ${V.n}.`,
        vrai: `${P.n}, qui vit avec ${V.c}, lui fait financer ${projet} depuis un an. ${faux}, et ${P.c} compte disparaître avec l'argent dimanche. ${C.n} avait préparé cette escroquerie avec ${lui(P)}, puis s'est fait évincer. Quant à l'argent, il appartient en réalité ${a(opp)}.`,
        gens: [
          p(P, `Vit avec ${V.c}`, "tenir jusqu'à dimanche", K(`que ${faux[0].toLowerCase() + faux.slice(1)}`), "on lui laisse une part et de quoi s'enfuir"),
          p(V, V.m, `épouser ${P.c}`, K("que l'argent ne lui appartient pas"), `on lui montre le billet de train de ${P.c}`),
          p(C, client(C), `que ${P.c} perde tout`, K(`qu'${C.il} a préparé l'escroquerie`), `on lui parle de ${P.c}`),
          p(A, A.m, "que les comptes soient justes lundi", B(`que ${V.c} ne commet jamais d'erreur`), "on lui signale un trou dans la caisse"),
        ],
        ind: [
          i("Chez " + V.c, "regarder", `Dans le dossier ${du}, la même photo apparaît trois fois sous trois noms différents.`, "Il y a deux valises sous le lit. Une seule est prête."),
          parle(P, "Propose la moitié de l'argent si l'équipe attend jusqu'à lundi.", "« J'y travaille depuis un an. Laissez-moi jusqu'à dimanche, et vous aurez votre part. »"),
          parle(V, `Montre sa bague de fiançailles et parle ${son} avec fierté.`, "« Je remets tout en place lundi, avec les intérêts. Personne ne s'en apercevra. »"),
          i("Le commlink de " + P.c, "pirater", "Un aller simple pour dimanche, au nom d'une seule personne.", `Un vieux message de ${C.c} : « C'était mon idée, et tu m'as mis${C.e} sur la touche. »`),
        ],
        motif: `${A.n} découvrira lundi qu'il manque de l'argent et cherchera qui a fait signer ce virement.`,
        q: `L'équipe peut doubler ${P.c}, partager avec ${lui(P)}, ou tout révéler à ${V.c}.`,
        fonce: `${V.c} signe et comprend trop tard. ${P.c} dénonce l'équipe à ${A.c} pour sauver sa peau.`,
      };
    },
  },

  {
    id: "client-attaque", titre: "Le client a commandé l'attaque", fam: "client", resume: "Les gardes du corps ne sont là que pour sauver les apparences.",
    pour: ["protection"], sauf: ["naturel"],
    f: ({ C, V, A, P, opp, de }) => ({
      mission: `Protéger ${V.n}, ${V.m}, jusqu'à vendredi. La menace viendrait ${de(opp)}.`,
      dit: `La menace contre ${V.n} vient ${de(opp)}.`,
      vrai: `${C.n} a commandé l'attaque, prévue jeudi soir. Vendredi, ${V.c} doit signer avec ${opp.n} un accord qui ruinerait ${C.c}. Comme ${C.il} a engagé des gardes du corps, personne ne pensera à ${lui(C)}, et les soupçons se porteront sur ${opp.n}.`,
      gens: [
        p(C, client(C), "empêcher la signature", K(`qu'${C.il} a payé les tueurs`), `on lui demande de passer la soirée de jeudi avec ${V.c}`),
        p(V, V.m, "signer vendredi et tourner la page", K(`avec qui ${V.il} doit signer`), "on lui montre que la porte de la cour n'est pas gardée"),
        p(P, `Écrit les discours de ${C.c}`, "rester en dehors de cette histoire", K("qu'on lui a déjà commandé un éloge funèbre"), "on promet de ne pas citer son nom"),
        p(A, A.m, `que ${V.c} soit en vie pour la signature`, K(`qu'${A.il} prévoit d'enlever ${V.c} pour ${le(V)} mettre à l'abri`), "on lui parle de l'accord"),
      ],
      ind: [
        i("Le contrat", "regarder", "Une clause interdit de poster un garde à la porte de la cour, « par souci de discrétion ».", "Le contrat prend fin jeudi à minuit, alors que la signature a lieu vendredi."),
        parle(V, `« Je n'ai aucun problème avec eux, nous signons un accord vendredi. ${C.c} ne vous a rien dit ? »`, `« ${C.c} m'a demandé trois fois de ne pas signer. Depuis, plus un mot. »`),
        parle(P, `« On m'a commandé deux discours pour vendredi. Dans l'un des deux, ${V.c} est mort${V.e}. »`, "Conseille à l'équipe de ne pas être là jeudi soir, sans dire pourquoi."),
        i("Le compte de " + C.c, "pirater", "Deux acomptes versés le même jour : l'un pour l'équipe, l'autre pour « jeudi soir ».", "Une couronne mortuaire commandée mardi, à livrer samedi."),
      ],
      motif: `${A.n} a besoin de la signature de ${V.c}. Mercredi, ${A.il} enverra des hommes l'enlever pour ${le(V)} mettre à l'abri.`,
      q: `L'équipe peut protéger ${V.c} contre ${C.c}, ${le(V)} confier à ${A.c}, ou monnayer son silence.`,
      fonce: `Jeudi, les tueurs passent par la cour. Si ${V.c} meurt, on accuse l'équipe. Sinon, ${C.c} recommencera et s'en prendra aussi aux runners.`,
    }),
  },

  {
    id: "victime-lettres", titre: "La victime a écrit les menaces", fam: "cible", resume: "Il lui fallait des témoins armés.",
    pour: ["protection"], sauf: ["naturel"],
    f: ({ C, V, A, T, P, opp, de }) => {
      const frere = r([true, false]);
      const proche = frere ? "son frère" : "sa fille";
      return {
        mission: `Protéger ${V.n}, ${V.m}, pendant trois jours. ${V.Il} a reçu trois lettres de menace, signées ${de(opp)}.`,
        dit: `Les lettres reçues par ${V.n} viennent ${de(opp)}.`,
        vrai: `${V.n} a écrit ces lettres de menace. ${V.Il} a vu ${A.n} enlever ${frere ? "le frère" : "la fille"} de ${P.n}, mais personne ne l'a cru${V.e}. Le troisième soir, ${V.il} compte se rendre chez ${A.c} avec ses gardes du corps et ${le(A)} forcer à avouer devant témoins.`,
        gens: [
          p(V, V.m, "des aveux devant témoins", K(`qu'${V.il} a écrit les lettres`), `on lui dit qu'on ${le(V)} croit`),
          p(P, "Cherche " + proche, `savoir ce qu'${frere ? "il" : "elle"} est ${frere ? "devenu" : "devenue"}`, K(`que ${V.c} a tout vu`), "on propose de participer aux recherches"),
          p(A, A.m, "que personne ne rouvre cette affaire", K("où se trouve " + (frere ? "le disparu" : "la disparue")), `on lui fait croire que ${V.c} a laissé un témoignage écrit`),
          p(C, client(C), "que tout se passe bien pendant trois jours", B("que les lettres sont authentiques"), "on lui montre le journal découpé"),
          p(T, T.m, "que la rue reste tranquille", K(`que ${V.c} surveille la porte de ${A.c}`), "on lui offre une cigarette"),
        ],
        ind: [
          i("Chez " + V.c, "regarder", "Le journal de la veille a été découpé. Les chutes sont dans la corbeille.", "La colle et les ciseaux sont encore sur la table, avec une quatrième lettre inachevée."),
          parle(P, `« ${V.c} est la seule personne qui m'aide encore à chercher. »`, `Montre une photo de ${proche}, prise devant chez ${A.c}.`),
          parle(T, `« ${V.c} ? ${V.Il} surveille la porte de ${A.c} tous les soirs. »`, `« Des menaces contre ${V.c} ? C'est plutôt ${lui(V)} qui épie les gens. »`),
          i("Le commlink de " + V.c, "pirater", `Un message destiné à ${A.c}, jamais envoyé : « Vous avouerez devant témoins. »`, "Six plaintes déposées en un mois, toutes classées sans suite."),
        ],
        motif: `${A.n} n'a menacé personne. Mais si ${V.c} débarque chez ${lui(A)} avec des gens armés, ${A.il} tirera pour protéger son secret.`,
        q: `L'équipe peut accompagner ${V.c} chez ${A.c}, l'en empêcher, ou tout raconter à ${C.c}.`,
        fonce: `Rien ne se passe pendant trois jours. Le dernier soir, ${V.c} fausse compagnie à l'équipe et se rend seul${V.e} chez ${A.c}.`,
      };
    },
  },

  /* ---- L'équipe n'est pas seule à avoir un plan ---- */
  {
    id: "gardien-complice", titre: "Le gardien est dans le coup", fam: "tiers", resume: "Il a fait venir l'équipe pour couvrir ses propres vols.",
    pour: ["sabotage", "vol_donnees", "recuperation_objet", "extraction"], sauf: ["naturel"], metier: ["Garde de nuit", "Garde de nuit"],
    f: ({ C, V, A, T, P, O, k, opp, de }) => {
      const commun = {
        motif: `${A.n} cherche depuis des mois qui vole dans les réserves. Des inconnus surpris en pleine nuit feraient des coupables idéaux.`,
      };
      const autres = [
        p(A, A.m, "savoir qui vole dans les réserves", B(`que ${T.c} est irréprochable`), "on lui donne un nom"),
        p(C, client(C), "que le contrat soit rempli, rien de plus", B(`que ${T.c} aide par conviction`), "on lui parle des vols"),
      ];
      const comptes = p(P, "Tient les comptes", `éviter de payer à la place de ${T.c}`, K("que les chiffres sont faux"), "on promet de ne pas citer son nom");
      if (k === "P") return {
        ...commun,
        mission: `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n}. Un appel au secours est arrivé, avec le plan des lieux et l'heure des rondes.`,
        dit: `L'appel au secours vient de ${V.n}.`,
        vrai: `L'appel au secours vient de ${T.n}, qui surveille ${V.c}. ${T.Il} vole dans les réserves, et ${V.c} l'a découvert. Une fois ${V.c} ${V.f ? "partie" : "parti"}, il n'y aura plus de témoin, et l'équipe sera accusée des vols.`,
        gens: [
          p(V, V.m, `dénoncer ${T.c} avant de partir`, K("qui vole dans les réserves"), "on lui demande qui a écrit l'appel au secours"),
          p(T, T.m, "que l'équipe réussisse et soit accusée des vols", K(`qu'${T.il} a écrit l'appel au secours`), "on lui montre les étagères vides"),
          ...autres,
        ],
        ind: [
          parle(V, "« Je n'ai appelé personne. En revanche, je sais qui vole ici. »", `« Demandez à ${T.c} pourquoi ma porte n'est jamais fermée. »`),
          i("Sur place", "regarder", `La porte de ${V.c} n'est pas verrouillée. Dans les réserves, la moitié des étagères sont vides.`, "Chaque nuit, il manque une heure dans le registre des rondes, toujours la même."),
          parle(T, `Presse l'équipe d'emmener ${V.c} et de ne pas l'écouter.`, `« Dépêchez-vous. Et ne croyez pas un mot de ce que ${V.c} vous racontera. »`),
          i("L'appel au secours", "pirater", "Il a été envoyé depuis le poste de garde.", `Il a été écrit un soir où ${V.c} n'avait pas accès à un commlink.`),
        ],
        q: `L'équipe peut emmener ${V.c} sans rien dire, dénoncer ${T.c}, ou lui faire payer son silence.`,
        fonce: `${V.c} raconte tout pendant le trajet. Le lendemain, on réclame à l'équipe un an de marchandises volées.`,
      };
      if (k === "L") return {
        ...commun,
        mission: `Mettre hors service ${O.le} ${de(opp)}. Quelqu'un sur place a fourni le plan des lieux et l'heure des rondes.`,
        dit: "Un membre du personnel aide l'équipe par conviction.",
        vrai: `${T.n} a fourni les plans pour couvrir ses vols. Depuis un an, ${T.il} revend les pièces neuves et en monte de vieilles à la place. Un contrôle est prévu après-demain. Si l'installation brûle, les preuves disparaissent, et l'équipe sera accusée.`,
        gens: [
          p(T, T.m, "que l'installation brûle entièrement", K(`qu'${T.il} a revendu les pièces neuves`), "on lui parle du contrôle"),
          autres[0], comptes, autres[1],
        ],
        ind: [
          i("Sur place", "regarder", "L'intérieur est rouillé, alors que la dernière révision date du mois dernier.", "Des pièces hors d'âge ont été remontées avec des vis neuves."),
          parle(P, "Montre les factures : on a acheté assez de pièces neuves pour tout refaire deux fois.", "« Sur le papier, tout est neuf. Allez donc voir vous-mêmes. »"),
          parle(T, "Insiste pour que tout brûle. Une simple panne ne lui suffit pas.", "« Tant que vous y êtes, brûlez aussi le registre d'entretien. »"),
          i("Le registre d'entretien", "pirater", "Un contrôle est prévu après-demain.", `${T.c} a demandé trois fois le report du contrôle.`),
        ],
        q: `L'équipe peut tout brûler comme ${T.c} le souhaite, provoquer une simple panne, ou dénoncer ${T.c} à ${A.c}.`,
        fonce: `L'installation brûle, et les preuves avec. ${T.c} jure avoir vu l'équipe emporter les pièces neuves.`,
      };
      return {
        ...commun,
        mission: `${O.verbe} ${O.un}, sous la garde de ${opp.n}. Quelqu'un sur place a indiqué la cachette et l'heure des rondes.`,
        dit: "Un membre du personnel aide l'équipe par conviction.",
        vrai: `${T.n} a indiqué la cachette pour couvrir ses propres vols. Depuis un an, ${T.il} se sert dans les réserves qu'${T.il} est censé${T.e} garder. Après le passage de l'équipe, on fera l'inventaire, et elle sera accusée d'avoir tout pris.`,
        gens: [
          p(T, T.m, "que l'équipe réussisse et soit accusée des vols", K(`qu'${T.il} se sert dans les réserves depuis un an`), "on lui montre les étagères vides"),
          autres[0], comptes, autres[1],
        ],
        ind: [
          i("Sur place", "regarder", `${O.Le} est bien en évidence sur une étagère. Toutes les autres étagères sont vides.`, "Les cartons du fond sont remplis de briques."),
          parle(P, "Montre deux inventaires, faits à un an d'écart. Presque tout a disparu entre les deux.", "« Il manque un an de marchandises, et c'est moi qu'on soupçonne. »"),
          parle(T, "Demande à l'équipe de forcer la porte en sortant, « pour que ça fasse vrai ».", "« Prenez aussi une caisse ou deux. Personne ne fera la différence. »"),
          i("Les caméras", "pirater", `${T.c} sort une caisse tous les mardis, depuis des mois.`, "Chaque mardi, les images du couloir ont été remplacées par un enregistrement."),
        ],
        q: `L'équipe peut prendre ${O.le} sans rien dire, dénoncer ${T.c}, ou se servir elle aussi.`,
        fonce: `L'équipe prend ${O.le} sans difficulté. Le lendemain, on lui réclame un an de marchandises volées.`,
      };
    },
  },

  {
    id: "adversaire-attend", titre: "L'adversaire attend l'équipe", fam: "vrai", resume: "Il a lui aussi intérêt à ce qu'elle réussisse.",
    pour: ["extraction", "protection", "recuperation_objet", "vol_donnees"], sauf: ["naturel"],
    f: ({ C, V, A, T, P, O, k, obj, opp }) => {
      const laisse = p(T, T.m, "éviter les ennuis", K(`qu'${T.il} a l'ordre de laisser entrer l'équipe`), "on lui demande qui a donné cet ordre");
      if (obj === "protection") return {
        mission: `Protéger ${V.n}, ${V.m}, pendant trois jours. Une lettre anonyme annonce sa mort. Elle a été envoyée de chez ${opp.n}.`,
        dit: `L'auteur de la lettre veut tuer ${V.n}.`,
        vrai: `${A.n} a écrit la lettre pour prévenir ${V.c}, pas pour ${le(V)} menacer. Ses supérieurs lui ont ordonné de tuer ${V.c}, et ${A.il} refuse. ${A.Il} attend les gardes du corps pour leur proposer de simuler sa mort.`,
        gens: [
          p(A, A.m, `sauver ${V.c} sans y laisser sa peau`, K(`qu'${A.il} a écrit la lettre`), "on lui montre la lettre"),
          p(V, V.m, "retrouver le sommeil", K(`qu'${V.il} a reconnu l'écriture`), `on lui parle de ${A.c}`),
          laisse,
          p(C, client(C), `que ${V.c} s'en sorte`, B(`que ${A.c} est incorruptible`), `on lui montre l'ordre reçu par ${A.c}`),
        ],
        ind: [
          parle(V, "« Je connais cette écriture. Nous avons travaillé ensemble. »", `« Je n'ai pas d'ennemis. Mais j'ai déjà vu cette écriture, chez ${A.f ? "une amie" : "un ami"}. »`),
          i("Chez " + V.c, "regarder", "La lettre précise le jour, l'heure et la porte par laquelle le tueur doit entrer.", "Au dos de la lettre, quelqu'un a dessiné un plan de l'immeuble et entouré la sortie la plus sûre."),
          parle(T, "Doit remettre une adresse aux gardes du corps. N'en sait pas plus.", "« On m'a dit de vous laisser passer, et seulement vous. »"),
          i("Le commlink de " + A.c, "pirater", `L'ordre de tuer ${V.c}, reçu deux fois et resté sans réponse.`, "Trois soirs de suite, une recherche sur la façon de simuler une mort."),
        ],
        motif: `${A.n} vient pour parler. Mais si rien ne se passe d'ici trois jours, ses supérieurs enverront quelqu'un d'autre.`,
        q: `L'équipe peut simuler la mort de ${V.c}, livrer ${A.c} à ses supérieurs, ou tenir bon pendant trois jours.`,
        fonce: `L'équipe repousse ${A.c}. Ses supérieurs envoient alors un autre tueur, qui n'a pas ses scrupules.`,
      };
      if (k === "P") return {
        mission: `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n} avant vendredi. ${V.Il} est ${V.f ? "retenue" : "retenu"} contre son gré.`,
        dit: `${A.n} ne laissera jamais sortir ${V.n}.`,
        vrai: `${A.n}, qui garde ${V.n}, veut l'aider à s'enfuir. Ses supérieurs comptent se débarrasser de ${V.c} vendredi. ${A.Il} a donc prévenu ${C.n}, et attend l'équipe pour partir avec elle.`,
        gens: [
          p(A, A.m, `s'enfuir avec ${V.c}`, K(`qu'${A.il} a prévenu ${C.c}`), "on lui propose une place dans la voiture"),
          p(V, V.m, `que l'équipe emmène aussi ${A.c}`, K(`que ${A.c} veut s'enfuir aussi`), `on promet d'emmener ${A.c}`),
          laisse,
          p(C, client(C), `revoir ${V.c} en vie`, B(`que ${A.c} est incorruptible`), `on lui montre l'ordre reçu par ${A.c}`),
        ],
        ind: [
          parle(V, `Refuse de partir sans ${A.c}.`, "« Nous partons tous les deux, ou pas du tout. »"),
          i("Sur place", "regarder", `Deux sacs de voyage sont prêts dans la chambre de ${V.c}. L'un des deux n'est pas à ${lui(V)}.`, "La caméra du couloir est débranchée, et il n'y a pas de garde devant la porte."),
          parle(T, "« On m'a dit de prendre ma pause maintenant, et de ne pas me presser. »", "« J'ai reçu l'ordre de ne rien voir ce soir. Ne me demandez pas pourquoi. »"),
          i("Le commlink de " + A.c, "pirater", `L'ordre de se débarrasser de ${V.c} avant vendredi.`, "Deux billets pour la même destination, achetés hier."),
        ],
        motif: `${A.n} ne tirera pas sur l'équipe. Mais ses supérieurs se lanceront à la poursuite des fugitifs dès qu'ils trouveront la chambre vide.`,
        q: `L'équipe peut emmener ${A.c} avec ${V.c}, ${le(A)} laisser sur place, ou renégocier avec ${C.c}.`,
        fonce: `L'équipe assomme ${A.c} et emmène ${V.c}, qui ne le lui pardonnera pas. Au matin, ${A.c} est mort${A.e}.`,
      };
      return {
        mission: `${O.verbe} ${O.un}, sous la garde de ${opp.n}. Une première équipe s'y est déjà cassé les dents.`,
        dit: "La première équipe est tombée dans un piège.",
        vrai: `${A.n} veut faire disparaître ${O.le}, qui prouve une de ses fautes. ${A.Il} ne peut pas le faire sans se compromettre. ${A.Il} a donc laissé filtrer la cachette, et attend l'équipe pour lui proposer le double si elle détruit tout.`,
        gens: [
          p(A, A.m, `faire détruire ${O.le}`, K(`ce que prouve ${O.le}`), "on lui propose de tout détruire"),
          p(P, P.f ? "Rescapée de la première équipe" : "Rescapé de la première équipe", "récupérer son matériel et prendre sa revanche", K(`que ${A.c} cherchait à négocier`), "on lui rend son matériel"),
          laisse,
          p(C, client(C), `récupérer ${O.le} intact${O.ee}`, B(`que ${A.c} est incorruptible`), "on lui raconte ce qui est arrivé à la première équipe"),
        ],
        ind: [
          parle(P, `« ${A.c} nous attendait. On a tiré avant de lui laisser le temps de parler. »`, "« Ils tiraient au-dessus de nos têtes. S'ils avaient voulu nous tuer, je ne serais pas là. »"),
          i("Sur place", "regarder", `Des impacts de balle rebouchés, et deux chaises installées face à face à côté ${O.la}.`, `${O.Le} est bien en évidence sur une table, avec une bouteille et des verres propres.`),
          parle(T, `« On m'a demandé d'être aimable avec vous. »`, "« Vous avez un jour de retard. On m'avait dit de vous laisser passer hier. »"),
          i("L'agenda de " + A.c, "pirater", "Une plage « Visiteurs » est réservée tous les soirs depuis trois semaines.", "Une note : « Proposer le double à la prochaine équipe. »"),
        ],
        motif: `${A.n} joue sa carrière. Si ${O.le} quitte les lieux, ${A.il} donnera l'ordre de tirer.`,
        q: `L'équipe peut livrer ${O.le} à ${C.c}, ${O.lui} détruire pour le compte de ${A.c}, ou en garder une preuve pour faire chanter les deux.`,
        fonce: `L'équipe prend ${O.le} de force. ${A.c} n'a plus rien à perdre et se lance à ses trousses.`,
      };
    },
  },

  {
    id: "client-peur", titre: "Le client n'ose pas dire qu'il est menacé", fam: "vrai", resume: "Il s'arrange pour que l'équipe reste près de lui.",
    pour: ["protection", "escorte", "filature", "enquete"],
    f: ({ C, V, A, T, P, O, obj, de, opp }) => {
      const [m, sujet] = r([
        ["a témoigné sous un faux nom", "ton faux nom"],
        ["a refusé de signer un faux rapport", "ce rapport"],
        ["a manqué à sa parole", "ta parole"],
      ]);
      const gens = (x) => [
        p(C, client(C), "rester en vie jusqu'à la fin de la semaine", K("que quelqu'un veut sa mort"), "on lui demande pourquoi les serrures ont été changées"),
        p(A, A.m, `faire payer ${C.c}`, K("la date limite qu'on lui a donnée"), "on lui apporte des excuses ou de l'argent"),
        x,
        p(P, `Vit avec ${C.c}`, `que quelqu'un vienne en aide à ${C.c}`, K(`que ${C.c} ${m}`), "on promet de rester toute la nuit"),
      ];
      const serrures = parle(P, `« ${C.Il} a fait changer les serrures trois fois. Demandez-lui pourquoi. »`, `« ${C.Il} dort dans la salle de bains, parce que c'est la seule pièce sans fenêtre. »`);
      const motif = `${A.n} n'en veut qu'à ${C.n}, et laissera tranquilles ceux qui ne s'interposent pas.`;
      if (obj === "protection") return {
        mission: `Protéger ${V.n}, ${V.m}, pendant trois jours. ${V.Il} loge chez ${C.n}. La menace viendrait ${de(opp)}.`,
        dit: `C'est ${V.n} qu'on menace.`,
        vrai: `Personne n'en veut à ${V.n}. C'est ${C.n} qu'on veut tuer, parce qu'${C.il} ${m}. En faisant protéger ${V.c}, qui loge chez ${lui(C)}, ${C.il} se fait protéger sans avoir à l'avouer.`,
        gens: gens(p(V, V.m, "rendre service et rentrer", B("à une simple invitation"), "on lui montre que sa chambre donne sur la rue")),
        ind: [
          parle(V, `« Qui pourrait m'en vouloir ? C'est ${C.c} qui a insisté pour que je reste. »`, "« Des gardes du corps, pour moi ? On m'a invité" + V.e + " à passer la semaine, c'est tout. »"),
          i("Sur place", "regarder", `La chambre de ${C.c} a des volets blindés. Celle de ${V.c} n'en a pas.`, `Des mégots sous la fenêtre de ${C.c}. Quelqu'un surveille sa chambre depuis plusieurs jours.`),
          serrures,
          i("La lettre de menace", "regarder", `Un nom a été gratté, puis remplacé par celui de ${V.c}.`, `La lettre parle de « ${sujet} ». ${V.c} ne voit pas du tout de quoi il s'agit.`),
        ],
        motif,
        q: `L'équipe peut protéger ${C.c} sans rien dire, exiger la vérité et une meilleure paie, ou négocier avec ${A.c}.`,
        fonce: `L'équipe ne quitte pas ${V.c} des yeux. Pendant ce temps, on tue ${C.c} dans la pièce voisine.`,
      };
      if (obj === "escorte") return {
        mission: `Escorter ${V.n}, ${V.m}, hors de la ville avant l'aube, malgré ${opp.n}. ${C.n} fera le voyage aussi, « pour les papiers ».`,
        dit: `C'est ${V.n} qu'on cherche.`,
        vrai: `Personne ne cherche ${V.n}. C'est ${C.n} qui s'enfuit, parce qu'${C.il} ${m}. ${V.c} ne sert que de prétexte : ${C.c} a honte de demander une escorte pour ${C.f ? "elle-même" : "lui-même"}.`,
        gens: gens(p(V, V.m, `être payé${V.e} pour un simple aller-retour`, B("à un voyage sans histoire"), "on lui parle du danger")),
        ind: [
          parle(V, "« On m'a promis mille nuyens pour un simple aller-retour. »", "« Je rentre demain. Quelqu'un en a après moi, vous dites ? »"),
          i("Au départ", "regarder", `${V.c} n'a qu'un petit sac. ${C.c} a rempli le coffre de valises.`, `${C.c} s'assoit au milieu de la banquette, le plus loin possible des vitres.`),
          serrures,
          i("Les réservations", "pirater", `Un aller simple au nom de ${C.c}, et un aller-retour au nom de ${V.c}.`, `${C.c} a réservé trois hôtels sous trois noms différents.`),
        ],
        motif,
        q: `L'équipe peut escorter ${C.c} sans rien dire, exiger une meilleure paie, ou négocier avec ${A.c}.`,
        fonce: `Au premier barrage, l'équipe fait rempart autour de ${V.c}. Mais c'est ${C.c} qu'on vise.`,
      };
      if (obj === "filature") return {
        mission: `Suivre ${V.n}, ${V.m}, pendant trois jours. ${C.n} ${V.f ? "la soupçonne d'être une employée déloyale" : "le soupçonne d'être un employé déloyal"}, au service ${de(opp)}.`,
        dit: `${V.n} travaille pour ${C.n} et ${le(C)} trahit.`,
        vrai: `${V.n} n'a jamais travaillé pour ${C.n}. ${V.Il} surveille ${C.c} depuis une semaine pour le compte ${de(opp)}, parce que ${C.c} ${m}. ${C.c} voudrait savoir quand on viendra ${le(C)} tuer, mais n'ose pas dire qu'${C.il} est en danger.`,
        gens: gens(p(V, V.m, "rendre son rapport et passer à autre chose", K("qui lui a commandé ce rapport"), "on lui paie le double")),
        ind: [
          i("Dans la rue", "regarder", `${V.c} passe ses soirées dans une voiture, en face de chez ${C.c}.`, `Dans la voiture de ${V.c} : des jumelles et un carnet où sont notés les horaires de ${C.c}.`),
          parle(V, `« Vous me suivez ? Mais moi, on me paie pour surveiller ${C.c}. »`, `« ${C.c} ? Je note ses allées et venues. On me paie mille nuyens par jour. »`),
          serrures,
          i("Le fichier du personnel", "pirater", `Le nom de ${V.c} n'y figure pas et n'y a jamais figuré.`, `${V.c} est payé${V.e} par ${opp.n}, pas par ${C.c}.`),
        ],
        motif,
        q: `L'équipe peut protéger ${C.c}, acheter le rapport de ${V.c}, ou aller trouver ${A.c}.`,
        fonce: `L'équipe suit ${V.c} pendant trois jours. Le dernier soir, ${V.il} rentre chez ${lui(V)}, et ${A.c} prend la relève.`,
      };
      return {
        mission: `Découvrir qui a volé ${O.un} chez ${C.n}. La piste mène chez ${opp.n}.`,
        dit: "C'est un cambriolage ordinaire.",
        vrai: `Le vol était un avertissement. ${A.n} a pris ${O.le} dans la chambre de ${C.n} pendant son sommeil, parce que ${C.c} ${m}. ${C.Il} sait très bien qui est venu. ${C.Il} voudrait que l'équipe reste auprès de ${lui(C)}, mais n'ose pas le demander.`,
        gens: gens(p(T, T.m, "éviter les ennuis", K(`qu'${T.il} a vu quelqu'un entrer sans forcer la porte`), "on promet de ne pas citer son nom")),
        ind: [
          i("Chez " + C.c, "regarder", `${O.Le} se trouvait sur la table de nuit. Le voleur n'a pas touché à l'argent laissé dans l'entrée.`, "La porte n'a pas été forcée. Un mot a été laissé sur l'oreiller : « La prochaine fois, je ne me contenterai pas d'un objet. »"),
          parle(T, `« La personne est entrée avec une clé. Elle est restée dix minutes, puis elle est repartie avec ${O.le}. »`, "« Je n'ai rien dit, parce que j'ai cru que c'était quelqu'un de la famille. »"),
          serrures,
          parle(A, `Rend ${O.le} sans discuter : ${C.c} a compris le message.`, `« Reprenez-${O.lui}. Je voulais seulement lui montrer que je peux entrer chez ${lui(C)}. »`),
        ],
        motif,
        q: `L'équipe peut rapporter ${O.le} et s'en aller, rester pour protéger ${C.c}, ou négocier avec ${A.c}.`,
        fonce: `L'équipe retrouve ${O.le} et touche sa paie. Le soir même, on tue ${C.c}.`,
      };
    },
  },

  {
    id: "diversion", titre: "L'équipe sert de diversion", fam: "client", resume: "Le vrai vol a lieu dans le bâtiment d'en face.",
    pour: ["sabotage", "vol_donnees", "recuperation_objet", "intimidation", "arnaque"], sauf: ["naturel"], mand: "*",
    f: ({ C, V, A, T, P, O, k, obj, de, a, mand, opp, somme }) => {
      const [butin, court, vol] = r([
        [`un coffre où sont conservées les reconnaissances de dette ${de(mand)}`, "le coffre", "vider le coffre"],
        [`un stock de drogue volé ${a(mand)}`, "le stock", "reprendre le stock"],
        [`la liste des espions infiltrés chez ${mand.n}`, "la liste", "voler la liste"],
      ]);
      const x = k === "P" ? V.c : O.le;
      const dx = k === "P" ? "de " + V.c : O.la;
      return {
        mission: {
          sabotage: `Mettre hors service ${O.le} ${de(opp)}, jeudi à minuit précis, sans faire de victime.`,
          vol_donnees: `Voler ${O.un}, sous la garde de ${opp.n}, jeudi à minuit précis.`,
          recuperation_objet: `Reprendre ${O.un}, sous la garde de ${opp.n}, jeudi à minuit précis.`,
          intimidation: `Convaincre ${V.n}, ${V.m}, de quitter la ville. L'équipe doit aller ${le(V)} trouver chez ${opp.n}, jeudi à minuit précis.`,
          arnaque: `Faire signer à ${V.n}, ${V.m}, un virement de ${somme}, jeudi à minuit précis. ${V.Il} est sous la protection ${de(opp)}.`,
        }[obj],
        dit: `${C.n} ne s'intéresse qu'à ${k === "P" ? V.n : O.le}.`,
        vrai: `${C.n} se sert de l'équipe comme diversion. Les gardes chargés ${dx} surveillent aussi ${butin}, dans le bâtiment d'en face. Quand l'alarme sonnera, ils se précipiteront tous vers l'équipe. Une seconde équipe en profitera pour ${vol}.`,
        gens: [
          p(C, client(C), "que l'alarme sonne à l'heure prévue", K("qu'une seconde équipe est engagée"), "on refuse l'horaire"),
          k === "P"
            ? p(V, V.m, `que ses gardes restent près de ${lui(V)}`, B("que personne n'osera s'en prendre à " + lui(V)), "on lui parle du bâtiment d'en face")
            : p(T, T.m, `finir son service sans être blessé${T.e}`, K("que tous les gardes viendront ici à la première alarme"), "on lui laisse le temps de partir"),
          p(P, "Loue des véhicules", `être payé${P.e} pour les deux camionnettes`, K("qu'il y a deux équipes"), "on règle la facture"),
          p(A, A.m, `protéger ${court}`, B(`que l'équipe n'en veut qu'à ${x}`), "on lui parle du bâtiment d'en face"),
        ],
        ind: [
          k === "P"
            ? parle(V, "« Mes gardes ? Ils surveillent aussi le bâtiment d'en face. »", "« Vous avez choisi le mauvais soir : ils sont dix ici, et vingt en face. »")
            : parle(T, "« Ici, on n'est que deux. Mais à la moindre alarme, les vingt gardes d'en face rappliquent. »", "« Il n'y a presque rien à garder ici. C'est en face que ça se passe. »"),
          i("Sur place", "regarder", "Il n'y a qu'une alarme, installée récemment. Elle est reliée au bâtiment d'en face.", "Les gardes font la navette entre ce bâtiment et celui d'en face, où ils sont bien plus nombreux."),
          parle(P, "A loué deux camionnettes au même client, pour la même heure, à deux adresses différentes.", "« La seconde camionnette ? Elle a été payée d'avance, par la même personne. »"),
          i("Le contrat", "regarder", "L'équipe a carte blanche sur la méthode, mais pas sur l'heure : la clause est soulignée.", "Le contrat prévoit une prime si l'alarme se déclenche."),
        ],
        motif: `${A.n} dispose de vingt gardes pour protéger ${court}, et prendra l'équipe pour les complices du vrai vol.`,
        q: `L'équipe peut exiger le double pour servir de diversion, prendre la seconde équipe de vitesse, ou prévenir ${A.c}.`,
        fonce: `Vingt gardes tombent sur l'équipe. Si elle s'en sort, ${A.c} la croit complice du vrai vol.`,
      };
    },
  },

  {
    id: "autre-camp", titre: "Le client travaille pour l'autre camp", fam: "client", resume: "Il veut faire échouer une trêve.",
    pour: ["sabotage", "vol_donnees", "recuperation_objet", "liquidation", "intimidation", "extraction", "filature"], mand: "*",
    f: ({ C, V, A, T, P, O, k, obj, de, opp, mand, tiers }) => {
      const x = k === "P" ? V.c : O.le;
      return {
        mission: {
          sabotage: `Mettre hors service ${O.le}, chez ${opp.n}, sans faire de victime.`,
          vol_donnees: `Voler ${O.un}, sous la garde de ${opp.n}.`,
          recuperation_objet: `Reprendre ${O.un}, sous la garde de ${opp.n}.`,
          liquidation: `Éliminer ${V.n}, ${V.m}, sous la protection ${de(opp)}.`,
          intimidation: `Convaincre ${V.n}, ${V.m}, de quitter la ville avant demain soir. ${V.Il} se croit en sécurité chez ${opp.n}.`,
          extraction: `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n}.`,
          filature: `Suivre ${V.n}, ${V.m}, pendant trois jours, et noter toutes ses rencontres avec ${opp.n}.`,
        }[obj] + " Le matériel est fourni.",
        dit: `${C.n} travaille pour ${mand.n}.`,
        vrai: `${C.n} ne travaille pas pour ${mand.n}, mais pour ${tiers.n}, à qui une guerre profiterait. ${
          k === "P" ? `${V.n} sert d'intermédiaire entre ${mand.n} et ${opp.n}, qui négocient la paix.`
          : k === "L" ? `${maj(mand.n)} et ${opp.n} partagent cette installation depuis leur trêve.`
          : `${O.Le} sert de garantie à la trêve entre ${mand.n} et ${opp.n}.`
        } ${obj === "filature" ? `Si ${V.c} découvre qu'on ${le(V)} suit avec du matériel ${de(mand)}, les négociations sont rompues.` : `Si le coup semble venir ${de(mand)}, la trêve est rompue.`}`,
        gens: [
          p(C, C.f ? "La fausse cliente" : "Le faux client", "que l'équipe se fasse remarquer", K(`qu'${C.il} travaille pour ${tiers.n}`), `on lui demande qui est son supérieur chez ${mand.n}`),
          ...(k === "P" ? [p(V, V.m, "que la trêve tienne jusqu'à la signature", K("qu'" + V.il + " a un laissez-passer des deux camps"), "on lui montre le matériel fourni")] : []),
          p(A, A.m, `protéger ${x}`, B(`qu'un mauvais coup se prépare chez ${mand.n}`), "on lui montre l'accord de trêve"),
          p(P, `Travaille réellement pour ${mand.n}`, "sauver la trêve", K("que l'accord définitif n'est pas encore signé"), `on lui décrit ${C.c}`),
          p(T, T.m, "vendre ce qu'" + T.il + " sait", K(`qu'${T.il} a vu ${C.c} avec des gens ${de(tiers)}`), "on paie d'avance"),
        ],
        ind: [
          parle(P, k === "P" ? `« Nous n'avons engagé personne contre ${V.c}. Au contraire, nous payons sa protection. »` : "« Nous n'avons engagé personne. Ce serait la fin de la trêve. »", `« ${C.c} ? Personne de ce nom ne travaille chez nous. »`),
          i("Le matériel fourni", "regarder", `Chaque pièce porte la marque ${de(mand)}. C'est trop voyant pour être une erreur.`, `Une carte de visite ${de(mand)} est glissée dans un sac, comme si on voulait qu'elle soit retrouvée.`),
          k === "P"
            ? parle(V, `Montre deux laissez-passer, l'un ${de(mand)}, l'autre ${de(opp)}.`, obj === "filature" ? "« S'ils apprennent qu'on me suit, les deux camps croiront à une trahison. »" : "« S'il m'arrive quelque chose, les deux camps reprendront les armes. »")
            : parle(A, "Montre l'accord de trêve, signé par les deux camps.", `« Si vous touchez à ${O.le}, la guerre reprend dès ce soir. »`),
          parle(T, `A vu ${C.c} dîner avec des gens ${de(tiers)}.`, `« ${C.c} ? ${C.Il} vient souvent, toujours avec des gens ${de(tiers)}. »`),
        ],
        motif: `Pour ${A.n}, s'en prendre à ${x} revient à rompre la trêve. Ses gardes tireront sans sommation.`,
        q: `L'équipe peut aller au bout du contrat, prévenir ${mand.n}, ou tendre un piège à ${C.c}.`,
        fonce: ({
          extraction: `${V.c} disparaît.`, filature: `${V.c} s'aperçoit qu'on ${le(V)} suit.`, intimidation: `${V.c} quitte la ville.`,
          liquidation: `${V.c} meurt.`, sabotage: "L'installation tombe en panne.",
        }[obj] || `${O.Le} disparaît.`) + " La trêve est rompue dans la nuit, et les deux camps cherchent les responsables.",
      };
    },
  },

  {
    id: "plan-vendu", titre: "Quelqu'un a vendu la mèche", fam: "tiers", resume: "La cible a été déplacée, et l'équipe est attendue.",
    pour: ["extraction", "vol_donnees", "recuperation_objet"], sauf: ["naturel", "abandonne"], pasLieu: /cargo|enfoui|tunnels|souterrain|AWOL|ferme|docks|Dock/,
    f: ({ C, V, A, T, P, O, k, a, opp }) => {
      const otage = r(["son frère", "sa fille", P.f ? "son mari" : "sa femme"]);
      const x = k === "P" ? V.c : O.le;
      const e = k === "P" ? V.e : O.ee;
      return {
        mission: (k === "P"
          ? `Faire sortir ${V.n}, ${V.m}, ${V.f ? "enfermée" : "enfermé"} au deuxième étage chez ${opp.n}.`
          : `${O.verbe} ${O.un}, au deuxième étage chez ${opp.n}.`) + ` ${P.n} ouvrira la porte de service.`,
        dit: `${P.n} est quelqu'un de confiance.`,
        vrai: `${P.n} a révélé le plan ${a(opp)}, parce qu'on y retient ${otage} en otage depuis mardi. ${maj(k === "P" ? V.n : O.le)} n'est plus au deuxième étage : on l'a descendu${e} à la cave, où se trouve aussi l'otage. Au deuxième, c'est un piège.`,
        gens: [
          p(P, "Doit ouvrir la porte de service", `sauver ${otage}`, K(`qu'${P.il} a révélé le plan`), "on promet de libérer l'otage"),
          ...(k === "P" ? [p(V, V.m, "sortir, mais pas sans l'otage", K("à quelle heure on ouvre la porte de la cave"), "on promet d'emmener aussi l'otage")] : []),
          p(A, A.m, "savoir qui a engagé l'équipe", K("ce qui se trouve à la cave"), "on lui donne un nom, même faux"),
          p(T, T.m, "que l'otage soit libéré", K(`qu'${T.il} porte les repas à la cave`), "on promet de libérer l'otage"),
          p(C, client(C), "que le contrat soit rempli", B(`que ${P.c} est quelqu'un de confiance`), "on lui montre la vidéo de l'otage"),
        ],
        ind: [
          parle(P, "Demande trois fois l'heure exacte de l'opération. Ses mains tremblent.", "« N'y allez pas ce soir. Non, oubliez ce que je viens de dire. »"),
          i("Sur place", "regarder", "Le deuxième étage est plongé dans le noir. En revanche, trois gardes sont postés devant la cave.", "Personne ne passe plus au deuxième étage. À la cave, la serrure vient d'être changée."),
          parle(T, k === "P" ? `« Je porte deux repas à la cave : un pour ${V.c}, et un pour quelqu'un qui pleure tout le temps. »` : `« Ils ont descendu ${O.le} à la cave. Il y a aussi quelqu'un d'enfermé là-dedans. »`, "« Plus personne ne monte au deuxième. Tout le monde est occupé à la cave. »"),
          i("Le commlink de " + P.c, "pirater", `Une vidéo de l'otage arrive chaque matin. ${k === "P" ? `On entend ${V.c} parler` : `On aperçoit ${O.le}`} à l'arrière-plan.`, "Depuis mardi, douze appels au même numéro sont restés sans réponse."),
        ],
        motif: `${A.n} veut prendre l'équipe vivante. C'est la troisième intrusion du mois, et ${A.il} cherche le commanditaire.`,
        q: `L'équipe peut passer par la cave et libérer l'otage, monter comme prévu pour tromper ${A.c}, ou dénoncer ${P.c}.`,
        fonce: `La porte du deuxième étage se referme derrière l'équipe. ${A.c} lui propose un marché : la liberté contre le nom ${C.f ? "de la cliente" : "du client"}.`,
      };
    },
  },

  {
    id: "cible-innocente", titre: "La cible est innocente", fam: "cible", resume: "Le vrai coupable lui a fait porter le chapeau.",
    pour: ["liquidation", "chasse_a_la_prime", "intimidation", "filature"],
    f: ({ C, V, A, T, P, obj, opp, de }) => {
      const f = r(["vidé la caisse", "vendu les codes d'accès", "fait entrer les voleurs"]);
      return {
        mission: {
          intimidation: `Obtenir des aveux signés de ${V.n}, ${V.m}, avant demain midi. ${V.Il} aurait ${f} et s'est ${V.f ? "réfugiée" : "réfugié"} chez ${opp.n}.`,
          liquidation: `Éliminer ${V.n}, ${V.m}, sous la protection ${de(opp)}. ${V.Il} aurait ${f}, et deux personnes en sont mortes.`,
          chasse_a_la_prime: `Retrouver ${V.n}, ${V.m}, et ${le(V)} ramener en vie. ${V.Il} aurait ${f} avant de se réfugier chez ${opp.n}.`,
          filature: `Suivre ${V.n}, ${V.m}, pendant trois jours, et identifier ses complices chez ${opp.n}. ${V.Il} aurait ${f}.`,
        }[obj],
        dit: `${V.n} a ${f}.`,
        vrai: `${V.n} est ${V.f ? "innocente" : "innocent"}. C'est ${P.n} qui a ${f}, en se servant du badge de ${V.c}. ${
          obj === "intimidation"
            ? `${C.n} croit ${V.c} coupable et compte se servir des aveux contre ${lui(V)}. ${V.c} a tellement peur qu'${V.il} signera n'importe quoi.`
            : `${C.n} est de bonne foi : c'est ${P.c} qui lui a donné ce nom.`
        }`,
        gens: [
          p(V, V.m, "s'en sortir indemne", B(`qu'on ${le(V)} prend pour quelqu'un d'autre`), "on lui explique de quoi on l'accuse"),
          p(P, `Travaille avec ${V.c}`, `que personne n'écoute ${V.c}`, K(`qu'${P.il} a gardé l'ancien badge de ${V.c}`), "on lui montre le registre des portes"),
          p(C, client(C), "un coupable", B(`que c'est ${V.c}`), "on lui montre le registre des portes"),
          p(T, T.m, "rester en dehors de cette histoire", K(`qu'${T.il} jouait aux cartes avec ${V.c} le soir des faits`), "on promet de ne pas citer son nom"),
          p(A, A.m, `tenir la promesse faite à ${V.c}`, K("qu'on a essayé de l'acheter"), "on lui donne le nom du vrai coupable"),
        ],
        ind: [
          parle(T, `« Ce soir-là, ${V.c} a joué aux cartes avec moi jusqu'au matin. »`, `« Ce soir-là, ${V.c} jouait aux cartes avec moi. ${V.Il} a même perdu quarante nuyens. »`),
          i("Chez " + V.c, "regarder", "Une copie de la déclaration de perte de son badge, faite deux jours avant les faits.", "Un badge tout neuf. L'ancien a été déclaré perdu."),
          parle(P, `Propose de l'argent à l'équipe pour que ${V.c} ne parle à personne.`, `« ${V.c} vous a dit quelque chose ? Vous savez, ${V.il} raconte n'importe quoi. »`),
          i("Le registre des portes", "pirater", `Le badge de ${V.c} a ouvert deux portes à la même minute, à deux étages différents.`, `L'ancien badge de ${V.c} a servi deux fois après avoir été déclaré perdu.`),
        ],
        motif: `${A.n} a promis sa protection à ${V.c}. ${A.Il} tiendra parole, à moins qu'on lui donne le nom du vrai coupable.`,
        q: `L'équipe peut ${{
          intimidation: `livrer de faux aveux, faire avouer ${P.c}`,
          liquidation: `refuser d'aller au bout, s'en prendre à ${P.c}`,
          chasse_a_la_prime: `livrer ${V.c}, ramener ${P.c} à la place`,
          filature: `rendre un rapport vide, suivre ${P.c} à la place`,
        }[obj]}, ou se faire payer par les deux.`,
        fonce: `${{
          intimidation: `${V.c} signe et porte le chapeau.`,
          liquidation: `${V.c} meurt pour rien.`,
          chasse_a_la_prime: `${V.c} est condamné${V.e} à la place de ${P.c}.`,
          filature: `Le rapport ne prouve rien, mais ${V.c} est condamné${V.e} quand même.`,
        }[obj]} Un mois plus tard, il y a un nouveau vol, et ${C.c} comprend que l'équipe s'est trompée de coupable.`,
      };
    },
  },

  {
    id: "trop-tard", titre: "L'équipe arrive trop tard", fam: "vrai", resume: "L'adversaire fait comme si de rien n'était.",
    pour: ["extraction", "chasse_a_la_prime", "recuperation_objet", "enquete"], sauf: ["naturel"],
    f: ({ C, V, A, T, P, O, k, obj, opp }) => {
      if (k === "P") return {
        mission: obj === "extraction"
          ? `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n} avant vendredi. ${V.Il} est ${V.f ? "retenue" : "retenu"} contre son gré.`
          : `Retrouver ${V.n}, ${V.m}, et ${le(V)} ramener en vie. ${V.Il} serait ${V.f ? "retenue" : "retenu"} chez ${opp.n}.`,
        dit: `${V.n} est toujours chez ${opp.n}.`,
        vrai: `${V.n} s'est enfui${V.e} hier soir. ${A.n} n'ose l'avouer à personne et fait garder une chambre vide pour donner le change. ${C.n} est de bonne foi et ignore tout de l'évasion.`,
        gens: [
          p(V, V.m, "passer la frontière", K(`par où ${V.il} compte passer`), "on lui fournit une voiture"),
          p(A, A.m, `retrouver ${V.c} avant l'aube`, K("que la chambre est vide"), "on propose de participer aux recherches"),
          p(T, T.m, "qu'on ne lui pose pas de questions", K(`qu'${T.il} a prêté son manteau à ${V.c}`), "on lui paie un manteau neuf"),
          p(C, client(C), `revoir ${V.c} en vie`, B(`que ${V.c} est toujours sur place`), "on lui parle de la chambre vide"),
        ],
        ind: [
          i("Sur place", "regarder", "Dix gardes surveillent une chambre vide. Personne n'a touché au plateau du dîner.", "La fenêtre est ouverte, et des draps noués pendent à l'extérieur."),
          parle(T, `A prêté son manteau à ${V.c} et le regrette déjà.`, "« J'ai prêté un manteau gris hier soir. Vous n'auriez pas croisé quelqu'un qui le portait ? »"),
          parle(A, "Propose de chercher ensemble et de partager le mérite.", `« Vous non plus, vous ne savez pas où est ${V.c} ? Alors nous avons le même problème. »`),
          i("La chambre", "astral", "Des traces de peur, puis de soulagement. Elles datent d'hier.", "Les traces de peur s'arrêtent à la fenêtre."),
        ],
        motif: `${A.n} devra bientôt justifier cette évasion devant ses supérieurs. Faire accuser l'équipe l'arrangerait bien.`,
        q: `L'équipe peut suivre la piste de ${V.c}, vendre l'information à ${C.c}, ou s'allier avec ${A.c}.`,
        fonce: `L'équipe prend d'assaut une chambre vide. ${A.c} saute sur l'occasion et l'accuse d'avoir organisé l'évasion.`,
      };
      return {
        mission: obj === "enquete"
          ? `Découvrir où se trouve ${O.un}, volé${O.ee} à ${C.n}. La piste mène chez ${opp.n}.`
          : `Reprendre ${O.un}, sous la garde de ${opp.n}, avant vendredi.`,
        dit: `${O.Le} est toujours chez ${opp.n}.`,
        vrai: `${O.Le} n'est plus chez ${opp.n} : ${P.n} l'a acheté${O.ee} hier. ${A.n} n'ose pas l'avouer à ses supérieurs et fait garder une vitrine vide pour donner le change. ${C.n} est de bonne foi et ignore tout de la vente.`,
        gens: [
          p(P, P.f ? "Collectionneuse" : "Collectionneur", `garder ${O.le} à tout prix`, K(`combien ${P.il} l'a payé${O.ee}`), "on lui propose une pièce plus rare"),
          p(A, A.m, "gagner deux jours", K("que la vitrine est vide"), "on promet de ne rien dire à ses supérieurs"),
          p(T, T.m, "se faire payer la livraison", K(`l'adresse où ${T.il} a livré ${O.le}`), "on règle ce qu'on lui doit"),
          p(C, client(C), `récupérer ${O.le}`, B(`que ${O.le} est toujours là-bas`), "on lui parle de la vitrine vide"),
        ],
        ind: [
          i("Sur place", "regarder", "Une vitrine est recouverte d'une housse et gardée jour et nuit. Elle est vide.", `La vitrine est fermée à clé, mais il n'y a plus que la trace ${O.la} dans la poussière.`),
          parle(T, "Donne l'adresse de livraison à qui lui paiera la course.", "« J'ai livré ça hier, au troisième sans ascenseur. Et je n'ai même pas eu de pourboire. »"),
          parle(A, "Raconte la vente si on promet de ne rien dire à ses supérieurs.", `« Officiellement, ${O.le} est ici. Pour le reste, on peut s'arranger. »`),
          i("Le carnet de livraison", "regarder", "La page d'hier a été arrachée, mais l'adresse a marqué la page du dessous.", "Une seule livraison n'a pas été signée : celle d'hier, à 23 h."),
        ],
        motif: `${A.n} devra bientôt justifier la disparition ${O.la}. Faire accuser l'équipe l'arrangerait bien.`,
        q: `L'équipe peut voler ${O.le} à ${P.c}, ${O.lui} lui racheter, ou renégocier avec ${C.c}.`,
        fonce: `L'équipe force une vitrine vide. ${A.c} saute sur l'occasion et lui met la disparition sur le dos.`,
      };
    },
  },
];

/** Même intrigue que « des innocents en pâtiront », quand la cible est quelqu'un. */
function quarante({ C, V, A, T, P, obj, opp, de, somme }) {
  return {
    mission: {
      intimidation: `Convaincre ${V.n}, ${V.m}, de quitter la ville avant demain soir. ${V.Il} rackette tout un immeuble, avec la protection ${de(opp)}.`,
      liquidation: `Éliminer ${V.n}, ${V.m}, qui rackette tout un immeuble avec la protection ${de(opp)}.`,
      arnaque: `Soutirer ${somme} à ${V.n}, ${V.m}, avant samedi. ${V.Il} rackette tout un immeuble, avec la protection ${de(opp)}.`,
    }[obj],
    dit: `${V.n} ne pense qu'à l'argent.`,
    vrai: `${V.n} loge et nourrit quarante personnes avec l'argent du racket. ${C.n} ne ment pas : ${V.c} rackette bien l'immeuble. Mais ${C.il} sait à quoi sert cet argent et n'en a rien dit.`,
    gens: [
      p(V, V.m, "que ses protégés n'en souffrent pas", K("à quoi sert l'argent"), "on lui laisse une semaine"),
      p(P, `Bras droit de ${V.c}`, `prendre la place de ${V.c}`, K("que tout est prêt pour sa succession"), "on lui promet la place"),
      p(T, T.m, "garder un toit", B(`que ${V.c} est intouchable`), "on lui promet un logement"),
      p(C, client(C), "que justice soit faite", K("qu'" + C.il + " est au courant pour les quarante personnes"), "on l'emmène voir l'immeuble"),
      p(A, A.m, "toucher sa part tous les mois", K(`combien ${V.c} lui verse`), "on lui garantit sa part"),
    ],
    ind: [
      i("Chez " + V.c, "regarder", "Une grande table avec quarante couverts, et une liste de lits attribués.", "Un livre de comptes : tout l'argent du racket passe en nourriture et en loyers."),
      parle(T, `« Et nous, si ${V.c} s'en va, on dort où ? »`, `« C'est ${V.c} qui paie mes médicaments. »`),
      parle(P, `Propose un arrangement : écarter ${V.c} et continuer le racket sans ${lui(V)}.`, `« Laissez-moi une semaine, et vous n'aurez plus à vous occuper de ${V.c}. »`),
      parle(V, "Ne nie rien. Demande une semaine pour s'organiser.", "« D'accord. Mais c'est vous qui irez leur annoncer qu'ils sont à la rue. »"),
    ],
    motif: `${A.n} touche sa part tous les mois et n'a aucune envie d'y renoncer.`,
    q: `L'équipe peut remplir le contrat, accepter l'arrangement de ${P.c}, ou demander à ${C.c} ce que deviendront ces quarante personnes.`,
    fonce: "Le contrat est rempli. Une semaine plus tard, quarante personnes sont à la rue et savent à qui elles le doivent.",
  };
}
