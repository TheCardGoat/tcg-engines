import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const aWholeNewWorldC1ChallengeI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "A Whole New World",
    text: "Each player discards their hand and draws 7 cards.",
  },
  de: {
    name: "Ein Traum Wird Wahr",
    text: "Alle Mitspielenden werfen die Karten aus ihrer Hand ab und ziehen je 7 Karten.",
  },
  fr: {
    name: "CE RÊVE BLEU",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 5 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title: "Chaque joueur défausse sa main et pioche 7 cartes.",
      },
    ],
  },
  it: {
    name: "A Whole New World",
    text: "Each player discards their hand and draws 7 cards.",
  },
  es: {
    name: "Un mundo completamente nuevo",
    text: "Cada jugador descarta su mano y roba 7 cartas.",
  },
};
