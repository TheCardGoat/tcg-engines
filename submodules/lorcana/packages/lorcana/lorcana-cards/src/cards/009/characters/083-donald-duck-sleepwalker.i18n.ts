import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const donaldDuckSleepwalkerI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Donald Duck",
    version: "Sleepwalker",
    text: [
      {
        title: "STARTLED AWAKE",
        description: "Whenever you play an action, this character gets +2 {S} this turn.",
      },
    ],
  },
  de: {
    name: "Donald Duck",
    version: "Schlafwandler",
    text: [
      {
        title: "Aufschrecken",
        description:
          "Jedes Mal, wenn du eine Aktion ausspielst, erhält dieser Charakter in diesem Zug +2 {S}.",
      },
    ],
  },
  fr: {
    name: "Donald",
    version: "Somnambule",
    text: [
      {
        title: "Réveil en sursaut",
        description:
          "Chaque fois que vous jouez une action, ce personnage gagne +2 {S} pour le reste de ce tour.",
      },
    ],
  },
  it: {
    name: "Paperino",
    version: "Sonnambulo",
    text: [
      {
        title: "Svegliato Bruscamente",
        description:
          "Ogni volta che giochi un'azione, questo personaggio riceve +2 {S} per questo turno.",
      },
    ],
  },
  es: {
    name: "Pato donald",
    version: "Sonámbulo",
    text: [
      {
        title: "SORMADO DESPIERTO",
        description: "Cada vez que juegas una acción, este personaje obtiene +2 {S} este turno.",
      },
    ],
  },
};
