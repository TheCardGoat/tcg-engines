import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const letItGoC1ChallengeI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Let It Go",
    text: "Put chosen character into their player's inkwell facedown and exerted.",
  },
  de: {
    name: "Lass jetzt los",
    text: "Lege einen Charakter deiner Wahl verdeckt und erschöpft in den zugehörigen Tintenvorrat.",
  },
  fr: {
    name: "Libérée, Délivrée",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 5 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Choisissez un personnage et placez-le dans la réserve d'encre de son propriétaire, face cachée et épuisé.",
      },
    ],
  },
  it: {
    name: "All'Alba Sorgerò",
    text: [
      {
        title:
          "(Un personaggio con costo 5 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Aggiungi un personaggio a tua scelta al calamaio del suo giocatore, a faccia in giù e impegnato.",
      },
    ],
  },
  es: {
    name: "Déjalo ir",
    text: "Coloca el personaje elegido en el tintero de su jugador boca abajo y ejerce.",
  },
};
