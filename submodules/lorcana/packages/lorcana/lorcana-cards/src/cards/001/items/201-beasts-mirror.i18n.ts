import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const beastsMirrorI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Beast’s Mirror",
    text: [
      {
        title: "Show Me",
        description: "{E}, 3 {I} — If you have no cards in your hand, draw a card.",
      },
    ],
  },
  de: {
    name: "Spiegel des Biests",
    text: [
      {
        title: "Zeig's mir",
        description: "{E}, 3 {I} — Wenn du keine Karten auf der Hand hast, ziehe 1 Karte.",
      },
    ],
  },
  fr: {
    name: "Miroir de la Bête",
    text: [
      {
        title: "Montre-moi",
        description: "{E}, 3 {I} — Si vous n'avez plus de carte en main, piochez une carte.",
      },
    ],
  },
  it: {
    name: "Lo Specchio della Bestia",
    text: [
      {
        title: "Mostrami",
        description: "{E}, 3 {I} — Se non hai carte in mano, pesca una carta.",
      },
    ],
  },
  es: {
    name: "El espejo de la bestia",
    text: [
      {
        title: "Muéstrame",
        description: "{E}, 3 {I} — Si no tienes cartas en tu mano, roba una carta.",
      },
    ],
  },
};
