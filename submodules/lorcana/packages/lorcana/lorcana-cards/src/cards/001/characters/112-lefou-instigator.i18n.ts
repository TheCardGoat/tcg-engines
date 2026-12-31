import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const lefouInstigatorI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "LeFou",
    version: "Instigator",
    text: [
      {
        title: "FAN THE FLAMES",
        description:
          "When you play this character, ready chosen character. They can't quest for the rest of this turn.",
      },
    ],
  },
  de: {
    name: "Le Fou",
    version: "Anstifter",
    text: [
      {
        title: "Entfacht das Feuer!",
        description:
          "Wenn du diesen Charakter ausspielst, mache einen Charakter deiner Wahl bereit. Er kann in diesem Zug nicht mehr erkunden.",
      },
    ],
  },
  fr: {
    name: "Le Fou",
    version: "Agitateur de foule",
    text: [
      {
        title: "Attiser les flammes",
        description:
          "Lorsque vous jouez ce personnage, choisissez un personnage et redressez-le. Il ne peut pas être envoyé à l'aventure pour le reste de ce tour.",
      },
    ],
  },
  it: {
    name: "Le Tont",
    version: "Sobillatore",
    text: [
      {
        title: "Soffiare sul Fuoco",
        description:
          "Quando giochi questo personaggio, prepara un personaggio a tua scelta. Non può andare all'avventura per il resto di questo turno.",
      },
    ],
  },
  es: {
    name: "Lefou",
    version: "Instigador",
    text: [
      {
        title: "VENTILAR LAS LLAMAS",
        description:
          "Cuando juegues con este personaje, tendrás listo el personaje elegido. No pueden realizar misiones durante el resto de este turno.",
      },
    ],
  },
};
