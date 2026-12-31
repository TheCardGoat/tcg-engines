import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const donaldDuckBuccaneerP3PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Donald Duck",
    version: "Buccaneer",
    text: [
      {
        title: "BOARDING PARTY",
        description:
          "During your turn, whenever this character banishes a character in a challenge, your other characters get +1 {L} this turn.",
      },
    ],
  },
  de: {
    name: "Donald Duck",
    version: "Freibeuter",
    text: [
      {
        title: "Entenkommando",
        description:
          "Jedes Mal, wenn dieser Charakter in deinem Zug durch eine Herausforderung einen anderen Charakter verbannt, erhalten deine anderen Charaktere in diesem Zug +1 {L}.",
      },
    ],
  },
  fr: {
    name: "Donald",
    version: "Boucanier",
    text: [
      {
        title: "À l'abordage!",
        description:
          "Chaque fois que ce personnage en bannit un autre via un défi durant votre tour, vos autres personnages gagnent +1 {L} pour le reste de ce tour.",
      },
    ],
  },
  it: {
    name: "Paperino",
    version: "Bucaniere",
    text: [
      {
        title: "Banda di Arrembaggio",
        description:
          "Durante il tuo turno, ogni volta che questo personaggio esilia un personaggio in una sfida, i tuoi altri personaggi ricevono +1 {L} per questo turno.",
      },
    ],
  },
  es: {
    name: "Pato donald",
    version: "Bucanero",
    text: [
      {
        title: "FIESTA DE EMBARQUE",
        description:
          "Durante tu turno, cada vez que este personaje destierre a un personaje en un desafío, tus otros personajes obtienen +1 {L} este turno.",
      },
    ],
  },
};
