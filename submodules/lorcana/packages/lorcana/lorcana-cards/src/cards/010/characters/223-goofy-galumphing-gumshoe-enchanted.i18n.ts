import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const goofyGalumphingGumshoeEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Goofy",
    version: "Galumphing Gumshoe",
    text: [
      {
        title: "Shift 5 {I}",
      },
      {
        title: "HOT PURSUIT",
        description:
          "When you play this character and whenever he quests, each opposing character gets -1 {S} until the start of your next turn.",
      },
    ],
  },
  de: {
    name: "Goofy",
    version: "Stolzierender Schnüffler",
    text: [
      {
        title:
          "<Gestaltwandel> 5 {I} (Du kannst 5 {I} zahlen, um diesen Charakter auf einen deiner Goofy-Charaktere auszuspielen.)",
      },
      {
        title: "Hitzige Verfolgungsjagd",
        description:
          "Wenn du diesen Charakter ausspielst und jedes Mal, wenn er erkundet, gib allen gegnerischen Charakteren bis zu Beginn deines nächsten Zuges -1 {S}.",
      },
    ],
  },
  fr: {
    name: "Dingo",
    version: "Détective pas très privé",
    text: [
      {
        title:
          "<Alter> 5 {I} (Vous pouvez payer 5 {I} pour jouer ce personnage sur l'un de vos personnages nommé Dingo.)",
      },
      {
        title: "Poursuite effrénée",
        description:
          "Lorsque vous jouez ce personnage et chaque fois qu'il est envoyé à l'aventure, chaque personnage adverse subit -1 {S} jusqu'au début de votre prochain tour.",
      },
    ],
  },
  it: {
    name: "Pippo",
    version: "Investigatore Goffo",
    text: [
      {
        title:
          "<Trasformazione> 5 {I} (Puoi pagare 5 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Pippo.)",
      },
      {
        title: "Inseguimento Serrato",
        description:
          "Quando giochi questo personaggio e ogni volta che va all'avventura, ogni personaggio avversario riceve -1 {S} fino all'inizio del tuo prossimo turno.",
      },
    ],
  },
  es: {
    name: "Mentecato",
    version: "Zapato de goma galopante",
    text: [
      {
        title: "Cambio 5 {I}",
      },
      {
        title: "BÚSQUEDA CALIENTE",
        description:
          "Cuando juegas con este personaje y cada vez que realiza misiones, cada personaje contrario obtiene -1 {S} hasta el comienzo de tu siguiente turno.",
      },
    ],
  },
};
