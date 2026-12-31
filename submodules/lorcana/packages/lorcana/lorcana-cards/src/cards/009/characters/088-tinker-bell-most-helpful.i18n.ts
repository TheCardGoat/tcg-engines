import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const tinkerBellMostHelpfulI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Tinker Bell",
    version: "Most Helpful",
    text: [
      {
        title: "Evasive",
      },
      {
        title: "PIXIE DUST",
        description: "When you play this character, chosen character gains Evasive this turn.",
      },
    ],
  },
  de: {
    name: "Naseweis",
    version: "Stets hilfsbereit",
    text: [
      {
        title: "<Wendig>",
      },
      {
        title: "Feenglanz",
        description:
          "Wenn du diesen Charakter ausspielst, erhält ein Charakter deiner Wahl in diesem Zug <Wendig>.",
      },
    ],
  },
  fr: {
    name: "La Fée Clochette",
    version: "La plus serviable",
    text: [
      {
        title: "<Insaisissable>",
      },
      {
        title: "Poussière de fée",
        description:
          "Lorsque vous jouez ce personnage, choisissez un personnage qui gagne <Insaisissable> pour le reste de ce tour.",
      },
    ],
  },
  it: {
    name: "Trilli",
    version: "Aiutante Preziosa",
    text: [
      {
        title: "<Sfuggente>",
      },
      {
        title: "Polvere di Fata",
        description:
          "Quando giochi questo personaggio, un personaggio a tua scelta ottiene <Sfuggente> per questo turno.",
      },
    ],
  },
  es: {
    name: "Campanita",
    version: "Más útil",
    text: [
      {
        title: "Evasivo",
      },
      {
        title: "POLVO DE PIXIE",
        description:
          "Cuando juegas con este personaje, el personaje elegido gana Evasivo este turno.",
      },
    ],
  },
};
