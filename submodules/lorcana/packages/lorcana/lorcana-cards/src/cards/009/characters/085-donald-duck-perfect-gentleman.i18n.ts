import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const donaldDuckPerfectGentlemanI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Donald Duck",
    version: "Perfect Gentleman",
    text: [
      {
        title: "Shift 3 {I}",
      },
      {
        title: "ALLOW ME",
        description: "At the start of your turn, each player may draw a card.",
      },
    ],
  },
  de: {
    name: "Donald Duck",
    version: "Perfekter Gentleman",
    text: [
      {
        title:
          "<Gestaltwandel> 3 {I} (Du kannst 3 {I} zahlen, um diesen Charakter auf einen deiner Donald-Duck-Charaktere auszuspielen.)",
      },
      {
        title: "Gestatten?",
        description:
          "Jedes Mal zu Beginn deines Zuges dürfen alle Mitspielenden (auch du) je 1 Karte ziehen.",
      },
    ],
  },
  fr: {
    name: "Donald",
    version: "Parfait gentleman",
    text: [
      {
        title:
          "<Alter> 3 {I} (Vous pouvez payer 3 {I} pour jouer ce personnage sur l'un de vos personnages Donald.)",
      },
      {
        title: "Permettez-moi",
        description: "Au début de votre tour, chaque joueur peut piocher une carte.",
      },
    ],
  },
  it: {
    name: "Paperino",
    version: "Perfetto Gentiluomo",
    text: [
      {
        title:
          "<Trasformazione> 3 {I} (Puoi pagare 3 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Paperino.)",
      },
      {
        title: "Mi Permetta",
        description: "All'inizio del tuo turno, ogni giocatore può pescare una carta.",
      },
    ],
  },
  es: {
    name: "Pato donald",
    version: "Caballero perfecto",
    text: [
      {
        title: "Shift 3 {I}",
      },
      {
        title: "PERMÍTAME",
        description: "Al comienzo de tu turno, cada jugador puede robar una carta.",
      },
    ],
  },
};
