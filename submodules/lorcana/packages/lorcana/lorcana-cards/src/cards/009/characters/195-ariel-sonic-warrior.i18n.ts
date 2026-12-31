import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const arielSonicWarriorI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Ariel",
    version: "Sonic Warrior",
    text: [
      {
        title: "Shift 4 {I}",
      },
      {
        title: "AMPLIFIED VOICE",
        description:
          "Whenever you play a song, you may pay 2 {I} to deal 3 damage to chosen character.",
      },
    ],
  },
  de: {
    name: "Arielle",
    version: "Schall-Kriegerin",
    text: [
      {
        title:
          "<Gestaltwandel> 4 {I} (Du kannst 4 {I} zahlen, um diesen Charakter auf einen deiner Arielle-Charaktere auszuspielen.)",
      },
      {
        title: "Verstärkte Stimme",
        description:
          "Jedes Mal, wenn du ein Lied ausspielst, darfst du 2 {I} bezahlen, um einem Charakter deiner Wahl 3 Schaden zuzufügen.",
      },
    ],
  },
  fr: {
    name: "Ariel",
    version: "Guerrière sonique",
    text: [
      {
        title:
          "<Alter> 4 {I} (Vous pouvez payer 4 {I} pour jouer ce personnage sur l'un de vos personnages Ariel.)",
      },
      {
        title: "Voix amplifiée",
        description:
          "Chaque fois que vous jouez une chanson, vous pouvez payer 2 {I} pour choisir un personnage et lui infliger 3 dommages.",
      },
    ],
  },
  it: {
    name: "Ariel",
    version: "Guerriera Sonica",
    text: [
      {
        title:
          "<Trasformazione> 4 {I} (Puoi pagare 4 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Ariel.)",
      },
      {
        title: "Voce Amplificata",
        description:
          "Ogni volta che giochi una canzone, puoi pagare 2 {I} per infliggere 3 danni a un personaggio a tua scelta.",
      },
    ],
  },
  es: {
    name: "Ariel",
    version: "Guerrero sónico",
    text: [
      {
        title: "Cambio 4 {I}",
      },
      {
        title: "VOZ AMPLIFICADA",
        description:
          "Cada vez que reproduces una canción, puedes pagar 2 {I} para causar 3 daños al personaje elegido.",
      },
    ],
  },
};
