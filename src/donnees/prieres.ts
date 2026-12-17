/**
 * Prières usuelles (français et latin).
 * Textes de la tradition de l'Église ; versions françaises liturgiques en usage.
 * Chaque texte est marqué « à relire » tant qu'il n'a pas été collationné avec l'édition de référence.
 */

export interface Priere {
  id: string;
  titre: string;
  categorie: "usuelles" | "mariales" | "eucharistiques" | "esprit-saint" | "penitence" | "saints";
  /** Paragraphes du texte français. */
  francais?: string[];
  /** Paragraphes du texte latin. */
  latin?: string[];
  reference?: string;
  aRelire: boolean;
}

export const PRIERES: Priere[] = [
  {
    id: "notre-pere",
    titre: "Notre Père",
    categorie: "usuelles",
    francais: [
      "Notre Père, qui es aux cieux,\nque ton nom soit sanctifié,\nque ton règne vienne,\nque ta volonté soit faite sur la terre comme au ciel.",
      "Donne-nous aujourd’hui notre pain de ce jour.\nPardonne-nous nos offenses,\ncomme nous pardonnons aussi à ceux qui nous ont offensés.\nEt ne nous laisse pas entrer en tentation,\nmais délivre-nous du Mal.",
      "Amen.",
    ],
    latin: [
      "Pater noster, qui es in cælis,\nsanctificetur nomen tuum.\nAdveniat regnum tuum.\nFiat voluntas tua, sicut in cælo et in terra.",
      "Panem nostrum quotidianum da nobis hodie,\net dimitte nobis debita nostra,\nsicut et nos dimittimus debitoribus nostris.\nEt ne nos inducas in tentationem,\nsed libera nos a malo.",
      "Amen.",
    ],
    reference: "Mt 6, 9-13",
    aRelire: false,
  },
  {
    id: "je-vous-salue-marie",
    titre: "Je vous salue, Marie",
    categorie: "mariales",
    francais: [
      "Je vous salue, Marie, pleine de grâce ;\nle Seigneur est avec vous.\nVous êtes bénie entre toutes les femmes,\net Jésus, le fruit de vos entrailles, est béni.",
      "Sainte Marie, Mère de Dieu,\npriez pour nous, pauvres pécheurs,\nmaintenant et à l’heure de notre mort.",
      "Amen.",
    ],
    latin: [
      "Ave Maria, gratia plena,\nDominus tecum.\nBenedicta tu in mulieribus,\net benedictus fructus ventris tui, Iesus.",
      "Sancta Maria, Mater Dei,\nora pro nobis peccatoribus,\nnunc et in hora mortis nostræ.",
      "Amen.",
    ],
    reference: "Lc 1, 28.42",
    aRelire: false,
  },
  {
    id: "gloire-au-pere",
    titre: "Gloire au Père",
    categorie: "usuelles",
    francais: ["Gloire au Père, et au Fils, et au Saint-Esprit,\ncomme il était au commencement, maintenant et toujours,\net pour les siècles des siècles.", "Amen."],
    latin: ["Gloria Patri, et Filio, et Spiritui Sancto.\nSicut erat in principio, et nunc, et semper,\net in sæcula sæculorum.", "Amen."],
    aRelire: false,
  },
  {
    id: "symbole-des-apotres",
    titre: "Symbole des Apôtres",
    categorie: "usuelles",
    francais: [
      "Je crois en Dieu, le Père tout-puissant,\ncréateur du ciel et de la terre.",
      "Et en Jésus Christ, son Fils unique, notre Seigneur,\nqui a été conçu du Saint-Esprit,\nest né de la Vierge Marie,\na souffert sous Ponce Pilate,\na été crucifié, est mort et a été enseveli,\nest descendu aux enfers,\nle troisième jour est ressuscité des morts,\nest monté aux cieux,\nest assis à la droite de Dieu le Père tout-puissant,\nd’où il viendra juger les vivants et les morts.",
      "Je crois en l’Esprit Saint,\nà la sainte Église catholique,\nà la communion des saints,\nà la rémission des péchés,\nà la résurrection de la chair,\nà la vie éternelle.",
      "Amen.",
    ],
    latin: [
      "Credo in Deum, Patrem omnipotentem,\nCreatorem cæli et terræ.",
      "Et in Iesum Christum, Filium eius unicum, Dominum nostrum,\nqui conceptus est de Spiritu Sancto,\nnatus ex Maria Virgine,\npassus sub Pontio Pilato,\ncrucifixus, mortuus, et sepultus,\ndescendit ad inferos,\ntertia die resurrexit a mortuis,\nascendit ad cælos,\nsedet ad dexteram Dei Patris omnipotentis,\ninde venturus est iudicare vivos et mortuos.",
      "Credo in Spiritum Sanctum,\nsanctam Ecclesiam catholicam,\nsanctorum communionem,\nremissionem peccatorum,\ncarnis resurrectionem,\nvitam æternam.",
      "Amen.",
    ],
    aRelire: false,
  },
  {
    id: "credo-de-nicee-constantinople",
    titre: "Symbole de Nicée-Constantinople",
    categorie: "usuelles",
    francais: [
      "Je crois en un seul Dieu, le Père tout-puissant,\ncréateur du ciel et de la terre,\nde l’univers visible et invisible.",
      "Je crois en un seul Seigneur, Jésus Christ,\nle Fils unique de Dieu,\nné du Père avant tous les siècles :\nil est Dieu, né de Dieu,\nlumière, née de la lumière,\nvrai Dieu, né du vrai Dieu,\nengendré, non pas créé,\nconsubstantiel au Père ;\net par lui tout a été fait.",
      "Pour nous les hommes, et pour notre salut,\nil descendit du ciel ;\npar l’Esprit Saint, il a pris chair de la Vierge Marie,\net s’est fait homme.\nCrucifié pour nous sous Ponce Pilate,\nil souffrit sa passion et fut mis au tombeau.\nIl ressuscita le troisième jour,\nconformément aux Écritures,\net il monta au ciel ;\nil est assis à la droite du Père.\nIl reviendra dans la gloire,\npour juger les vivants et les morts ;\net son règne n’aura pas de fin.",
      "Je crois en l’Esprit Saint,\nqui est Seigneur et qui donne la vie ;\nil procède du Père et du Fils ;\navec le Père et le Fils,\nil reçoit même adoration et même gloire ;\nil a parlé par les prophètes.",
      "Je crois en l’Église, une, sainte, catholique et apostolique.\nJe reconnais un seul baptême pour le pardon des péchés.\nJ’attends la résurrection des morts,\net la vie du monde à venir.",
      "Amen.",
    ],
    reference: "Missel romain, traduction française de 2021",
    aRelire: true,
  },
  {
    id: "angelus",
    titre: "Angélus",
    categorie: "mariales",
    francais: [
      "V/ L’ange du Seigneur apporta l’annonce à Marie,\nR/ Et elle conçut du Saint-Esprit.\nJe vous salue, Marie…",
      "V/ Voici la servante du Seigneur,\nR/ Qu’il me soit fait selon votre parole.\nJe vous salue, Marie…",
      "V/ Et le Verbe s’est fait chair,\nR/ Et il a habité parmi nous.\nJe vous salue, Marie…",
      "V/ Priez pour nous, sainte Mère de Dieu,\nR/ Afin que nous soyons rendus dignes des promesses du Christ.",
      "Prions le Seigneur.\nQue ta grâce, Seigneur notre Père, se répande en nos cœurs : par le message de l’ange, tu nous as fait connaître l’incarnation de ton Fils bien-aimé ; conduis-nous, par sa passion et par sa croix, jusqu’à la gloire de la résurrection. Par Jésus, le Christ, notre Seigneur.\nAmen.",
    ],
    aRelire: true,
  },
  {
    id: "salve-regina",
    titre: "Salve Regina",
    categorie: "mariales",
    latin: [
      "Salve, Regina, mater misericordiæ,\nvita, dulcedo et spes nostra, salve.\nAd te clamamus, exsules filii Hevæ.\nAd te suspiramus, gementes et flentes\nin hac lacrimarum valle.",
      "Eia ergo, advocata nostra,\nillos tuos misericordes oculos ad nos converte.\nEt Iesum, benedictum fructum ventris tui,\nnobis post hoc exsilium ostende.\nO clemens, o pia, o dulcis Virgo Maria.",
    ],
    francais: [
      "Salut, ô Reine, Mère de miséricorde,\nnotre vie, notre douceur, notre espérance, salut !\nEnfants d’Ève, exilés, nous crions vers vous ;\nvers vous nous soupirons, gémissant et pleurant\ndans cette vallée de larmes.",
      "Ô vous, notre avocate,\ntournez vers nous vos regards miséricordieux.\nEt, après cet exil, montrez-nous Jésus, le fruit béni de vos entrailles.\nÔ clémente, ô miséricordieuse, ô douce Vierge Marie.",
    ],
    aRelire: true,
  },
  {
    id: "regina-caeli",
    titre: "Regina caeli",
    categorie: "mariales",
    latin: [
      "Regina cæli, lætare, alleluia.\nQuia quem meruisti portare, alleluia,\nresurrexit, sicut dixit, alleluia.\nOra pro nobis Deum, alleluia.",
    ],
    francais: [
      "Reine du ciel, réjouissez-vous, alléluia,\ncar celui que vous avez mérité de porter, alléluia,\nest ressuscité comme il l’avait dit, alléluia.\nPriez Dieu pour nous, alléluia.",
    ],
    reference: "Remplace l’Angélus pendant le temps pascal",
    aRelire: true,
  },
  {
    id: "sub-tuum",
    titre: "Sous l’abri de ta miséricorde (Sub tuum)",
    categorie: "mariales",
    latin: ["Sub tuum præsidium confugimus,\nsancta Dei Genetrix.\nNostras deprecationes ne despicias in necessitatibus,\nsed a periculis cunctis libera nos semper,\nVirgo gloriosa et benedicta."],
    francais: ["Sous l’abri de ta miséricorde,\nnous nous réfugions, sainte Mère de Dieu.\nNe méprise pas nos prières quand nous sommes dans l’épreuve,\nmais de tous les dangers délivre-nous toujours,\nVierge glorieuse et bénie."],
    aRelire: true,
  },
  {
    id: "souvenez-vous",
    titre: "Souvenez-vous (Memorare)",
    categorie: "mariales",
    francais: [
      "Souvenez-vous, ô très miséricordieuse Vierge Marie, qu’on n’a jamais entendu dire qu’aucun de ceux qui ont eu recours à votre protection, imploré votre assistance ou réclamé vos suffrages, ait été abandonné.",
      "Animé d’une pareille confiance, ô Vierge des vierges, ô ma Mère, je cours vers vous, et, gémissant sous le poids de mes péchés, je me prosterne à vos pieds.",
      "Ô Mère du Verbe incarné, ne méprisez pas mes prières, mais écoutez-les favorablement et daignez les exaucer.",
      "Amen.",
    ],
    reference: "Attribuée à saint Bernard",
    aRelire: true,
  },
  {
    id: "tantum-ergo",
    titre: "Tantum ergo",
    categorie: "eucharistiques",
    latin: [
      "Tantum ergo Sacramentum\nveneremur cernui :\net antiquum documentum\nnovo cedat ritui ;\npræstet fides supplementum\nsensuum defectui.",
      "Genitori, Genitoque\nlaus et iubilatio,\nsalus, honor, virtus quoque\nsit et benedictio ;\nprocedenti ab utroque\ncompar sit laudatio.\nAmen.",
    ],
    reference: "Saint Thomas d’Aquin, deux dernières strophes du Pange lingua",
    aRelire: true,
  },
  {
    id: "anima-christi",
    titre: "Âme du Christ (Anima Christi)",
    categorie: "eucharistiques",
    latin: [
      "Anima Christi, sanctifica me.\nCorpus Christi, salva me.\nSanguis Christi, inebria me.\nAqua lateris Christi, lava me.\nPassio Christi, conforta me.\nO bone Iesu, exaudi me.\nIntra tua vulnera absconde me.\nNe permittas me separari a te.\nAb hoste maligno defende me.\nIn hora mortis meæ voca me.\nEt iube me venire ad te,\nut cum Sanctis tuis laudem te\nin sæcula sæculorum.\nAmen.",
    ],
    francais: [
      "Âme du Christ, sanctifie-moi.\nCorps du Christ, sauve-moi.\nSang du Christ, enivre-moi.\nEau du côté du Christ, lave-moi.\nPassion du Christ, fortifie-moi.\nÔ bon Jésus, exauce-moi.\nDans tes blessures, cache-moi.\nNe permets pas que je sois séparé de toi.\nDe l’ennemi défends-moi.\nÀ l’heure de ma mort, appelle-moi.\nOrdonne-moi de venir à toi,\npour qu’avec tes saints je te loue\ndans les siècles des siècles.\nAmen.",
    ],
    aRelire: true,
  },
  {
    id: "veni-creator",
    titre: "Veni Creator Spiritus",
    categorie: "esprit-saint",
    latin: [
      "Veni, Creator Spiritus,\nmentes tuorum visita,\nimple superna gratia,\nquæ tu creasti pectora.",
      "Qui diceris Paraclitus,\naltissimi donum Dei,\nfons vivus, ignis, caritas,\net spiritalis unctio.",
      "Tu septiformis munere,\ndigitus paternæ dexteræ,\ntu rite promissum Patris,\nsermone ditans guttura.",
      "Accende lumen sensibus,\ninfunde amorem cordibus,\ninfirma nostri corporis\nvirtute firmans perpeti.",
      "Hostem repellas longius\npacemque dones protinus ;\nductore sic te prævio\nvitemus omne noxium.",
      "Per te sciamus da Patrem\nnoscamus atque Filium,\nteque utriusque Spiritum\ncredamus omni tempore.",
      "Deo Patri sit gloria,\net Filio, qui a mortuis\nsurrexit, ac Paraclito,\nin sæculorum sæcula.\nAmen.",
    ],
    aRelire: true,
  },
  {
    id: "acte-de-contrition",
    titre: "Acte de contrition",
    categorie: "penitence",
    francais: [
      "Mon Dieu, j’ai un très grand regret de vous avoir offensé, parce que vous êtes infiniment bon, infiniment aimable, et que le péché vous déplaît.",
      "Je prends la ferme résolution, avec le secours de votre sainte grâce, de ne plus vous offenser et de faire pénitence.",
      "Amen.",
    ],
    aRelire: true,
  },
  {
    id: "saint-michel",
    titre: "Prière à saint Michel archange",
    categorie: "saints",
    francais: [
      "Saint Michel archange, défendez-nous dans le combat ; soyez notre secours contre la malice et les embûches du démon.",
      "Que Dieu lui commande, nous vous en supplions ; et vous, prince de la milice céleste, par la force divine, repoussez en enfer Satan et les autres esprits mauvais qui rôdent dans le monde pour la perte des âmes.",
      "Amen.",
    ],
    latin: [
      "Sancte Michaël Archangele, defende nos in prælio ; contra nequitiam et insidias diaboli esto præsidium.",
      "Imperet illi Deus, supplices deprecamur : tuque, Princeps militiæ cælestis, Satanam aliosque spiritus malignos, qui ad perditionem animarum pervagantur in mundo, divina virtute in infernum detrude.",
      "Amen.",
    ],
    reference: "Léon XIII",
    aRelire: true,
  },
];

export const CATEGORIES_PRIERES: Record<Priere["categorie"], string> = {
  usuelles: "Prières usuelles",
  mariales: "Prières à la Vierge Marie",
  eucharistiques: "Saint-Sacrement",
  "esprit-saint": "Esprit Saint",
  penitence: "Pénitence",
  saints: "Saints et anges",
};
