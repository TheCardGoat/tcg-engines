import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const oneJumpAheadI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "One Jump Ahead",
    text: "Put the top card of your deck into your inkwell facedown and exerted.",
  },
  de: {
    name: "Schnell weg!",
    text: "Lege die oberste Karte deines Decks verdeckt und erschöpft in deinen Tintenvorrat.",
  },
  fr: {
    name: "Je Vole",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 2 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Placez la carte du dessus de votre pioche dans votre réserve d'encre, face cachée et épuisée.",
      },
    ],
  },
  it: {
    name: "Sono un Vero Ladro Io",
    text: [
      {
        title:
          "(Un personaggio con costo 2 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Aggiungi la prima carta del tuo mazzo al tuo calamaio, a faccia in giù e impegnata.",
      },
    ],
  },
  es: {
    name: "Un salto adelante",
    text: "Coloque la carta superior de su mazo en su tintero boca abajo y ejerza.",
  },
};
