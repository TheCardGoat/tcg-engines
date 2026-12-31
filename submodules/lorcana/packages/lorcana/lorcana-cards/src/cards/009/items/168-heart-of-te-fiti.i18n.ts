import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const heartOfTeFitiI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Heart of Te Fiti",
    text: [
      {
        title: "CREATE LIFE",
        description:
          "{E}, 2 {I} — Put the top card of your deck into your inkwell facedown and exerted.",
      },
    ],
  },
  de: {
    name: "Herz von Te Fiti",
    text: [
      {
        title: "Leben erschaffen",
        description:
          "{E}, 2 {I} — Lege die oberste Karte deines Decks verdeckt und erschöpft in deinen Tintenvorrat.",
      },
    ],
  },
  fr: {
    name: "Le Cœur de Te Fiti",
    text: [
      {
        title: "Engendrer la vie",
        description:
          "{E}, 2 {I} — Placez la carte du dessus de votre pioche dans votre réserve d'encre, face cachée et épuisée.",
      },
    ],
  },
  it: {
    name: "Cuore di Te Fiti",
    text: [
      {
        title: "Creare la Vita",
        description:
          "{E}, 2 {I} — Aggiungi la prima carta del tuo mazzo al tuo calamaio, a faccia in giù e impegnata.",
      },
    ],
  },
  es: {
    name: "En pleno centro de Te Fiti",
    text: [
      {
        title: "CREAR VIDA",
        description:
          "{E}, 2 {I}: coloca la carta superior de tu mazo en tu tintero boca abajo y ejercita.",
      },
    ],
  },
};
