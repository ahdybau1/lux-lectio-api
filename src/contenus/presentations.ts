/** Présentations éditoriales de Lux Lectio et références institutionnelles. */
export const PRESENTATIONS_MAGISTERE = {
  "vatican-ii": {
    titre: "Comprendre le Concile Vatican II",
    paragraphes: [
      "Jean XXIII a convoqué et ouvert le concile le 11 octobre 1962. Paul VI a poursuivi les travaux et clos le concile le 8 décembre 1965. Des évêques du monde entier y ont délibéré, dont Giovanni Battista Montini, devenu Paul VI, et Karol Wojtyła, futur Jean-Paul II.",
      "Le concile a voulu éclairer la mission pastorale de l’Église et la transmission de l’Évangile. Il a promulgué seize textes : quatre constitutions, neuf décrets et trois déclarations.",
    ],
    sources: ["https://www.vatican.va/content/paul-vi/en/apost_letters/documents/hf_p-vi_apl_19651208_in-spiritu-sancto.html"],
  },
  catechisme: {
    titre: "Comprendre le Catéchisme",
    paragraphes: [
      "Jean-Paul II a promulgué le Catéchisme de l’Église catholique le 11 octobre 1992. Il expose la doctrine catholique en quatre parties : la profession de foi, la célébration du mystère chrétien, la vie dans le Christ et la prière chrétienne.",
    ],
    sources: ["https://www.vatican.va/content/john-paul-ii/en/apost_constitutions/documents/hf_jp-ii_apc_19921011_fidei-depositum.html"],
  },
} as const;
