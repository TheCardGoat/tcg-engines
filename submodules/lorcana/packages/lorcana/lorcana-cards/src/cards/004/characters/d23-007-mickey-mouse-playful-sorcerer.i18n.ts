import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const mickeyMousePlayfulSorcererD23I18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Mickey Mouse",
    version: "Playful Sorcerer",
    text: [
      {
        title: "<Shift> 3",
      },
      {
        title: "<Resist> +1",
      },
      {
        title: "Sweep Away",
        description:
          "When you play this character, deal damage to chosen character equal to the number of Broom characters you have in play.",
      },
    ],
  },
  de: {
    name: "Micky Maus",
    version: "Verspielter Zauberer",
    text: [
      {
        title:
          "<Gestaltwandel> 3 (Du kannst 3 {I} zahlen, um diesen Charakter auf einen deiner Micky-Maus-Charaktere auszuspielen.)",
      },
      {
        title:
          "<Robust> +1 (Reduziere jeglichen Schaden, der diesem Charakter zugefügt wird, um 1.)",
      },
      {
        title: "Wegfegen",
        description:
          "Wenn du diesen Charakter ausspielst, zähle deine Besen im Spiel. Füge einem Charakter deiner Wahl dieselbe Anzahl Schaden zu.",
      },
    ],
  },
  fr: {
    name: "Mickey Mouse",
    version: "Sorcier espiègle",
    text: [
      {
        title:
          "<Alter> 3 (Vous pouvez payer 3 {I} pour jouer ce personnage sur l'un de vos personnages Mickey Mouse.)",
      },
      {
        title: "<Résistance> +1",
      },
      {
        title: "Balayé",
        description:
          "Lorsque vous jouez ce personnage, choisissez un personnage et infligez-lui un nombre de dommages égal au nombre de personnages Balai que vous avez en jeu.",
      },
    ],
  },
  it: {
    name: "Topolino",
    version: "Stregone Giocoso",
    text: [
      {
        title:
          "<Trasformazione> 3 (Puoi pagare 3 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Topolino.)",
      },
      {
        title: "<Resistere> +1",
      },
      {
        title: "Spazzare Via",
        description:
          "Quando giochi questo personaggio, infliggi danno a un personaggio a tua scelta pari al numero di personaggi Scopa che hai in gioco.",
      },
    ],
  },
  es: {
    name: "Ratoncito Mickey",
    version: "Hechicero juguetón",
    text: [
      {
        title: "<Mayús> 3",
      },
      {
        title: "<Resistir> +1",
      },
      {
        title: "Barrer",
        description:
          "Cuando juegues con este personaje, inflige daño al personaje elegido igual a la cantidad de personajes de Escoba que tengas en juego.",
      },
    ],
  },
};
