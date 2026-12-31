import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const flashRecordsSpecialistI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Flash",
    version: "Records Specialist",
    text: [
      {
        title: "HOLD... YOUR HORSES",
        description: "This character enters play exerted.",
      },
      {
        title: "DEEP RESEARCH",
        description:
          "Whenever this character quests, you may give chosen Detective character +2 {S} this turn.",
      },
    ],
  },
  de: {
    name: "Flash",
    version: "Spezialist für Aktenführung",
    text: [
      {
        title: "Immer mit der... Ruhe",
        description: "Dieser Charakter kommt erschöpft ins Spiel.",
      },
      {
        title: "Intensive Forschung",
        description:
          "Jedes Mal, wenn dieser Charakter erkundet, darfst du einem Detektiv deiner Wahl in diesem Zug +2 {S} geben.",
      },
    ],
  },
  fr: {
    name: "Flash",
    version: "Spécialiste des archives",
    text: [
      {
        title: "Une... petite... minute...",
        description: "Ce personnage entre en jeu épuisé.",
      },
      {
        title: "Recherche approfondie",
        description:
          "Chaque fois que ce personnage est envoyé à l'aventure, vous pouvez choisir un personnage Détective qui gagne +2 {S} pour le reste de ce tour.",
      },
    ],
  },
  it: {
    name: "Flash",
    version: "Specialista degli Archivi",
    text: [
      {
        title: "Aspetta... Un Attimo",
        description: "Questo personaggio entra in gioco impegnato.",
      },
      {
        title: "Ricerca Approfondita",
        description:
          "Ogni volta che questo personaggio va all'avventura, puoi dare +2 {S} a un personaggio Detective a tua scelta per questo turno.",
      },
    ],
  },
  es: {
    name: "Destello",
    version: "Especialista en registros",
    text: [
      {
        title: "SOSTENER...",
      },
      {
        title: "TUS CABALLOS",
        description: "Este personaje entra en juego ejercido.",
      },
      {
        title: "INVESTIGACIÓN PROFUNDA",
        description:
          "Siempre que este personaje realice una misión, puedes darle al personaje detective elegido +2 {S} este turno.",
      },
    ],
  },
};
