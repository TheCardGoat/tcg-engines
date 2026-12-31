import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const theQueenWickedAndVainI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "The Queen",
    version: "Wicked and Vain",
    text: [
      {
        title: "I SUMMON THEE",
        description: "{E} — Draw a card.",
      },
    ],
  },
  de: {
    name: "Die Königin",
    version: "Boshaft und eitel",
    text: [
      {
        title: "Höre mich!",
        description: "{E} — Ziehe 1 Karte.",
      },
    ],
  },
  fr: {
    name: "La Reine",
    version: "Vaniteuse et malfaisante",
    text: [
      {
        title: "Je te l'ordonne",
        description: "{E} — Piochez une carte.",
      },
    ],
  },
  it: {
    name: "Regina",
    version: "Crudele e Vanitosa",
    text: [
      {
        title: "Io Ti Chiamo",
        description: "{E} — Pesca una carta.",
      },
    ],
  },
  es: {
    name: "La reina",
    version: "Malvado y vanidoso",
    text: [
      {
        title: "YO TE CONVOCO",
        description: "{E}: roba una carta.",
      },
    ],
  },
};
