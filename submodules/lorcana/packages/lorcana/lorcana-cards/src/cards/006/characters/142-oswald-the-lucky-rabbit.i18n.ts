import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const oswaldTheLuckyRabbitI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Oswald",
    version: "The Lucky Rabbit",
    text: [
      {
        title: "FAVORABLE CHANCE",
        description:
          "During your turn, whenever a card is put into your inkwell, you may reveal the top card of your deck. If it's an item card, you may play that item for free and it enters play exerted. Otherwise, put it on the bottom of your deck.",
      },
    ],
  },
  de: {
    name: "Oswald",
    version: "Der lustige Hase",
    text: [
      {
        title: "Günstige Gelegenheit",
        description:
          "Jedes Mal während deines Zuges, wenn eine Karte in deinen Tintenvorrat gelegt wird, darfst du die oberste Karte deines Decks aufdecken. Falls sie eine Gegenstandskarte ist, darfst du sie kostenlos und erschöpft ausspielen. Falls nicht, lege sie unter dein Deck.",
      },
    ],
  },
  fr: {
    name: "Oswald",
    version: "Le Lapin Chanceux",
    text: [
      {
        title: "Bonne fortune",
        description:
          "Durant votre tour, chaque fois qu'une carte est placée dans votre réserve d'encre, vous pouvez révéler la carte du dessus de votre pioche. Si c'est un objet, vous pouvez le jouer gratuitement et il entre en jeu épuisé. Sinon, placez la carte sous votre pioche.",
      },
    ],
  },
  it: {
    name: "Oswald",
    version: "Il Coniglio Fortunato",
    text: [
      {
        title: "Occasione Favorevole",
        description:
          "Durante il tuo turno, ogni volta che una carta viene aggiunta al tuo calamaio, puoi rivelare la prima carta del tuo mazzo. Se è una carta oggetto, puoi giocare quell'oggetto gratis e questo entra in gioco impegnato. Altrimenti, mettila in fondo al tuo mazzo.",
      },
    ],
  },
  es: {
    name: "Osvaldo",
    version: "El conejo afortunado",
    text: [
      {
        title: "OPORTUNIDAD FAVORABLE",
        description:
          "Durante tu turno, cada vez que se pone una carta en tu tintero, puedes revelar la carta superior de tu mazo. Si es una carta de objeto, puedes jugar ese objeto gratis y entra en juego ejercido. De lo contrario, colóquelo en el fondo de su plataforma.",
      },
    ],
  },
};
