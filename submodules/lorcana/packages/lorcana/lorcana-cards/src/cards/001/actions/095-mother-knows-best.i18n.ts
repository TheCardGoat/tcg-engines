import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const motherKnowsBestI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Mother Knows Best",
    text: "Return chosen character to their player's hand.",
  },
  de: {
    name: "Mutter weiß mehr",
    text: "Schicke einen Charakter deiner Wahl auf die zugehörige Hand zurück.",
  },
  fr: {
    name: "N'écoute que Moi",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 3 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title: "Choisissez un personnage et renvoyez-le dans la main de son propriétaire.",
      },
    ],
  },
  it: {
    name: "Resta con Me",
    text: [
      {
        title:
          "(Un personaggio con costo 3 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title: "Fai riprendere in mano al suo giocatore un personaggio a tua scelta.",
      },
    ],
  },
  es: {
    name: "La madre sabe mejor",
    text: "Devuelve el personaje elegido a la mano de su jugador.",
  },
};
