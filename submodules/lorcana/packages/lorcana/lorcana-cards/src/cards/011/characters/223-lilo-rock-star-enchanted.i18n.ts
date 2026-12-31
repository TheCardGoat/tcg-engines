import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const liloRockStarEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Lilo",
    version: "Rock Star",
    text: [
      {
        title: "Shift 4 {I}",
      },
      {
        title: "I'LL COUNT YOU IN",
        description:
          "Whenever this character quests, you may play a character with cost 2 or less from your discard for free.",
      },
    ],
  },
  de: {
    name: "Lilo",
    version: "Rockstar",
    text: [
      {
        title:
          "<Gestaltwandel> 4 {I} (Du kannst 4 {I} zahlen, um diesen Charakter auf einen deiner Lilo-Charaktere auszuspielen.)",
      },
      {
        title: "Ich zähle auf dich",
        description:
          "Jedes Mal, wenn dieser Charakter erkundet, darfst du einen Charakter von deinem Ablagestapel, der 2 oder weniger kostet, kostenlos ausspielen.",
      },
    ],
  },
  fr: {
    name: "Lilo",
    version: "Rock Star",
    text: [
      {
        title:
          "<Alter> 4 {I} (Vous pouvez payer 4 {I} pour jouer ce personnage sur l'un de vos personnages Lilo.)",
      },
      {
        title: "Je te compte parmi nous",
        description:
          "Chaque fois que ce personnage est envoyé à l'aventure, vous pouvez jouer gratuitement un personnage coûtant 2 ou moins de votre défausse.",
      },
    ],
  },
  it: {
    name: "Lilo",
    version: "Rock Star",
    text: [
      {
        title:
          "<Trasformazione> 4 {I} (Puoi pagare 4 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Lilo.)",
      },
      {
        title: "Ti Conto",
        description:
          "Ogni volta che questo personaggio va all'avventura, puoi giocare un personaggio con costo 2 o inferiore dai tuoi scarti, gratis.",
      },
    ],
  },
  es: {
    name: "Lilo",
    version: "Estrella de rock",
    text: [
      {
        title: "Cambio 4 {I}",
      },
      {
        title: "TE CONTARÉ",
        description:
          "Siempre que este personaje realice una misión, puedes jugar con un personaje con un coste de 2 o menos de tu descarte de forma gratuita.",
      },
    ],
  },
};
