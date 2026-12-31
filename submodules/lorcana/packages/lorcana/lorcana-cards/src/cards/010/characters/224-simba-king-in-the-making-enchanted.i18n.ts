import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const simbaKingInTheMakingEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Simba",
    version: "King in the Making",
    text: [
      {
        title: "Boost 3 {I}",
      },
      {
        title: "TIMELY ALLIANCE",
        description:
          "Whenever you put a card under this character, you may reveal the top card of your deck. If it's a character card, you may play that character for free and they enter play exerted. Otherwise, put it on the bottom of your deck.",
      },
    ],
  },
  de: {
    name: "Simba",
    version: "Auf dem Weg zum König",
    text: [
      {
        title:
          "<Stärken> 3 {I} (Einmal während deines Zuges darfst du 3 {I} bezahlen, um die oberste Karte deines Decks verdeckt unter diesen Charakter zu legen.)",
      },
      {
        title: "Rechtzeitiges Bündnis",
        description:
          "Jedes Mal, wenn du eine Karte unter diesen Charakter legst, darfst du die oberste Karte deines Decks aufdecken. Falls sie eine Charakterkarte ist, darfst du sie kostenlos und erschöpft ausspielen. Falls nicht, lege sie unter dein Deck.",
      },
    ],
  },
  fr: {
    name: "Simba",
    version: "Roi en devenir",
    text: [
      {
        title:
          "<Boost> 3 {I} (Une fois durant votre tour, vous pouvez payer 3 {I} pour placer la carte du dessus de votre pioche sous cette carte, face cachée.)",
      },
      {
        title: "Alliance opportune",
        description:
          "Chaque fois que vous placez une carte sous ce personnage, vous pouvez révéler la carte du dessus de votre pioche. S'il s'agit d'une carte Personnage, vous pouvez la jouer gratuitement, épuisée. Sinon, placez-la sous votre pioche.",
      },
    ],
  },
  it: {
    name: "Simba",
    version: "Futuro Re",
    text: [
      {
        title:
          "<Potenziamento> 3 {I} (Una volta durante il tuo turno, puoi pagare 3 {I} per mettere la prima carta del tuo mazzo a faccia in giù sotto a questo personaggio.)",
      },
      {
        title: "Alleanza Tempestiva",
        description:
          "Ogni volta che metti una carta sotto a questo personaggio, puoi rivelare la prima carta del tuo mazzo. Se è una carta personaggio, puoi giocare quel personaggio gratis ed entra in gioco impegnato. Altrimenti, mettila in fondo al tuo mazzo.",
      },
    ],
  },
  es: {
    name: "Simba",
    version: "Rey en ciernes",
    text: [
      {
        title: "Impulsar 3 {I}",
      },
      {
        title: "ALIANZA OPORTUNA",
        description:
          "Siempre que coloques una carta debajo de este personaje, puedes revelar la carta superior de tu mazo. Si es una carta de personaje, puedes jugar con ese personaje de forma gratuita y entrará en juego ejercido. De lo contrario, colóquelo en el fondo de su plataforma.",
      },
    ],
  },
};
