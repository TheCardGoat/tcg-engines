import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const pongoDeterminedFatherEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Pongo",
    version: "Determined Father",
    text: [
      {
        title: "TWILIGHT BARK",
        description:
          "Once during your turn, you may pay 2 {I} to reveal the top card of your deck. If it's a character card, put it into your hand. Otherwise, put it on the bottom of your deck.",
      },
    ],
  },
  de: {
    name: "Pongo",
    version: "Entschlossener Vater",
    text: [
      {
        title: "Dämmerungsbellen",
        description:
          "Einmal während deines Zuges darfst du 2 {I} bezahlen, um die oberste Karte deines Decks aufzudecken. Falls sie eine Charakterkarte ist, nimm sie auf deine Hand. Falls nicht, lege sie unter dein Deck.",
      },
    ],
  },
  fr: {
    name: "Pongo",
    version: "Père persévérant",
    text: [
      {
        title: "Aboiement du soir",
        description:
          "Une fois durant votre tour, vous pouvez payer 2 {I} pour révéler la carte du dessus de votre pioche. S'il s'agit d'une carte Personnage, ajoutez-la à votre main. Sinon, remettez-la sous votre pioche.",
      },
    ],
  },
  it: {
    name: "Pongo",
    version: "Padre Determinato",
  },
  es: {
    name: "Pongo",
    version: "Padre decidido",
    text: [
      {
        title: "CORTEZA CREPÚSCULO",
        description:
          "Una vez durante tu turno, puedes pagar 2 {I} para revelar la carta superior de tu mazo. Si es una carta de personaje, ponla en tu mano. De lo contrario, colóquelo en el fondo de su plataforma.",
      },
    ],
  },
};
