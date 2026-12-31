import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const distractI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Distract",
    text: "Chosen character gets -2 {S} this turn. Draw a card.",
  },
  de: {
    name: "Ablenken",
    text: "Ein Charakter deiner Wahl erhält in diesem Zug -2 {S}. Ziehe 1 Karte.",
  },
  fr: {
    name: "Distraction",
    text: "Choisissez un personnage qui subit -2 {S} pour le reste de ce tour. Piochez une carte.",
  },
  it: {
    name: "Distrarre",
    text: "Un personaggio a tua scelta riceve -2 {S} per questo turno. Pesca una carta.",
  },
  es: {
    name: "Distraer",
    text: "El personaje elegido obtiene -2 {S} este turno. Saca una carta.",
  },
};
