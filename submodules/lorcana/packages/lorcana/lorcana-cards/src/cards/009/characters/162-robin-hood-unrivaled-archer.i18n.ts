import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const robinHoodUnrivaledArcherI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Robin Hood",
    version: "Unrivaled Archer",
    text: [
      {
        title: "FEED THE POOR",
        description:
          "When you play this character, if an opponent has more cards in their hand than you, you may draw a card.",
      },
      {
        title: "GOOD SHOT",
        description:
          "During your turn, this character gains Evasive. (They can challenge characters with Evasive.)",
      },
    ],
  },
  de: {
    name: "Robin Hood",
    version: "Unübertroffener Bogenschütze",
    text: [
      {
        title: "Den Armen helfen",
        description:
          "Wenn du diesen Charakter ausspielst und mindestens eine gegnerische Person mehr Karten auf der Hand hat als du, darfst du 1 Karte ziehen.",
      },
      {
        title: "Guter Schütze",
        description:
          "In deinem Zug erhält dieser Charakter <Wendig>. (Er kann Charaktere mit Wendig herausfordern.)",
      },
    ],
  },
  fr: {
    name: "Robin des Bois",
    version: "Archer sans égal",
    text: [
      {
        title: "Nourrir les pauvres",
        description:
          "Lorsque vous jouez ce personnage, si un adversaire a plus de cartes en main que vous, vous pouvez piocher une carte.",
      },
      {
        title: "Joli tir",
        description:
          "Durant votre tour, ce personnage gagne <Insaisissable>. (Il peut défier des personnages avec Insaisissable.)",
      },
    ],
  },
  it: {
    name: "Robin Hood",
    version: "Arciere Impareggiabile",
    text: [
      {
        title: "Sfamare i Poveri",
        description:
          "Quando giochi questo personaggio, se un avversario ha più carte in mano di te, puoi pescare una carta.",
      },
      {
        title: "Bel Tiro",
        description:
          "Durante il tuo turno, questo personaggio ottiene <Sfuggente>. (Può sfidare altri personaggi con Sfuggente.)",
      },
    ],
  },
  es: {
    name: "Robin Hood",
    version: "Arquero inigualable",
    text: [
      {
        title: "ALIMENTAR A LOS POBRES",
        description:
          "Cuando juegas con este personaje, si un oponente tiene más cartas en su mano que tú, puedes robar una carta.",
      },
      {
        title: "BUEN TIRO",
        description:
          "Durante tu turno, este personaje gana Evasivo. (Pueden desafiar a los personajes con Evasivo).",
      },
    ],
  },
};
