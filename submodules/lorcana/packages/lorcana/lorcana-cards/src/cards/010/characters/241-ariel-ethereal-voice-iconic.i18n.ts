import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const arielEtherealVoiceIconicI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Ariel",
    version: "Ethereal Voice",
    text: [
      {
        title: "Boost 1 {I}",
      },
      {
        title: "COMMAND PERFORMANCE",
        description:
          "Once during your turn, whenever you play a song, if there's a card under this character, you may draw a card.",
      },
    ],
  },
  de: {
    name: "Arielle",
    version: "Ätherische Stimme",
    text: [
      {
        title:
          "<Stärken> 1 {I} (Einmal während deines Zuges darfst du 1 {I} bezahlen, um die oberste Karte deines Decks verdeckt unter diesen Charakter zu legen.)",
      },
      {
        title: "Anordnung zum Auftritt",
        description:
          "Einmal während deines Zuges, wenn du ein Lied ausspielst und falls dieser Charakter mindestens eine Karte unter sich hat, darfst du 1 Karte ziehen.",
      },
    ],
  },
  fr: {
    name: "Ariel",
    version: "Voix éthérée",
    text: [
      {
        title:
          "<Boost >1 {I} (Une fois durant votre tour, vous pouvez payer 1 {I} pour placer la carte du dessus de votre pioche sous cette carte, face cachée.)",
      },
      {
        title: "Commande spéciale",
        description:
          "Une fois durant votre tour, lorsque vous jouez une chanson, s'il y a une carte sous ce personnage, vous pouvez piocher une carte.",
      },
    ],
  },
  it: {
    name: "Ariel",
    version: "Voce Eterea",
    text: [
      {
        title:
          "<Potenziamento> 1 {I} (Una volta durante il tuo turno, puoi pagare 1 {I} per mettere la prima carta del tuo mazzo a faccia in giù sotto a questo personaggio.)",
      },
      {
        title: "Richiesta di Esibizione",
        description:
          "Una volta durante il tuo turno, ogni volta che giochi una canzone, se c'è una carta sotto a questo personaggio, puoi pescare una carta.",
      },
    ],
  },
  es: {
    name: "Ariel",
    version: "Voz etérea",
    text: [
      {
        title: "Impulsar 1 {I}",
      },
      {
        title: "RENDIMIENTO DEL COMANDO",
        description:
          "Una vez durante tu turno, cada vez que toques una canción, si hay una carta debajo de este personaje, puedes robar una carta.",
      },
    ],
  },
};
