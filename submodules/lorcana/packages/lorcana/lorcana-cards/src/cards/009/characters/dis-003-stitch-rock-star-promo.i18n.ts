import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const stitchRockStarDISPromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Stitch",
    version: "Rock Star",
    text: [
      {
        title: "Shift 4 {I}",
      },
      {
        title: "ADORING FANS",
        description:
          "Whenever you play a character with cost 2 or less, you may exert them to draw a card.",
      },
    ],
  },
  de: {
    name: "Stitch",
    version: "Rockstar",
    text: [
      {
        title:
          "<Gestaltwandel> 4 {I} (Du kannst 4 {I} zahlen, um diesen Charakter auf einen deiner Stitch-Charaktere auszuspielen.)",
      },
      {
        title: "Begeisterte Fans",
        description:
          "Jedes Mal, wenn du einen Charakter ausspielst, der 2 oder weniger kostet, darfst du jenen erschöpfen, um 1 Karte zu ziehen.",
      },
    ],
  },
  fr: {
    name: "Stitch",
    version: "Rock star",
    text: [
      {
        title:
          "<Alter> 4 {I} (Vous pouvez payer 4 {I} pour jouer ce personnage sur l'un de vos personnages Stitch.)",
      },
      {
        title: "Fans déchaînés",
        description:
          "Chaque fois que vous jouez un personnage coûtant 2 ou moins, vous pouvez l'épuiser pour piocher une carte.",
      },
    ],
  },
  it: {
    name: "Stitch",
    version: "Rock Star",
    text: [
      {
        title:
          "<Trasformazione> 4 {I} (Puoi pagare 4 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Stitch.)",
      },
      {
        title: "Fan Adoranti",
        description:
          "Ogni volta che giochi un personaggio con costo 2 o inferiore, puoi impegnarlo per pescare una carta.",
      },
    ],
  },
  es: {
    name: "Puntada",
    version: "Estrella de rock",
    text: [
      {
        title: "Cambio 4 {I}",
      },
      {
        title: "ADORANDO A LOS FANS",
        description:
          "Siempre que juegues con un personaje con coste 2 o menos, puedes obligarlo a robar una carta.",
      },
    ],
  },
};
