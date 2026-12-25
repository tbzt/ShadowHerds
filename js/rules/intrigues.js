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
   ============================================================ */
import { Utils } from "../core/utils.js";

const r = (l) => Utils.rand(l);
const maj = (s) => s[0].toUpperCase() + s.slice(1);
const p = (x, m, veut, su, cede) => ({ x, m, veut, ...su, cede });
const K = (cache) => ({ cache });
const B = (croit) => ({ croit });
const client = (C) => (C.f ? "La cliente" : "Le client");
const i = (ou, mode, a, b, x = null) => ({ ou, mode, t: [a, b], x });
const parle = (X, a, b) => i(X.c, "parler", a, b, X);

export const INTRIGUES = [
  { id: "cible-refuse", titre: "La cible ne veut pas partir", fam: "cible", pour: ["extraction", "escorte", "chasse_a_la_prime"], sauf: ["abandonne","naturel"], resume: "L'appel au secours vient du client.",
    f: ({C,V,A,P,obj,opp}) => {
    const [l,s,ce]=r([[`parce que ${C.c} est ${C.f?"sa mère":"son père"} et refuse son départ`,"une photo de famille, découpée","on lui lit une lettre de "+V.c],["parce que son nouveau travail peut ruiner l'ancien","un brevet signé de son nom, daté d'hier","on lui propose de racheter le brevet"],[`parce qu'${V.il} porte dans la tête des données volées à ses anciens chefs`,"une ordonnance pour des migraines, renouvelée chaque semaine","on lui offre les données sans la personne"]]);
    return {
      mission: {extraction:`Faire sortir ${V.n}, ${V.m}, de chez ${opp.n}.`,escorte:`Conduire ${V.n}, ${V.m}, de chez ${opp.n} jusqu'à ${C.n}.`,chasse_a_la_prime:`Retrouver ${V.n}, ${V.m}, en vie, et ${V.f?"la":"le"} ramener à ${C.n}. ${V.Il} serait chez ${opp.n}.`}[obj]+" Un appel au secours est arrivé lundi, et la garde est réduite jeudi soir.",
      dit: `${V.n} est ${V.f?"retenue":"retenu"} contre son gré.`,
      vrai: `${V.n} a refait sa vie ici et n'a rien demandé. L'appel au secours a été écrit par ${C.n}, ${l}.`,
      gens: [
        p(V,V.m,"qu'on l'oublie",K("la vraie raison de son départ"),"on lui montre le message"),
        p(C,client(C),"un retour, de gré ou de force",K("qu'"+C.il+" a écrit l'appel au secours"),ce),
        p(P,`Vit avec ${V.c}`,"rester ensemble",K(`que ${C.c} a déjà envoyé quelqu'un`),"on range les armes"),
        p(A,A.m,`garder ${V.c}, sans violence`,B("à un enlèvement"),`${V.c} parle en premier`),
      ],
      ind: [
        parle(V,"« Quel message ? »","« Je ferme ma porte de l'intérieur. Vous trouvez que ça ressemble à une prison ? »"),
        i("Sur place","regarder",`Pas de verrou à l'extérieur, un bail à son nom, et ${s}.`,`Deux tasses dans l'évier, un anniversaire entouré sur le calendrier, et ${s}.`),
        parle(P,`Raconte la dernière fois que ${C.c} a envoyé quelqu'un.`,`« Encore ${C.c} ? Dites-lui que la réponse est la même. »`),
        i("Le message","pirater",`Envoyé depuis le bureau de ${C.c}.`,`Le brouillon a été corrigé trois fois, sur le commlink de ${C.c}.`),
      ],
      motif: `${A.n} protège ${V.c} et croit à un enlèvement : ses gardes tireront sur l'équipe, jamais vers ${V.f?"elle":"lui"}.`,
      q: `Emmener ${V.c} de force, mentir à ${C.c}, ou organiser une vraie rencontre ?`,
      fonce: `Ils livrent quelqu'un qui se débat. ${P.c} a vu leurs visages et n'abandonnera pas.`,
    };
  } },

  { id: "deux-clients", titre: "Deux clients pour un contrat", fam: "tiers", pour: ["vol_donnees"], mand: "corpo", resume: "Même maison, buts contraires.",
    f: ({C,P,T,A,O,opp,mand,de,a}) => {
    const [x,y]=r([["une fuite toxique dans un immeuble habité","l'immeuble"],["onze morts dans un atelier fermé à clé","l'atelier"],["des essais faits sur des malades sans leur accord","les malades"]]);
    return {
      mission: `Voler ${O.un}, gardé${O.ee} par ${opp.n}. Personne ne doit ${O.lui} lire avant ${C.n}.`,
      dit: `${O.Le} contient des secrets de fabrication.`,
      vrai: `${O.Le} prouve que ${mand.n} ${mand.a} caché ${x}. ${A.n} l'a acheté${O.ee} pour réclamer de l'argent ${a(mand)}. ${C.n} veut détruire la preuve. ${P.n}, de la même maison, veut la rendre publique, et a engagé une autre équipe pour la même nuit.`,
      gens: [
        p(C,client(C),"que la preuve disparaisse",K(`ce que contient ${O.le}`),`on lui parle de ${y}`),
        p(P,P.f?"L'autre cliente":"L'autre client","un scandale qui fasse tomber ses chefs",K("qu'une autre équipe est déjà payée"),"on promet de tout publier"),
        p(T,T.m,"garder les deux pourboires",K("que deux personnes ont posé les mêmes questions"),"on double le plus gros pourboire"),
        p(A,A.m,`vendre ${O.le} au plus offrant`,K("que les deux camps ont déjà appelé"),"on fait une offre chiffrée"),
      ],
      ind: [
        parle(T,"« Votre collègue est déjà passé. » L'équipe n'a pourtant envoyé personne.","« Encore la salle des serveurs ? C'est la visite guidée, cette semaine. »"),
        i("Sur place","regarder","Un repérage a déjà été fait : mêmes angles, mêmes marques à la craie.","Une grille d'aération est déjà dévissée. Les vis sont posées dessus, bien rangées."),
        parle(P,`Double l'offre, et explique pourquoi ${C.c} a peur ${O.la}.`,`Pose sur la table la photo de ${y} : « Demandez à ${C.c} ce que c'est. »`),
        parle(A,`« ${maj(O.lui)} vendre une fois, c'est bien. Deux fois, c'est mieux. »`,`Montre deux offres pour ${O.le}, venues du même immeuble.`),
      ],
      motif: `${A.n} attend l'argent ${de(mand)} : sans ${O.le}, ${A.il} n'a plus rien à vendre.`,
      q: `Rendre ${O.le} à ${C.c}, ${O.lui} confier à ${P.c}, ou faire monter les prix ?`,
      fonce: `${C.c} paie et détruit ${O.le}. L'autre équipe, arrivée trop tard, a perdu son contrat et cherche qui le lui a pris.`,
    };
  } },

  { id: "innocents", titre: "Tout est vrai, et des innocents paieront", fam: "vrai", pour: ["sabotage", "intimidation", "liquidation", "arnaque"], sauf: ["naturel","abandonne"], resume: "Le client l'ignore et préfère ne pas demander.",
    f: (x)=>{if(x.k==="P")return quarante(x);const {O,C,A,T,P,opp,de}=x;
    return {
      mission: `Mettre hors service ${O.le} ${de(opp)} avant lundi. Sans victime.`,
      dit: `Couper ${O.le} ne gênera que ${opp.n}.`,
      vrai: `Une clinique de rue s'est branchée en douce sur ${O.le}. Si tout s'arrête, ses appareils aussi. Le contrat est pourtant honnête : sans ${O.le}, le site ${de(opp)} ferme, et ${C.n} récupère le marché. ${C.c} n'a pas vérifié.`,
      gens: [
        p(P,"Tient la clinique","deux jours pour déplacer ses malades",B("que le courant vient de la ville"),"on lui apporte un camion"),
        p(T,T.m,"que la clinique tienne",K("qu'"+T.il+" a fait le branchement"),"on promet d'épargner la clinique"),
        p(C,client(C),"un résultat avant lundi",K("qu'on l'a prévenu"+C.e+" d'un branchement bizarre"),"on lui montre les douze lits"),
        p(A,A.m,"une raison de fermer la clinique",K(`qu'${A.il} sait pour le branchement`),`on lui propose de sauver ${O.le}`),
      ],
      ind: [
        i("Sur place","regarder","Un câble de trop, bien caché, part vers la rue d'à côté.","Un compteur neuf, sans numéro, tourne à toute vitesse."),
        parle(T,"« Coupez ce que vous voulez, mais pas celui-là. »","Demande quel jour, à quelle heure, et combien de temps. Et note tout."),
        parle(P,"Fait visiter : douze lits, tous occupés.","« Le courant a sauté une fois, en mars. On a perdu deux personnes. »"),
        i("Le réseau","pirater","Une consommation régulière, jour et nuit, que personne ne facture.",`Un rapport signé ${A.c} : « branchement illégal, à garder pour plus tard ».`),
      ],
      motif: `${A.n} défend ${O.le}, mais laisserait volontiers l'équipe éteindre la clinique à sa place.`,
      q: `Couper ${O.le}, déplacer la clinique d'abord, ou saboter autrement ?`,
      fonce: `Le contrat est rempli. Au matin, ${P.c} compte les morts et cherche un responsable.`,
    };
  } },

  { id: "faire-taire", titre: "Le client veut faire taire quelqu'un", fam: "client", pour: ["liquidation", "chasse_a_la_prime"], sauf: ["naturel"], resume: "La cible sait quelque chose sur lui.",
    f: ({C,V,A,P,obj,opp,de,a}) => {
    const [d,n,o]=r([["a laissé brûler un atelier fermé à clé, avec onze personnes dedans","onze noms, tous barrés","l'atelier"],["a caché une fuite toxique dans un immeuble habité","un plan d'immeuble, avec une croix par malade","l'immeuble"],["a livré trois collègues à des trafiquants d'organes","trois photos d'identité et une date","ses trois collègues"]]);
    return {
      mission: (obj==="liquidation"?`Éliminer ${V.n}, ${V.m}, sous la protection ${de(opp)}.`:`Retrouver ${V.n}, ${V.m}, et ${V.f?"la":"le"} livrer à ${C.n}. ${V.Il} se cache chez ${opp.n}.`)+` ${V.Il} aurait causé la mort de deux employés.`,
      dit: `${V.n} a tué deux employés.`,
      vrai: `${C.n} ${d}. ${V.n} en a la preuve, et la promet ${a(opp)} contre un abri. Les deux employés n'ont jamais existé.`,
      gens: [
        p(C,client(C),"que l'affaire meure avec son témoin",K(`ce qui est arrivé à ${o}`),`on lui parle de ${o}`),
        p(V,V.m,"parler à quelqu'un qui l'écoutera",K("où se trouve la preuve"),"on lui laisse une minute"),
        p(P,"Journaliste","publier, avec ou sans accord",K(`qu'${P.il} doit voir ${V.c} demain`),"on lui promet l'histoire en premier"),
        p(A,A.m,"la preuve, pour la vendre",K(`qu'${A.il} se débarrassera de ${V.c} ensuite`),"on lui offre plus que la preuve"),
      ],
      ind: [
        parle(V,"Raconte tout si on lui laisse une minute.",`« C'est ${C.c} qui vous envoie ? Alors vous n'avez pas lu la liste. »`),
        i("Chez "+V.c,"regarder",`Une valise prête et, dans un carnet, ${n}.`,`Sous le matelas, ${n}. Au dos, le numéro de ${C.c}.`),
        parle(P,`Demande pourquoi tout le monde cherche ${V.c} en même temps.`,"« Deux employés morts ? Donnez-moi un nom. Un seul. »"),
        i("Le contrat","pirater","Les deux noms ne figurent dans aucun registre.",`Le jour des faits, ${V.c} était à l'hôpital. Le dossier est daté.`),
      ],
      motif: `${A.n} garde ${V.c} parce qu'${V.il} vaut de l'argent. Une fois la preuve vendue, plus personne ne défendra ${V.f?"cette femme":"cet homme"}.`,
      q: `Remplir le contrat, faire disparaître ${V.c}, ou l'aider à parler ?`,
      fonce: `Le travail est payé. Un mois plus tard, ${P.c} publie l'histoire, avec une description de l'équipe.`,
    };
  } },

  { id: "client-coupable", titre: "Le client est le coupable", fam: "client", pour: ["enquete", "recuperation_objet"], mand: "corpo", resume: "Il a vendu lui-même ce qu'il dit volé.",
    f: ({C,A,T,P,O,a,de,obj,opp,mand}) => {
    const [d,s]=r([["éponger une dette de jeu","on parle de sa dette"],["payer l'opération de son fils","on demande des nouvelles de son fils"],["acheter le silence d'un maître chanteur","on lui propose de faire taire le maître chanteur"]]);
    return {
      mission: obj==="enquete"?`Découvrir qui a volé ${O.un} chez ${mand.n}, et ${O.lui} rapporter avant le contrôle de vendredi. La piste mène chez ${opp.n}.`:`Reprendre ${O.un}, volé${O.ee} chez ${mand.n}, avant le contrôle de vendredi. La piste mène chez ${opp.n}.`,
      dit: `${O.Le} a été volé${O.ee} par quelqu'un ${de(opp)}.`,
      vrai: `Personne n'a rien volé. ${C.n} a vendu ${O.le} ${a(opp)} il y a un mois, pour ${d}. Avant le contrôle de vendredi, il lui faut ${O.le}, ou un voleur à montrer. L'équipe ferait un très bon voleur.`,
      gens: [
        p(C,client(C),"passer le contrôle",K("qu'"+C.il+` a vendu ${O.le}`),s),
        p(T,T.m,"quitter la ville avec sa famille",K("qu'"+T.il+" a porté la caisse"),"on paie le voyage"),
        p(A,A.m,"garder ce qui a été payé",K("le nom de son vendeur"),"on propose de rembourser"),
        p(P,`Travaille avec ${C.c}`,`prendre la place de ${C.c}`,K("qu'"+P.il+" a gardé le message de vente"),`on lui promet que ${C.c} tombera`),
      ],
      ind: [
        parle(T,`« ${C.f?"La dame":"Le monsieur"} en costume a tout remis en main propre. ${C.Il} regardait sa montre. »`,"« Volé ? On m'a donné un pourboire pour le porter jusqu'à la voiture. »"),
        i("Sur place","regarder",`Un reçu daté d'un mois, signé d'une seule initiale : ${C.c[0]}.`,"La serrure n'a pas une rayure. On a ouvert avec la bonne clé."),
        parle(P,`A gardé le message où ${C.c} fixe son prix.`,`« Demandez à ${C.c} pourquoi l'alarme était coupée ce soir-là. »`),
        parle(A,"« On ne vole pas ce qu'on a payé. »",`Montre la facture ${O.la}. Le nom du vendeur est rayé, pas effacé.`),
      ],
      motif: `${A.n} a payé et ne rendra rien sans argent, ou sans le nom de ${C.c}.`,
      q: `Rendre ${O.le} à ${C.c}, à ses supérieurs, ou à qui l'a acheté${O.ee} ?`,
      fonce: `Ils rapportent ${O.le} sans rien savoir. ${A.c} veut son argent, et ${C.c} donne le nom de l'équipe.`,
    };
  } },

  { id: "colis-vivant", titre: "Le colis est vivant", fam: "cible", pour: ["escorte"],objet: ["un caisson réfrigéré", "le caisson", 0],resume:"Et il commence à se réveiller.",
    f: ({C,A,T,P,opp,de,a,tiers}) => {
    const [q,b,b2,s]=r([["un enfant qui parle aux esprits","une chanson, toute basse","Du givre dessine un visage sur la vitre.",["Une lueur calme, bien plus grande que le caisson.","Trois petits esprits montent la garde autour du caisson."]],["un témoin plongé dans le sommeil","trois coups, puis trois coups","Quelqu'un répond quand on frappe.",["Une aura humaine, épuisée, qui rêve.","Une peur ancienne, posée sur la vitre comme de la buée."]],["le double d'une vedette, cultivé en cuve","une réplique de film, dite d'une voix connue","Une main se pose sur la vitre. Elle porte une bague de cinéma.",["Une aura neuve, sans aucun souvenir.","Une aura humaine, mais aucune émotion autour, comme si personne n'avait encore rien vécu ici."]]]);
    return {
      mission: `Conduire un caisson réfrigéré hors de la ville avant l'aube, malgré ${opp.n}. Ne pas l'ouvrir.`,
      dit: "Le caisson contient du matériel médical.",
      vrai: `Le caisson contient ${q}. ${C.n} l'a fait enlever chez ${opp.n} et le revend ${a(tiers)}. Le froid ne tiendra pas jusqu'à demain soir.`,
      gens: [
        p(C,client(C),"que la livraison se fasse sans questions",K("ce qu'il y a dans le caisson"),"on ouvre devant "+(C.f?"elle":"lui")),
        p(P,P.f?"Infirmière":"Infirmier","sortir du caisson la personne qui s'y trouve",K("qu'"+P.il+" a les seringues pour l'endormir ou la réveiller"),"on accepte de l'emmener"),
        p(A,A.m,"récupérer ce qu'on lui a pris",K("combien vaut le caisson"),"on lui rend le caisson intact"),
        p(T,T.m,"que cette chose parte d'ici",B("que le caisson est hanté"),"on reste à côté pendant qu'"+T.il+" parle"),
      ],
      ind: [
        i("Le caisson","regarder",`Des trous d'aération, percés à la main. Et ${b}.`,b2),
        parle(P,"Suit le caisson depuis deux jours, avec une couverture et des seringues.","« Il faut l'ouvrir avant demain soir. Après, ce sera un cercueil. »"),
        parle(T,`Refuse de rester seul${T.e} à côté.`,"« La nuit, ça me répond. Je ne plaisante pas. »"),
        i("Le caisson","astral",s[0],s[1]),
      ],
      motif: `${A.n} suit le convoi pour reprendre ce qu'on lui a pris, sans l'abîmer.`,
      q: `Livrer ${a(tiers)}, ouvrir, ou rendre le caisson à ${A.c} ?`,
      fonce: `Ils livrent à l'heure. ${P.c} les retrouve ensuite et leur montre ce qu'ils ont livré.`,
    };
  } },

  { id: "objet-faux", titre: "L'objet est un faux", fam: "cible", pour: ["recuperation_objet"], resume: "Celui qui le garde ne le sait pas.",
    f: ({C,A,T,P,O,opp}) => ({
    mission: `Reprendre ${O.un}, gardé${O.ee} par ${opp.n}, avant samedi. ${C.n} doit l'offrir ce jour-là pour conclure une paix.`,
    dit: `L'original est chez ${opp.n}.`,
    vrai: `${O.Le} gardé${O.ee} par ${opp.n} est une copie. ${P.n} l'a fabriquée et a vendu l'original. Ni ${C.n} ni ${A.n} ne le savent. Samedi, un faux ferait échouer la paix.`,
    gens: [
      p(P,"Faussaire","partir avant que quelqu'un vérifie",K("où est l'original"),"on complimente la copie"),
      p(A,A.m,"un acheteur, cette semaine",B(`posséder l'original`),"on fait expertiser devant "+(A.f?"elle":"lui")),
      p(C,client(C),"l'original, avant samedi",K("ce qui arrivera si la paix échoue"),"on lui parle d'un doute sur l'objet"),
      p(T,T.m,"un pourboire",K(`que ${P.c} est venu${P.e} deux fois`),"on paie d'avance"),
    ],
    ind: [
      i("Sur place","regarder","La copie est trop propre. Il manque la rayure visible sur la photo du contrat.","Sous la lampe, la poussière a été peinte."),
      parle(T,"« Une mallette à l'aller, la même au retour. Et plus lourde. »",`« ${P.f?"L'experte":"L'expert"} ? ${P.Il} est venu${P.e} deux fois. La deuxième, ${P.il} transpirait. »`),
      parle(P,"Son atelier contient deux essais ratés. "+P.Il+" préfère négocier que courir.","« C'est mon meilleur travail. Avouez que vous n'aviez rien vu. »"),
      i("Les photos de la vente","pirater","La rayure disparaît entre lundi et mardi.","Deux photos, deux ombres différentes. Une seule est du bon côté."),
    ],
    motif: `${A.n} croit garder une fortune et la défendra comme telle, alors que ce n'est qu'une copie.`,
    q: `Livrer le faux sans rien dire, le dire à ${C.c}, ou chercher l'original ?`,
    fonce: `Samedi, quelqu'un gratte ${O.le} devant tout le monde : c'est un faux. ${C.c} croit que l'équipe a gardé l'original.`,
    }) },

  { id: "autre-equipe", titre: "Une autre équipe attend la sortie", fam: "tiers", pour: ["chasse_a_la_prime"], resume: "Elle laisse les autres faire le plus dur.",
    f: ({C,V,A,T,P,opp,de,a,tiers}) => ({
    mission: `Retrouver ${V.n}, ${V.m}, en vie, et l'amener à ${C.n}. ${V.Il} se cache chez ${opp.n}.`,
    dit: `Personne d'autre ne cherche ${V.n}.`,
    vrai: `${V.n} a vu les comptes secrets ${de(tiers)}. ${C.n} veut l'entendre, et ne ment pas. Mais ${P.n} mène une autre équipe, payée pour l'en empêcher. Son plan : attendre dehors, et prendre ${V.c} à la sortie.`,
    gens: [
      p(P,"Runner, en face","être payé"+P.e+" sans perdre personne",K("que quelqu'un de son équipe est blessé"),"on propose un médecin"),
      p(V,V.m,"ne plus se cacher",K("les chiffres, appris par cœur"),"on lui dit qui attend dehors"),
        p(C,client(C),`entendre ${V.c} avant tout le monde`,K(`que ${V.c} connaît les comptes ${de(tiers)}`),`on lui demande pourquoi ${V.c} se cache`),
      p(A,A.m,`toucher un loyer pour cacher ${V.c}`,K("que le loyer n'est plus payé depuis dix jours"),"on paie le retard"),
      p(T,T.m,"vendre ce qui se voit d'ici",K("dans quel véhicule attend l'autre équipe"),"on paie mieux que les autres"),
    ],
    ind: [
      parle(T,"« Vous n'êtes pas les premiers à me demander l'heure de la relève. »","« Eux aussi, ils ont dit qu'ils étaient seuls. »"),
      i("Dehors","regarder","Un véhicule garé là depuis deux nuits, vitres embuées, et les gobelets de quatre personnes.","Derrière une fenêtre d'en face, un tapis, une lunette, et un sandwich encore tiède."),
      parle(P,"Accepte de discuter : quelqu'un de son équipe est blessé, et la planque ne tient plus.",`« Donnez-nous ${V.c}, et personne ne court. On est tous fatigués. »`),
      i("Les ondes","pirater","Un second groupe utilise une fréquence privée, tout près.",`Quelqu'un répète la même phrase chaque heure : « ${V.c} n'est pas ${V.f?"sortie":"sorti"}. »`),
    ],
    motif: `${A.n} défend ${V.c} tant qu'on lui doit de l'argent. Payé${A.e}, ${A.il} ouvre la porte.`,
    q: `Partager avec ${P.c}, l'envoyer sur une fausse piste, ou sortir ${V.c} en plein combat ?`,
    fonce: `Ils sortent fatigués, avec ${V.c}. ${P.c} attend, avec toutes ses munitions.`,
    }) },

  { id: "cible-ruinee", titre: "La cible est déjà ruinée", fam: "cible", pour: ["arnaque"], resume: "Et elle cherche quelqu'un à plumer.",
    f: ({C,V,A,T,P,opp,de}) => {
    const s=r(["la vente de charité de samedi","la soirée de samedi","l'inauguration de samedi"]);
    return {
      mission: `Soutirer 200 000 ¥ à ${V.n}, ${V.m} et ${V.f?"protégée":"protégé"} ${de(opp)}, avant ${s}. C'est ce qu'${V.il} a pris à ${C.n}.`,
      dit: `${V.n} est riche.`,
      vrai: `${V.n} n'a plus un nuyen. ${V.Il} a bien pris l'argent de ${C.n}, et l'a perdu. Tout ce qui brille chez ${V.f?"elle":"lui"} est prêté par ${A.n}, qui réclame son dû samedi. ${V.c} compte donc plumer les prochains inconnus trop aimables : l'équipe.`,
      gens: [
        p(V,V.m,"trouver 200 000 ¥ avant samedi",K(`qu'${V.il} a tout perdu`),"on lui parle d'égal à égal, entre escrocs"),
        p(C,client(C),"son argent, ou voir "+V.c+" à genoux",B("que l'argent existe encore"),"on lui montre les murs vides"),
        p(A,A.m,"être remboursé"+A.e+" samedi",K("que les bijoux et la voiture sont à "+(A.f?"elle":"lui")),"on parle de la dette"),
        p(T,T.m,"ses trois mois de salaire",K("que les bijoux sont faux"),"on lui paie un mois"),
      ],
      ind: [
        parle(T,"« Trois mois de retard. J'ai été payé"+T.e+" en bijoux. Ils sont faux. »","« Le champagne ? C'est moi qui remplis les vieilles bouteilles. »"),
        i("Chez "+V.c,"regarder","Aux murs, des rectangles plus clairs, là où étaient les tableaux.","Une seule pièce est chauffée : celle où l'on reçoit."),
        parle(A,`« Sa fortune ? C'est moi qui la prête. »`,`« Prenez-lui ce que vous voulez. Après samedi, et après moi. »`),
        i("Son compte","pirater","La même somme sort et revient chaque mois. Personne ne gagne rien.",`Un dossier « prochains amis », avec la somme à leur demander.`),
      ],
      motif: `${A.n} ne protège pas ${V.c}, mais une dette : qui touche à ${V.c} avant samedi touche à son argent.`,
      q: `Monter un coup avec ${V.c}, ${V.f?"la":"le"} livrer à ${A.c}, ou dire à ${C.c} que l'argent n'existe plus ?`,
      fonce: `${V.c} signe tout, avec le sourire. Le virement n'arrive jamais, et ${A.c} réclame la dette à ceux qui ont signé.`,
    };
  } },

  { id: "deja-plumee", titre: "Quelqu'un la plume déjà", fam: "tiers", pour: ["arnaque"], resume: "Le client a été mis dehors du même coup.",
    f: ({C,V,A,T,P,opp,de}) => {
    const [l,m,ds,sn]=r([["une mine","la mine n'existe pas","de la mine","de sa mine"],["un hôpital","l'hôpital n'existe pas","de l'hôpital","de son hôpital"],["un film","le film n'existe pas","du film","de son film"]]);
    return {
      mission: `Faire signer à ${V.n}, ${V.m}, un virement de 300 000 ¥ avant dimanche. ${V.Il} place l'argent ${de(opp)}, et croit tout ce qu'on lui dit.`,
      dit: `Personne d'autre ne s'intéresse à l'argent de ${V.n}.`,
      vrai: `${P.n}, qui vit avec ${V.c}, lui fait financer ${l} depuis un an. ${m.replace(/^./,z=>z.toUpperCase())} : dimanche, ${P.il} part avec tout. ${C.n} avait monté ce coup avec ${P.f?"elle":"lui"}, et s'est fait mettre dehors. L'équipe doit passer avant ${P.c}. Mais l'argent est celui ${de(opp)}.`,
      gens: [
        p(P,`Vit avec ${V.c}`,"tenir jusqu'à dimanche",K("que "+m),"on lui offre une part et une sortie"),
        p(V,V.m,`se marier avec ${P.c}`,K(`que l'argent n'est pas à ${V.f?"elle":"lui"}`),`on lui montre le billet de train de ${P.c}`),
        p(C,client(C),`voir ${P.c} tout perdre`,K("qu'"+C.il+" a monté le premier coup"),`on l'appelle par le nom que ${P.c} lui donnait`),
        p(A,A.m,"que les comptes soient justes lundi",B(`que ${V.c} ne fait jamais d'erreur`),"on lui parle d'un trou dans la caisse"),
      ],
      ind: [
        i("Chez "+V.c,"regarder",`Le dossier ${ds} : la même photo y sert trois fois, sous trois noms.`,"Deux valises identiques sous le lit. Une seule est faite."),
        parle(P,`Offre la moitié pour que l'équipe revienne lundi.`,"« Un an de travail. Vous n'allez pas me gâcher ça pour un virement ? »"),
        parle(V,`Montre l'alliance, et parle ${sn} avec fierté.`,"« L'argent ? Il revient lundi, avec les intérêts. Personne n'en saura rien. »"),
        i(`Le commlink de ${P.c}`,"pirater","Un aller simple, dimanche, pour une seule personne.",`Un vieux message de ${C.c} : « C'était mon idée. »`),
      ],
      motif: `${A.n} découvrira le trou lundi et cherchera qui a tenu le stylo.`,
      q: `Doubler ${P.c}, partager avec ${P.f?"elle":"lui"}, ou tout dire à ${V.c} ?`,
      fonce: `${V.c} signe et comprend trop tard. ${P.c} donne l'équipe à ${A.c} pour sauver sa peau.`,
    };
  } },

  { id: "client-attaque", titre: "Le client a commandé l'attaque", fam: "client", pour: ["protection"], sauf: ["naturel"], resume: "L'équipe est là pour échouer devant témoins.",
    f: ({C,V,A,T,P,opp,mand,de,a}) => ({
    mission: `Protéger ${V.n}, ${V.m}, jusqu'à vendredi. La menace viendrait ${de(opp)}.`,
    dit: `La menace contre ${V.n} vient ${de(opp)}.`,
    vrai: `C'est ${C.n} qui a commandé l'attaque, pour jeudi soir. Vendredi, ${V.c} signe un accord avec ${opp.n}, et ${C.c} y perd tout. Avec des gardes du corps, on dira que tout a été tenté, et la faute ira ${a(opp)}.`,
    gens: [
      p(C,client(C),"que l'accord ne soit jamais signé",K("qu'"+C.il+" a payé les tueurs"),"on lui demande de passer jeudi soir avec "+V.c),
      p(V,V.m,"signer vendredi, puis dormir",K("avec qui "+V.il+" signe"),"on lui montre la porte sans garde"),
      p(P,`Écrit les discours de ${C.c}`,"ne pas être mêlé"+P.e+" à ça",K("le discours déjà prêt pour vendredi"),"on lui promet qu'on ne citera pas son nom"),
      p(A,A.m,V.c+" en vie jusqu'à la signature",K("qu'"+A.il+" veut enlever "+V.c+" pour "+(V.f?"la":"le")+" mettre à l'abri"),"on lui parle de l'accord"),
    ],
    ind: [
      i("Le contrat","regarder","Une clause demande de laisser la porte de la cour sans garde, « pour ne pas attirer l'œil ».","Le contrat s'arrête jeudi à minuit. La signature est vendredi."),
      parle(V,`« Mais je m'entends très bien avec eux. Je signe vendredi. ${C.c} ne vous l'a pas dit ? »`,`« ${C.c} m'a demandé trois fois de ne pas signer. Et puis plus rien. »`),
      parle(P,"« On m'a demandé deux discours pour vendredi. Dans le second, "+V.c+" est au passé. »","Propose à l'équipe de prendre sa soirée de jeudi. Sans dire pourquoi."),
      i(`Le compte de ${C.c}`,"pirater","Deux acomptes, le même jour. L'un pour l'équipe, l'autre pour « jeudi soir ».","Une couronne de fleurs, commandée mardi pour samedi."),
    ],
    motif: `${A.n} a besoin de ${V.c} pour signer : ses gens viendront l'enlever mercredi, pour ${V.f?"la":"le"} mettre à l'abri.`,
    q: `Garder ${V.c} contre ${C.c}, ${V.f?"la":"le"} confier à ${A.c}, ou faire payer le silence ?`,
    fonce: `Jeudi, les tueurs entrent par la cour. Si ${V.c} meurt, on accuse l'équipe. Sinon, ${C.c} essaie encore, contre eux aussi.`,
    }) },

  { id: "victime-lettres", titre: "La victime écrit les menaces", fam: "cible", pour: ["protection"], sauf: ["naturel"], resume: "Il lui fallait des témoins armés.",
    f: ({C,V,A,T,P,opp,de}) => {
    const d=P.f?r(["son frère","sa fille"]):r(["son frère","sa fille"]);
    return {
      mission: `Protéger ${V.n}, ${V.m}, pendant trois jours. Trois lettres de menace sont arrivées, signées ${de(opp)}.`,
      dit: `Les lettres reçues par ${V.n} viennent ${de(opp)}.`,
      vrai: `${V.n} a écrit les lettres. ${V.Il} a vu ${A.n} faire disparaître ${d==="son frère"?"le frère":"la fille"} de ${P.n}, et personne ne l'a cru${V.e}. Avec des gens armés à ses côtés, ${V.il} compte aller chez ${A.c} le troisième soir, et ${A.f?"la":"le"} faire avouer devant témoins.`,
      gens: [
        p(V,V.m,"des aveux, devant témoins",K("qu'"+V.il+" a écrit les lettres"),"on lui dit qu'on "+(V.f?"la":"le")+" croit"),
        p(P,"Cherche "+d,"savoir où "+(d==="son frère"?"il":"elle")+" est",K(`que ${V.c} a tout vu`),"on promet de chercher aussi"),
        p(A,A.m,"que cette histoire reste enterrée",K("où est "+(d==="son frère"?"le disparu":"la disparue")),"on lui fait croire que "+V.c+" a déjà tout écrit"),
        p(C,client(C),`trois jours sans ennui`,B("aux lettres"),"on lui montre le journal découpé"),
        p(T,T.m,"une rue tranquille",K("que "+V.c+" surveille la porte de "+A.c),"on lui offre une cigarette"),
      ],
      ind: [
        i("Chez "+V.c,"regarder","Le journal d'hier a des trous. Les lettres manquantes sont dans la corbeille.","Les trois lettres portent la même tache de thé que la table."),
        parle(P,`« ${V.c} est la seule personne qui cherche encore avec moi. »`,`Montre une photo de ${d}, prise devant chez ${A.c}.`),
        parle(T,`« ${V.c} ? ${V.Il} regarde cette porte tous les soirs. Celle de ${A.c}. »`,"« Des menaces ? C'est plutôt "+V.c+" qui fait peur, à rester là. »"),
        i(`Le commlink de ${V.c}`,"pirater",`Un message jamais envoyé à ${A.c} : « Vous parlerez. Devant témoins. »`,"Six plaintes déposées en un mois. Six refus."),
      ],
      motif: `${A.n} n'a menacé personne. Mais si ${V.c} entre chez ${A.f?"elle":"lui"} avec des gens armés, ${A.il} tirera pour garder son secret.`,
      q: `Accompagner ${V.c} chez ${A.c}, l'en empêcher, ou tout dire à ${C.c} ?`,
      fonce: `Trois jours très calmes. Le dernier soir, ${V.c} leur échappe et entre seul${V.e} chez ${A.c}.`,
    };
  } },

  /* ---- L'équipe n'est pas seule à avoir un plan ---- */
  {
    id: "gardien-complice", titre: "Le gardien est dans le coup", fam: "tiers", resume: "C'est lui qui a fait venir l'équipe, pour couvrir ses propres vols.",
    pour: ["sabotage", "vol_donnees", "recuperation_objet", "extraction"], sauf: ["naturel"], metier: ["Garde de nuit", "Garde de nuit"],
    f: ({ C, V, A, T, P, O, k, opp, de }) => {
      const commun = {
        motif: `${A.n} cherche qui vole ici depuis des mois : des inconnus surpris la nuit feront de bons coupables.`,
      };
      const autres = [
        p(A, A.m, "savoir qui vole ici", B(`que ${T.c} est irréprochable`), "on lui donne un nom"),
        p(C, client(C), "le contrat, rien d'autre", B(`que ${T.c} aide par conviction`), "on lui raconte les vols"),
      ];
      const comptes = p(P, "Tient les comptes", `ne pas être accusé${P.e} à la place de ${T.c}`, K("que les chiffres sont faux"), "on promet de ne pas citer son nom");
      if (k === "P") return {
        ...commun,
        mission: `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n}. Un appel au secours est arrivé, avec le plan des lieux et l'heure des rondes.`,
        dit: `L'appel au secours vient de ${V.n}.`,
        vrai: `L'appel au secours vient de ${T.n}, qui surveille ${V.c}. ${T.Il} vole dans les réserves, et ${V.c} l'a découvert. Si ${V.c} disparaît, plus personne ne parlera, et l'équipe sera accusée des vols.`,
        gens: [
          p(V, V.m, "partir, mais pas sans avoir parlé", K("qui vole dans les réserves"), "on lui demande qui a appelé"),
          p(T, T.m, "que l'équipe réussisse, et porte le reste", K(`qu'${T.il} a écrit l'appel au secours`), "on lui montre les étagères vides"),
          ...autres,
        ],
        ind: [
          parle(V, "« Je n'ai appelé personne. Mais je sais qui vole ici. »", `« Demandez à ${T.c} pourquoi ma porte reste ouverte. »`),
          i("Sur place", "regarder", `La porte de ${V.c} n'est pas fermée. Celle des réserves non plus, et les étagères sont à moitié vides.`, "Sur le registre des rondes, une heure manque chaque nuit. Toujours la même, toujours la même écriture."),
          parle(T, `Les presse d'emmener ${V.c}, et de ne surtout pas l'écouter.`, "« Vite, par ici. Et bouchez-vous les oreilles, on vous racontera n'importe quoi. »"),
          i("L'appel au secours", "pirater", "Envoyé depuis le poste de garde.", `Écrit un soir où ${V.c} n'avait pas de commlink.`),
        ],
        q: `Emmener ${V.c} et se taire, dénoncer ${T.c}, ou faire payer son silence ?`,
        fonce: `${V.c} sort, et raconte tout en route. Le lendemain, on réclame à l'équipe un an de marchandises volées.`,
      };
      if (k === "L") return {
        ...commun,
        mission: `Mettre hors service ${O.le} ${de(opp)}. Quelqu'un sur place a donné le plan des lieux et l'heure des rondes.`,
        dit: "Quelqu'un sur place aide l'équipe par conviction.",
        vrai: `${T.n} a donné les plans pour couvrir ses vols. Depuis un an, ${T.il} revend les pièces neuves ${O.la} et en monte de vieilles. Un contrôle arrive : si tout brûle, personne ne verra rien, et l'équipe sera accusée.`,
        gens: [
          p(T, T.m, "que tout brûle, et loin de son nom", K(`qu'${T.il} a revendu les pièces neuves`), "on parle du contrôle d'après-demain"),
          autres[0], comptes, autres[1],
        ],
        ind: [
          i("Sur place", "regarder", "Vu de près, tout est rouillé à l'intérieur. L'étiquette d'entretien date pourtant du mois dernier.", "Des vis neuves tiennent des pièces hors d'âge."),
          parle(P, `Montre les factures : assez de pièces neuves pour refaire ${O.le} deux fois.`, "« Sur le papier, tout est neuf. Sur le papier. »"),
          parle(T, "Insiste pour que tout brûle. Une simple panne ne lui suffit pas.", "« Tant que vous y êtes, brûlez aussi le registre. Pour l'ambiance. »"),
          i("Le registre d'entretien", "pirater", `Le contrôle ${O.la} est fixé à après-demain.`, `${T.c} a demandé trois fois le report du contrôle.`),
        ],
        q: `Tout brûler comme ${T.c} le veut, provoquer une simple panne, ou vendre l'histoire à ${A.c} ?`,
        fonce: `${O.Le} brûle, et les preuves avec. ${T.c} jure avoir vu l'équipe emporter les pièces neuves.`,
      };
      return {
        ...commun,
        mission: `${O.verbe} ${O.un}, gardé${O.ee} par ${opp.n}. Quelqu'un sur place a donné la cachette et l'heure des rondes.`,
        dit: "Quelqu'un sur place aide l'équipe par conviction.",
        vrai: `${T.n}, qui garde ${O.le}, a donné la cachette pour couvrir ses vols. ${T.Il} vide la même réserve depuis un an. Le jour où ${O.le} disparaît, on fera l'inventaire, et l'équipe sera accusée de tout le reste.`,
        gens: [
          p(T, T.m, "que l'équipe réussisse, et porte le reste", K(`qu'${T.il} vide la réserve depuis un an`), "on lui montre les étagères vides"),
          autres[0], comptes, autres[1],
        ],
        ind: [
          i("Sur place", "regarder", `${O.Le} est en évidence sur une étagère. Toutes les autres sont vides.`, "Les cartons du fond sont pleins de briques."),
          parle(P, `Montre deux inventaires : seul${O.ee} ${O.le} figure sur les deux.`, "« Il manque un an de marchandises. Et c'est moi qu'on regarde. »"),
          parle(T, "Demande qu'on casse la porte en sortant, « pour faire vrai ».", "« Prenez aussi une caisse ou deux. Je dirai que c'était vingt. »"),
          i("Les caméras", "pirater", `${T.c} sort une caisse chaque mardi, depuis des mois.`, "La même minute de couloir vide tourne en boucle, chaque mardi."),
        ],
        q: `Prendre ${O.le} et se taire, dénoncer ${T.c}, ou se servir aussi ?`,
        fonce: `Ils ont ${O.le} sans effort. Le lendemain, on leur réclame un an de marchandises volées.`,
      };
    },
  },

  {
    id: "adversaire-attend", titre: "Tout est vrai, et l'adversaire vous attend", fam: "vrai", resume: "Il veut la même chose que l'équipe, pour une autre raison.",
    pour: ["extraction", "protection", "recuperation_objet", "vol_donnees"], sauf: ["naturel"],
    f: ({ C, V, A, T, P, O, k, obj, opp }) => {
      const laisse = p(T, T.m, "obéir sans comprendre", K("l'ordre de laisser entrer l'équipe"), "on lui demande qui a donné l'ordre");
      if (obj === "protection") return {
        mission: `Protéger ${V.n}, ${V.m}, pendant trois jours. Une lettre annonce sa mort. Elle vient de chez ${opp.n}.`,
        dit: `La lettre vient de quelqu'un qui veut tuer ${V.n}.`,
        vrai: `${A.n} a écrit la lettre, pour prévenir et non pour menacer. Ses chefs veulent tuer ${V.c} et lui en ont donné l'ordre. ${A.Il} refuse, et attend les gardes du corps pour leur proposer une fausse mort.`,
        gens: [
          p(A, A.m, `sauver ${V.c} sans se condamner`, K(`qu'${A.il} a écrit la lettre`), "on lui montre la lettre"),
          p(V, V.m, "dormir une nuit entière", K(`qu'${V.il} a reconnu l'écriture`), `on lui parle de ${A.c}`),
          laisse,
          p(C, client(C), "un travail bien fait", B(`que ${A.c} est incorruptible`), `on lui montre l'ordre reçu par ${A.c}`),
        ],
        ind: [
          parle(V, "« Cette écriture… Nous avons travaillé ensemble. »", `« Je n'ai pas d'ennemis. J'ai eu ${A.f ? "une amie" : "un ami"}, autrefois. C'est son écriture. »`),
          i("Chez " + V.c, "regarder", "La lettre donne le jour, l'heure et la porte. Qui menace avec autant de détails ?", "Au dos de la lettre, un plan de l'immeuble. La sortie la plus sûre est entourée."),
          parle(T, "Doit donner aux gardes du corps une adresse, et rien de plus.", "« On m'a dit de vous laisser passer. Vous, et personne d'autre. »"),
          i("Le commlink de " + A.c, "pirater", `L'ordre de tuer ${V.c}, reçu deux fois. Aucune réponse.`, "Une recherche, trois soirs de suite : comment faire croire à une mort."),
        ],
        motif: `${A.n} vient pour parler. Ses chefs, eux, enverront quelqu'un d'autre si rien n'arrive en trois jours.`,
        q: `Mettre en scène la mort de ${V.c}, livrer ${A.c}, ou tenir trois jours ?`,
        fonce: `Ils repoussent ${A.c}. Ses chefs envoient alors quelqu'un qui n'écrit pas de lettre.`,
      };
      if (k === "P") return {
        mission: `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n} avant vendredi. ${V.Il} est ${V.f ? "retenue" : "retenu"} contre son gré.`,
        dit: `${A.n} ne laissera jamais sortir ${V.n}.`,
        vrai: `${A.n}, qui garde ${V.n}, veut aussi qu'${V.il} s'en aille : ses chefs comptent s'en débarrasser vendredi. ${A.Il} a fait passer le message jusqu'à ${C.n}, et attend l'équipe pour partir avec eux.`,
        gens: [
          p(A, A.m, `partir avec ${V.c}`, K(`qu'${A.il} a fait passer le message`), "on montre une place de plus dans la voiture"),
          p(V, V.m, `ne pas laisser ${A.c} derrière`, K(`que ${A.c} veut partir aussi`), `on promet d'emmener ${A.c}`),
          laisse,
          p(C, client(C), `revoir ${V.c} en vie`, B(`que ${A.c} est incorruptible`), `on lui montre l'ordre reçu par ${A.c}`),
        ],
        ind: [
          parle(V, `Refuse de bouger sans ${A.c}.`, "« On part à deux, ou pas du tout. »"),
          i("Sur place", "regarder", `Deux sacs de voyage sont prêts dans la chambre de ${V.c}. Un seul est à sa taille.`, "La caméra du couloir est débranchée, et la chaise du garde est vide."),
          parle(T, "« On m'a dit de prendre ma pause. Une longue pause. »", "« Ce soir, je n'ai rien vu. C'est un ordre, pas une faveur. »"),
          i("Le commlink de " + A.c, "pirater", `L'ordre de se débarrasser de ${V.c} avant vendredi.`, "Deux billets pour la même destination, achetés hier."),
        ],
        motif: `${A.n} ne tirera pas. Ses chefs, eux, feront la chasse aux deux dès que la chambre sera vide.`,
        q: `Emmener ${A.c} avec ${V.c}, laisser ${A.c} sur place, ou prévenir ${C.c} et renégocier ?`,
        fonce: `Ils assomment ${A.c} et emmènent ${V.c}, qui ne le leur pardonne pas. Au matin, ${A.c} est mort${A.e}.`,
      };
      return {
        mission: `${O.verbe} ${O.un}, gardé${O.ee} par ${opp.n}. Une première équipe a essayé, sans y arriver.`,
        dit: "La première équipe est tombée dans un piège.",
        vrai: `${O.Le} prouve une faute de ${A.n}, qui veut ${O.lui} voir disparaître. ${A.Il} a laissé fuiter la cachette, et attend l'équipe pour lui proposer le double si tout est détruit.`,
        gens: [
          p(A, A.m, `voir ${O.le} en cendres`, K(`ce que prouve ${O.le}`), "on propose de tout brûler ensemble"),
          p(P, P.f ? "Survivante de la première équipe" : "Survivant de la première équipe", "son matériel, et une revanche", K(`que ${A.c} voulait parler, pas tirer`), "on lui rend son matériel"),
          laisse,
          p(C, client(C), `${O.le}, sans une égratignure`, B(`que ${A.c} est incorruptible`), "on lui raconte la première équipe"),
        ],
        ind: [
          parle(P, `« ${A.c} nous attendait. On a tiré avant d'écouter. »`, `« Je n'ai pas été touché${P.e}. Personne ne visait vraiment. »`),
          i("Sur place", "regarder", `Des impacts rebouchés, deux chaises face à face, et ${O.le} posé${O.ee} entre les deux.`, `Une bouteille, deux verres propres, et ${O.le} juste à côté, bien en évidence.`),
          parle(T, `« On m'a dit d'être poli${T.e} avec vous. »`, "« Vous êtes en retard. On vous attendait hier. »"),
          i("L'agenda de " + A.c, "pirater", "« Visiteurs », chaque soir, depuis trois semaines.", "« Ceux d'après », noté pour chaque soir de la semaine. À côté, une somme : le double du prix."),
        ],
        motif: `Si ${O.le} sort d'ici, ${A.n} perd tout : c'est là qu'${A.il} tirera.`,
        q: `Livrer ${O.le} à ${C.c}, détruire tout pour ${A.c}, ou garder de quoi faire chanter les deux ?`,
        fonce: `Ils prennent ${O.le} de force. ${A.c} n'a plus rien à perdre, et les poursuit.`,
      };
    },
  },

  {
    id: "client-peur", titre: "Tout est vrai, mais le client a peur", fam: "vrai", resume: "C'est lui qu'on menace, et il s'arrange pour être tout près.",
    pour: ["protection", "escorte", "filature", "enquete"],
    f: ({ C, V, A, T, P, O, obj, de, opp }) => {
      const [m, sujet] = r([["a témoigné sous un faux nom", "ton faux nom"], ["a refusé de signer un faux rapport", "ta signature"], ["a rompu une vieille promesse", "ta promesse"]]);
      const gens = (x) => [
        p(C, client(C), "passer la semaine", K("qu'on veut sa mort"), "on lui demande pourquoi les serrures ont changé"),
        p(A, A.m, `faire payer ${C.c}`, K("la date qu'on lui a fixée"), "on lui apporte des excuses, ou de l'argent"),
        x,
        p(P, `Partage la vie de ${C.c}`, "que quelqu'un l'aide enfin", K(`que ${C.c} ${m}`), "on promet de rester jusqu'au matin"),
      ];
      const serrures = parle(P, `« ${C.Il} a changé les serrures trois fois. Demandez-lui pourquoi. »`, `« ${C.Il} dort dans la salle de bains. C'est la seule pièce sans fenêtre. »`);
      const motif = `${A.n} veut ${C.n}, et personne d'autre. Qui s'écarte ne risque rien.`;
      if (obj === "protection") return {
        mission: `Protéger ${V.n}, ${V.m}, pendant trois jours. ${V.Il} loge chez ${C.n}. La menace viendrait ${de(opp)}.`,
        dit: `C'est ${V.n} qu'on menace.`,
        vrai: `Personne n'en veut à ${V.n}. C'est ${C.n} qu'on veut tuer, parce qu'${C.il} ${m}. En faisant garder ${V.c} chez ${C.f ? "elle" : "lui"}, ${C.il} fait garder sa propre maison, sans avoir à l'avouer.`,
        gens: gens(p(V, V.m, "rendre service, et rentrer", B("loger là par politesse"), "on lui montre sa fenêtre, côté rue")),
        ind: [
          parle(V, `« Moi, des ennemis ? C'est ${C.c} qui a insisté pour que je reste. »`, "« Des gardes du corps ? On m'avait parlé d'une semaine de vacances. »"),
          i("Sur place", "regarder", `Les volets blindés protègent la chambre de ${C.c}. Celle de ${V.c} donne sur la rue.`, `Des mégots dans la cour. Tous sous la fenêtre de ${C.c}.`),
          serrures,
          i("La lettre de menace", "regarder", `Le nom de ${V.c} est écrit par-dessus un autre, gratté.`, `La lettre parle de « ${sujet} ». ${V.c} ne voit pas de quoi il s'agit.`),
        ],
        motif, q: `Garder ${C.c} sans rien dire, exiger la vérité et le vrai prix, ou négocier avec ${A.c} ?`,
        fonce: `Ils ne quittent pas ${V.c} des yeux. On tue ${C.c} dans la pièce d'à côté.`,
      };
      if (obj === "escorte") return {
        mission: `Conduire ${V.n}, ${V.m}, hors de la ville avant l'aube, malgré ${opp.n}. ${C.n} fera la route avec eux, « pour les papiers ».`,
        dit: `C'est ${V.n} qu'on cherche.`,
        vrai: `Personne ne cherche ${V.n}. C'est ${C.n} qui fuit, parce qu'${C.il} ${m}. ${V.c} n'est là que pour justifier le convoi : ${C.c} a trop honte pour demander une escorte pour ${C.f ? "elle-même" : "lui-même"}.`,
        gens: gens(p(V, V.m, `être payé${V.e} pour un simple voyage`, B("accompagner une affaire banale"), "on lui parle du danger")),
        ind: [
          parle(V, "« On m'a donné mille nuyens pour un aller-retour. »", "« Je rentre demain. J'ai laissé le chat. »"),
          i("Au départ", "regarder", `${V.c} n'a qu'un petit sac. ${C.c} emporte toute sa vie dans le coffre.`, `${C.c} s'assoit au milieu, jamais près d'une vitre.`),
          serrures,
          i("Les réservations", "pirater", `Un aller simple au nom de ${C.c}. Rien au nom de ${V.c}.`, `Trois hôtels sous trois noms, tous payés par ${C.c}. Aucun pour ${V.c}.`),
        ],
        motif, q: `Conduire ${C.c} sans rien dire, exiger le vrai prix, ou parler à ${A.c} ?`,
        fonce: `Au premier barrage, ils font un rempart autour de ${V.c}. Les tirs visent ${C.c}.`,
      };
      if (obj === "filature") return {
        mission: `Suivre ${V.n}, ${V.m}, pendant trois jours. ${C.n} soupçonne ${V.f ? "une employée déloyale" : "un employé déloyal"}, au service ${de(opp)}.`,
        dit: `${V.n} travaille pour ${C.n}, et ${C.f ? "la" : "le"} trahit.`,
        vrai: `${V.n} n'a jamais travaillé pour ${C.n}. ${V.Il} suit ${C.c} depuis une semaine, pour le compte ${de(opp)}, parce que ${C.c} ${m}. ${C.c} veut savoir quand le coup viendra, et n'ose pas dire qui est visé.`,
        gens: gens(p(V, V.m, "rendre son rapport et ne plus y penser", K("qui paie son rapport"), "on double son salaire")),
        ind: [
          i("Dans la rue", "regarder", `${V.c} passe ses soirées dans une voiture, en face de chez ${C.c}.`, `Dans la voiture de ${V.c} : des jumelles, un carnet, et les horaires de ${C.c}.`),
          parle(V, `« Vous me suivez ? Moi, je surveille ${C.c}. »`, `« ${C.c} ? C'est mon travail. Mille nuyens la photo. »`),
          serrures,
          i("Le fichier du personnel", "pirater", `Aucun${V.e} ${V.c} n'y a jamais figuré.`, `Le salaire de ${V.c} vient de chez ${opp.n}.`),
        ],
        motif, q: `Protéger ${C.c}, acheter le rapport de ${V.c}, ou aller voir ${A.c} ?`,
        fonce: `Ils notent tout pendant trois jours. Le troisième soir, ${V.c} rentre chez ${V.f ? "elle" : "lui"}, et ${A.c} prend la relève.`,
      };
      return {
        mission: `Découvrir qui a volé ${O.un} chez ${C.n}. La piste mène chez ${opp.n}.`,
        dit: "C'est un cambriolage comme un autre.",
        vrai: `Le vol était un avertissement. ${A.n} a pris ${O.le} dans la chambre de ${C.n}, pendant son sommeil : ${C.c} ${m}. ${C.Il} sait très bien qui est venu, veut des gens armés près de ${C.f ? "elle" : "lui"}, et n'ose pas le dire.`,
        gens: gens(p(T, T.m, "la paix dans la rue", K(`qu'${T.il} a vu quelqu'un entrer sans forcer la porte`), "on promet de ne pas citer son nom")),
        ind: [
          i("Chez " + C.c, "regarder", `${O.Le} était sur la table de nuit. L'argent, dans l'entrée, n'a pas bougé.`, "La porte n'est pas forcée. Sur l'oreiller, un mot : « La prochaine fois, je ne prendrai pas un objet. »"),
          parle(T, `« La personne est restée dix minutes près du lit, puis elle est repartie avec ${O.le}. »`, "« J'ai cru que c'était la famille. On n'entre pas si doucement chez quelqu'un qu'on vole. »"),
          serrures,
          parle(A, `Rend ${O.le} sans discuter : le message est passé.`, `« Reprenez-${O.lui}. Je voulais juste montrer que je peux entrer. »`),
        ],
        motif, q: `Rapporter ${O.le} et partir, rester protéger ${C.c}, ou négocier avec ${A.c} ?`,
        fonce: `Ils retrouvent ${O.le}, contents d'eux. Le soir même, ${C.c} ne répond plus.`,
      };
    },
  },

  {
    id: "diversion", titre: "L'équipe sert de diversion", fam: "client", resume: "La cible n'a été choisie que pour ses gardes.",
    pour: ["sabotage", "vol_donnees", "recuperation_objet", "intimidation", "arnaque"], sauf: ["naturel"], mand: "*",
    f: ({ C, V, A, T, P, O, k, obj, de, a, mand, opp }) => {
      const [b, court, vol] = r([
        [`un coffre où dorment les dettes ${de(mand)}`, "ce coffre", "vider le coffre"],
        [`un stock de drogue volé ${a(mand)}`, "ce stock", "reprendre le stock"],
        [`la liste des espions placés chez ${mand.n}`, "cette liste", "voler la liste"],
      ]);
      const x = k === "P" ? V.c : O.le;
      const dx = k === "P" ? "de " + V.c : O.la;
      return {
        mission: {
          sabotage: `Mettre hors service ${O.le} ${de(opp)}, jeudi à minuit précis. Sans victime.`,
          vol_donnees: `Voler ${O.un}, gardé${O.ee} par ${opp.n}, jeudi à minuit précis.`,
          recuperation_objet: `Reprendre ${O.un}, gardé${O.ee} par ${opp.n}, jeudi à minuit précis.`,
          intimidation: `Convaincre ${V.n}, ${V.m}, de quitter la ville. Le rendez-vous est jeudi, à minuit précis, chez ${opp.n}.`,
          arnaque: `Faire signer à ${V.n}, ${V.m}, un virement de 100 000 ¥, jeudi à minuit précis. ${V.Il} est sous la protection ${de(opp)}.`,
        }[obj],
        dit: `${C.n} ne s'intéresse qu'à ${k === "P" ? V.n : O.le}.`,
        vrai: `${C.n} se sert de l'équipe pour faire du bruit. Les gardes ${dx} protègent aussi ${b}, dans un autre bâtiment. Dès que l'équipe touchera à ${x}, ils accourront tous. Une seconde équipe ira alors ${vol}.`,
        gens: [
          p(C, client(C), "du bruit, à l'heure dite", K("qu'une seconde équipe attend ailleurs"), "on refuse l'heure"),
          k === "P"
            ? p(V, V.m, `garder ses gardes près de ${V.f ? "elle" : "lui"}`, B("que personne n'oserait venir jusqu'ici"), "on lui parle du bâtiment d'en face")
            : p(T, T.m, `finir son service sans être blessé${T.e}`, K("que tous les gardes viendront ici au premier bruit"), "on lui laisse le temps de partir"),
          p(P, "Loue des véhicules", `être payé${P.e} pour les deux camionnettes`, K("qu'il y a deux équipes"), "on règle la facture"),
          p(A, A.m, "protéger ce qui compte vraiment", B(`que l'équipe n'en veut qu'à ${x}`), "on lui parle de l'autre bâtiment"),
        ],
        ind: [
          k === "P"
            ? parle(V, "« Mes gardes ? Je les partage avec le bâtiment d'en face. »", "« Dix gardes ici, vingt là-bas. Vous avez mal choisi votre soir. »")
            : parle(T, `« Pour ${O.le}, on est deux. Mais à la moindre alarme, les vingt d'en face arrivent. »`, "« Ici, il n'y a presque rien à garder. C'est en face que ça se passe. »"),
          i("Sur place", "regarder", `Près ${dx}, une seule alarme, toute neuve. Son câble part vers un autre bâtiment.`, "Un chemin tout droit relie les deux bâtiments. Les rondes l'ont usé."),
          parle(P, "Deux camionnettes au même nom, pour la même heure, à deux adresses.", "« La seconde camionnette ? Payée d'avance, par la même personne. »"),
          i("Le contrat", "regarder", "Rien sur la façon de faire. Une seule clause est soulignée : l'heure.", "Une prime est prévue si « beaucoup de monde » accourt."),
        ],
        motif: `${A.n} défend ${court} avec vingt gardes, et croira l'équipe complice du vrai vol.`,
        q: `S'en prendre à ${x} au double du prix, arriver les premiers à l'autre bâtiment, ou prévenir ${A.c} ?`,
        fonce: `Vingt gardes accourent près ${dx}. S'ils s'en sortent, ${A.c} les croit complices du vrai vol.`,
      };
    },
  },

  {
    id: "autre-camp", titre: "Le client travaille pour l'autre camp", fam: "client", resume: "La cible tient la paix entre deux camps, et il veut la rompre.",
    pour: ["sabotage", "vol_donnees", "recuperation_objet", "liquidation", "intimidation", "extraction", "filature"], mand: "*",
    f: ({ C, V, A, T, P, O, k, obj, de, opp, mand, tiers }) => {
      const x = k === "P" ? V.c : O.le;
      return {
        mission: {
          sabotage: `Mettre hors service ${O.le}, chez ${opp.n}. Sans victime.`,
          vol_donnees: `Voler ${O.un}, gardé${O.ee} par ${opp.n}.`,
          recuperation_objet: `Reprendre ${O.un}, gardé${O.ee} par ${opp.n}.`,
          liquidation: `Éliminer ${V.n}, ${V.m}, sous la protection ${de(opp)}.`,
          intimidation: `Convaincre ${V.n}, ${V.m}, de quitter la ville avant demain soir. ${V.Il} se croit à l'abri chez ${opp.n}.`,
          extraction: `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n}.`,
          filature: `Suivre ${V.n}, ${V.m}, pendant trois jours, et noter chaque rencontre avec ${opp.n}.`,
        }[obj] + " Le matériel est fourni.",
        dit: `${C.n} vient ${de(mand)}.`,
        vrai: `${C.n} ment en disant venir ${de(mand)} : ${C.il} sert ${tiers.n}, à qui une guerre profiterait. ${
          k === "P" ? `${V.n} porte les messages de paix entre ${mand.n} et ${opp.n}.`
          : k === "L" ? `${maj(mand.n)} et ${opp.n} se partagent ${O.le} depuis leur trêve.`
          : `${O.Le} est le gage de la trêve entre ${mand.n} et ${opp.n}.`
        } ${obj === "filature" ? `Si ${V.c} se découvre ${V.f ? "suivie" : "suivi"} avec du matériel ${de(mand)}, la trêve est finie.` : `Si le coup semble venir ${de(mand)}, la trêve est finie.`}`,
        gens: [
          p(C, C.f ? "La fausse cliente" : "Le faux client", "que l'équipe soit vue", K(`qu'${C.il} sert ${tiers.n}`), `on lui demande un nom chez ${mand.n}`),
          ...(k === "P" ? [p(V, V.m, "que la trêve tienne jusqu'à la signature", K("son laissez-passer des deux camps"), "on lui montre le matériel fourni")] : []),
          p(A, A.m, `garder ${x} à l'abri`, B(`qu'un mauvais coup se prépare chez ${mand.n}`), "on lui montre l'accord de trêve"),
          p(P, `Travaille vraiment pour ${mand.n}`, "sauver la trêve", K("que l'accord n'est pas encore signé"), `on lui décrit ${C.c}`),
          p(T, T.m, `être payé${T.e} pour ses yeux`, K(`qu'${T.il} a vu ${C.c} dîner avec l'autre camp`), "on paie d'avance"),
        ],
        ind: [
          parle(P, k === "P" ? `« Nous, engager quelqu'un contre ${V.c} ? On paie sa protection ! »` : `« Nous, toucher à ça ? La trêve ne tient que par ${O.le}. »`, `« ${C.f ? "Une Mme" : "Un M."} Johnson de chez nous ? Pas ce mois-ci. »`),
          i("Le matériel fourni", "regarder", `Chaque pièce porte la marque ${de(mand)}. Personne n'est si maladroit.`, `Au fond d'un sac, une carte de visite ${de(mand)}, bien à plat. Personne n'oublie ça.`),
          k === "P"
            ? parle(V, `Montre deux laissez-passer : un ${de(mand)}, un ${de(opp)}.`, obj === "filature" ? "« Si on me suit, ils le prendront mal. Tous les deux. »" : "« S'il m'arrive quelque chose, ils se tirent dessus avant l'aube. »")
            : parle(A, "Montre l'accord de trêve, signé des deux camps.", `« ${O.Le} ? C'est la seule chose qui nous empêche de tirer. »`),
          parle(T, `A vu ${C.c} dîner avec des gens ${de(tiers)}.`, `« ${C.c} ? Table du fond, avec des gens ${de(tiers)}. Bon pourboire. »`),
        ],
        motif: `Pour ${A.n}, toucher à ${x}, c'est rompre la trêve : on tirera d'abord.`,
        q: `Finir le travail, prévenir ${mand.n}, ou laisser ${C.c} se faire prendre ?`,
        fonce: ({
          extraction: `${V.c} disparaît.`, filature: `${V.c} les repère.`, intimidation: `${V.c} quitte la ville.`,
          liquidation: `${V.c} meurt.`, sabotage: `${O.Le} s'arrête.`,
        }[obj] || `${O.Le} change de mains.`) + " La trêve est rompue dans la nuit, et les deux camps cherchent des témoins.",
      };
    },
  },

  {
    id: "plan-vendu", titre: "Quelqu'un a vendu le plan", fam: "tiers", resume: "La cible a été déplacée, et l'otage est à côté d'elle.",
    pour: ["extraction", "vol_donnees", "recuperation_objet"], sauf: ["naturel", "abandonne"], pasLieu: /cargo|enfoui|tunnels|souterrain|AWOL|ferme|docks|Dock/,
    f: ({ C, V, A, T, P, O, k, a, opp }) => {
      const o = r(["son frère", "sa fille", P.f ? "son mari" : "sa femme"]);
      const x = k === "P" ? V.c : O.le;
      const e = k === "P" ? V.e : O.ee;
      return {
        mission: (k === "P"
          ? `Faire sortir ${V.n}, ${V.m}, ${V.f ? "enfermée" : "enfermé"} au deuxième étage chez ${opp.n}.`
          : `${O.verbe} ${O.un}, au deuxième étage chez ${opp.n}.`) + ` ${P.n} ouvrira la porte de service.`,
        dit: `${P.n} est de confiance.`,
        vrai: `${P.n} a vendu le plan ${a(opp)} : on retient ${o} depuis mardi. ${k === "P" ? V.n : O.Le} n'est plus au deuxième étage : on l'a mis${e} à la cave, dans la même pièce que l'otage. En haut, il n'y a qu'un piège.`,
        gens: [
          p(P, "Doit ouvrir la porte", `revoir ${o}`, K(`qu'${P.il} a vendu le plan`), `on promet d'aller chercher ${o}`),
          ...(k === "P" ? [p(V, V.m, "sortir, mais pas sans l'otage", K("l'heure où la porte de la cave s'ouvre"), "on promet d'emmener les deux")] : []),
          p(A, A.m, "savoir qui paie l'équipe", K("ce qu'il y a à la cave"), "on lui donne un nom, même faux"),
          p(T, T.m, "ne plus entendre pleurer la nuit", K(`qu'${T.il} porte les repas à la cave`), "on lui promet que l'otage sortira"),
          p(C, client(C), "réussir", B(`que ${P.c} est de confiance`), "on lui montre la vidéo de l'otage"),
        ],
        ind: [
          parle(P, "Demande trois fois l'heure exacte. Ses mains tremblent.", `« N'y allez pas. » Puis : « Oubliez, je suis fatigué${P.e}. »`),
          i("Sur place", "regarder", "Le deuxième étage est éteint. Devant la cave, des traces fraîches et trois gardes.", "Au deuxième étage, une lumière toute neuve et aucune trace de pas. À la cave, on vient de changer la serrure."),
          parle(T, k === "P" ? `« Je descends deux repas à la cave. Un pour ${V.c}, l'autre pour quelqu'un qui pleure. »` : `« Ils ont descendu ${O.le} à la cave. Là où quelqu'un pleure. »`, "« Personne ne monte plus au deuxième. Tout le monde descend. »"),
          i("Le commlink de " + P.c, "pirater", `Une vidéo de l'otage, chaque matin. On y ${k === "P" ? `entend ${V.c}` : `voit ${O.le}`} au second plan.`, "Douze appels au même numéro depuis mardi. Personne ne décroche."),
        ],
        motif: `${A.n} veut l'équipe vivante : c'est le troisième coup du mois, et ${A.il} cherche qui les paie.`,
        q: `Passer par la cave et tout prendre d'un coup, monter comme prévu pour tromper ${A.c}, ou dénoncer ${P.c} ?`,
        fonce: `La porte se referme derrière eux, au deuxième étage. ${maj(x)} est trois niveaux plus bas, et ${A.c} propose un marché : la sortie contre le nom ${C.f ? "de la cliente" : "du client"}.`,
      };
    },
  },

  {
    id: "cible-innocente", titre: "La cible est innocente", fam: "cible", resume: "Le vrai coupable l'a mise en avant.",
    pour: ["liquidation", "chasse_a_la_prime", "intimidation", "filature"],
    f: ({ C, V, A, T, P, obj, opp, de }) => {
      const f = r(["vidé la caisse", "vendu les codes d'accès", "fait entrer les voleurs"]);
      return {
        mission: {
          intimidation: `Faire signer ses aveux à ${V.n}, ${V.m}, avant demain midi. ${V.Il} aurait ${f}, et se croit à l'abri chez ${opp.n}.`,
          liquidation: `Éliminer ${V.n}, ${V.m}, sous la protection ${de(opp)}. ${V.Il} aurait ${f}, et deux personnes en sont mortes.`,
          chasse_a_la_prime: `Retrouver ${V.n}, ${V.m}, en vie. ${V.Il} aurait ${f} avant de se cacher chez ${opp.n}.`,
          filature: `Suivre ${V.n}, ${V.m}, pendant trois jours, et trouver ses complices chez ${opp.n}. ${V.Il} aurait ${f}.`,
        }[obj],
        dit: `${V.n} a ${f}.`,
        vrai: `${V.n} n'a rien fait. C'est ${P.n} qui a ${f}, avec le badge de ${V.c}. ${
          obj === "intimidation"
            ? `${V.c} a si peur qu'${V.il} signera n'importe quoi, et ${C.n} s'en servira pour ${V.f ? "la" : "le"} faire condamner.`
            : `${C.n} se trompe de bonne foi, et c'est ${P.c} qui lui a donné ce nom.`
        }`,
        gens: [
          p(V, V.m, "rentrer sans qu'on lui fasse de mal", B("qu'on se trompe de personne"), "on lui dit de quoi on l'accuse"),
          p(P, `Travaille avec ${V.c}`, `que personne n'écoute ${V.c}`, K(`qu'${P.il} a gardé le badge de ${V.c}`), "on lui montre le registre des portes"),
          p(C, client(C), "un coupable", B(`que c'est ${V.c}`), "on lui montre le registre des portes"),
          p(T, T.m, "ne pas s'en mêler", K(`qu'${T.il} jouait aux cartes avec ${V.c} ce soir-là`), "on promet de ne pas citer son nom"),
          p(A, A.m, `tenir la parole donnée à ${V.c}`, K("qu'on lui a offert de l'argent pour fermer les yeux"), "on lui nomme le vrai coupable"),
        ],
        ind: [
          parle(T, `« ${V.c} ? Avec moi toute la nuit, à jouer aux cartes. »`, `« ${V.c} a perdu quarante nuyens, ce soir-là. Je m'en souviens, je les ai gagnés. »`),
          i("Chez " + V.c, "regarder", "Une lettre qui signale la perte du badge, deux jours avant les faits.", "Un badge tout neuf. L'ancien a été déclaré perdu."),
          parle(P, `Offre un supplément pour que ${V.c} ne parle à personne.`, `« ${V.c} a dit quelque chose ? Non ? Bien. Très bien. »`),
          i("Le registre des portes", "pirater", `Le badge de ${V.c} ouvre deux portes à la même minute, à deux étages d'écart.`, `Le vieux badge de ${V.c}, déclaré perdu, a encore servi deux fois.`),
        ],
        motif: `${A.n} a donné sa parole à ${V.c} et la tiendra, sauf si on lui nomme le vrai coupable.`,
        q: `${{
          intimidation: `Rapporter de faux aveux, faire signer ${P.c} à la place`,
          liquidation: `Refuser, viser ${P.c} à la place`,
          chasse_a_la_prime: `Livrer ${V.c}, ramener ${P.c} à la place`,
          filature: `Rendre un rapport vide, suivre ${P.c} à la place`,
        }[obj]}, ou se faire payer deux fois ?`,
        fonce: `${{
          intimidation: `${V.c} signe en pleurant.`,
          liquidation: `${V.c} meurt pour rien.`,
          chasse_a_la_prime: `${V.c} est ${V.f ? "livrée" : "livré"} et condamné${V.e}.`,
          filature: `Trois jours de rapport ne prouvent rien, et ${V.c} est condamné${V.e} quand même.`,
        }[obj]} ${P.c} recommence le mois suivant, et ${C.c} comprend qui l'équipe a laissé filer.`,
      };
    },
  },

  {
    id: "trop-tard", titre: "Tout est vrai, mais c'est déjà trop tard", fam: "vrai", resume: "L'adversaire le cache au lieu de l'avouer.",
    pour: ["extraction", "chasse_a_la_prime", "recuperation_objet", "enquete"], sauf: ["naturel"],
    f: ({ C, V, A, T, P, O, k, obj, opp }) => {
      if (k === "P") return {
        mission: obj === "extraction"
          ? `Faire sortir ${V.n}, ${V.m}, de chez ${opp.n} avant vendredi. ${V.Il} est ${V.f ? "retenue" : "retenu"} contre son gré.`
          : `Retrouver ${V.n}, ${V.m}, en vie. ${V.Il} serait ${V.f ? "retenue" : "retenu"} chez ${opp.n}.`,
        dit: `${V.n} est toujours chez ${opp.n}.`,
        vrai: `${V.n} s'est enfui${V.e} hier soir. ${A.n} le cache à tout le monde et fait garder une chambre vide. ${C.n} dit vrai, et n'en sait rien.`,
        gens: [
          p(V, V.m, "passer la frontière", K("la route choisie"), "on lui offre une voiture"),
          p(A, A.m, "retrouver sa trace avant l'aube", K("que la chambre est vide"), "on propose de chercher ensemble"),
          p(T, T.m, "qu'on ne lui demande rien", K(`qu'${T.il} a prêté son manteau à ${V.c}`), "on lui paie un manteau neuf"),
          p(C, client(C), `${V.c}, en vie`, B(`que ${V.c} est toujours sur place`), "on lui raconte la chambre vide"),
        ],
        ind: [
          i("Sur place", "regarder", "Dix gardes devant une chambre vide. Le plateau du dîner est intact.", "La fenêtre est ouverte, les draps manquent, et on garde toujours la porte."),
          parle(T, `A prêté son manteau à ${V.c}, et le regrette.`, "« J'avais un manteau, hier. Gris. Vous ne l'auriez pas croisé ? »"),
          parle(A, `Propose un marché : ${V.c} contre un partage du mérite.`, "« Vous non plus, vous ne savez pas ? Alors nous avons le même problème. »"),
          i("La chambre", "astral", "Une peur vive, puis une décision. Le tout date d'hier.", "La peur s'arrête net à la fenêtre. Après, il n'y a plus que de la joie."),
        ],
        motif: `${A.n} doit expliquer une évasion à ses chefs : l'équipe ferait une excuse parfaite.`,
        q: `Suivre ${V.c}, vendre la nouvelle à ${C.c}, ou s'allier à ${A.c} ?`,
        fonce: `Ils prennent d'assaut une chambre vide. ${A.c} les accuse de l'évasion.`,
      };
      return {
        mission: obj === "enquete"
          ? `Découvrir où se trouve ${O.un}, volé${O.ee} à ${C.n}. La piste mène chez ${opp.n}.`
          : `Reprendre ${O.un}, gardé${O.ee} par ${opp.n}, avant vendredi.`,
        dit: `${O.Le} est toujours chez ${opp.n}.`,
        vrai: `${O.Le} a quitté les lieux hier, vendu${O.ee} à ${P.n}. ${A.n} n'ose pas l'avouer, et fait garder une vitrine vide. ${C.n} dit vrai, et n'en sait rien.`,
        gens: [
          p(P, "Collectionne ce qui est unique", "ne jamais s'en séparer", K("le prix payé"), "on lui propose une pièce plus rare"),
          p(A, A.m, "gagner deux jours", K("que la vitrine est vide"), "on promet de ne rien dire à ses chefs"),
          p(T, T.m, `être enfin payé${T.e} pour le transport`, K("l'adresse de la livraison"), "on paie la course"),
          p(C, client(C), `revoir ${O.le}`, B("que rien n'a bougé"), "on lui parle de la vitrine vide"),
        ],
        ind: [
          i("Sur place", "regarder", "Une vitrine vide sous une housse, gardée comme si elle était pleine.", "La vitrine est fermée à clé. Dans la poussière, une forme manque."),
          parle(T, `Donne l'adresse où est parti${O.ee} ${O.le}, contre le prix de la course.`, "« Livré hier. Escalier étroit, pas de pourboire. »"),
          parle(A, "Raconte la vente si on ne dit rien à ses chefs.", `« Officiellement, ${O.le} est ici. Officieusement, je vous écoute. »`),
          i("Le carnet de livraison", "regarder", "Une ligne arrachée. La page du dessous garde l'empreinte.", "Une seule livraison sans signature, hier, à 23 h."),
        ],
        motif: `${A.n} doit expliquer une vitrine vide à ses chefs : l'équipe ferait une excuse parfaite.`,
        q: `Reprendre ${O.le} chez ${P.c}, renégocier avec ${C.c}, ou racheter en douce ?`,
        fonce: `Ils ouvrent une vitrine vide. ${A.c}, trop content${A.e}, leur attribue le vol.`,
      };
    },
  },
];

/** Même intrigue que « des innocents paieront », quand la cible est quelqu'un. */
function quarante({ C, V, A, T, P, obj, opp, de }) {
  return {
    mission: {
      intimidation: `Convaincre ${V.n}, ${V.m}, de quitter la ville avant demain soir. ${V.Il} rançonne tout un immeuble, à l'abri chez ${opp.n}.`,
      liquidation: `Éliminer ${V.n}, ${V.m}, sous la protection ${de(opp)}. ${V.Il} rançonne tout un immeuble.`,
      arnaque: `Soutirer 200 000 ¥ à ${V.n}, ${V.m}, avant samedi. ${V.Il} rançonne tout un immeuble, sous la protection ${de(opp)}.`,
    }[obj],
    dit: `${V.n} ne pense qu'à l'argent.`,
    vrai: `Quarante personnes logent et mangent grâce à ${V.n}. Le contrat est honnête : ${V.c} rançonne bien l'immeuble, et c'est cet argent qui les nourrit. ${C.n} le sait, et n'en a rien dit.`,
    gens: [
      p(V, V.m, "que ses protégés n'en souffrent pas", K("où va l'argent"), "on lui laisse une semaine"),
      p(P, `Bras droit de ${V.c}`, `prendre la place de ${V.c}`, K("que tout est prêt pour la suite"), "on lui laisse la place"),
      p(T, T.m, "garder son toit", B(`que ${V.c} est intouchable`), "on lui promet un lit"),
      p(C, client(C), "que justice soit faite", K("le sort des quarante"), "on lui montre la grande table"),
      p(A, A.m, "toucher sa part chaque mois", K(`ce que ${V.c} lui verse`), "on lui garantit sa part"),
    ],
    ind: [
      i("Chez " + V.c, "regarder", "Une grande table, quarante assiettes, et une liste de lits.", "Un cahier : ce qui entre à gauche, le pain et les loyers à droite."),
      parle(T, "« Et nous, on dort où, après ? »", `« ${V.c} ? Je lui dois mes médicaments, et mon lit. »`),
      parle(P, `Propose un accord : ${V.c} s'efface, le reste continue.`, `« Donnez-moi une semaine, et vous n'aurez plus besoin de ${V.c}. »`),
      parle(V, "Ne nie rien. Demande une semaine.", "« Allez-y. Mais dites-le leur vous-mêmes. »"),
    ],
    motif: `${A.n} touche sa part chaque mois : sans ${V.c}, plus de part.`,
    q: `Remplir le contrat, accepter l'accord de ${P.c}, ou demander à ${C.c} qui nourrira les quarante ?`,
    fonce: "C'est fait. Une semaine après, quarante personnes à la rue connaissent leur visage.",
  };
}
