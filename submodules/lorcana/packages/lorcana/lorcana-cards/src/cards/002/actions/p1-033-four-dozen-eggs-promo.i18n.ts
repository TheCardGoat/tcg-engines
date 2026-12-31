import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const fourDozenEggsP1PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Four Dozen Eggs",
    text: "Your characters gain Resist +2 until the start of your next turn.",
  },
  de: {
    name: "Vier Dutzend Eier",
    text: "Deine Charaktere erhalten bis zu Beginn deines nächsten Zuges <Robust> +2. (Reduziere jeglichen Schaden, der den Charakteren zugefügt wird, um 2.)",
  },
  fr: {
    name: "Quatre douzaines d'œufs",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 4 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title: "Vos personnages gagnent <Résistance> +2 jusqu'au début de votre prochain tour.",
      },
    ],
  },
  it: {
    name: "Quattro Dozzine di Uova",
    text: [
      {
        title:
          "(Un personaggio con costo 4 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title: "I tuoi personaggi ottengono <Resistere> +2 fino all'inizio del tuo prossimo turno.",
      },
    ],
  },
  es: {
    name: "Cuatro docenas de huevos",
    text: "Tus personajes obtienen Resistencia +2 hasta el comienzo de tu siguiente turno.",
  },
};
