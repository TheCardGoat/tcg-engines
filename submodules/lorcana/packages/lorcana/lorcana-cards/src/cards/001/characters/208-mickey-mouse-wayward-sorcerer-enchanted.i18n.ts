import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const mickeyMouseWaywardSorcererEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Mickey Mouse",
    version: "Wayward Sorcerer",
    text: [
      {
        title: "ANIMATE BROOM",
        description: "You pay 1 {I} less to play Broom characters.",
      },
      {
        title: "CEASELESS WORKER",
        description:
          "Whenever one of your Broom characters is banished in a challenge, you may return that card to your hand.",
      },
    ],
  },
  de: {
    name: "Micky Maus",
    version: "Eigenwilliger Zauberer",
    text: [
      {
        title: "Lebendige Besen",
        description: "Du zahlst 1 {I} weniger, um Besen auszuspielen.",
      },
      {
        title: "Unermüdliche Arbeiter",
        description:
          "Jedes Mal, wenn einer deiner Besen durch eine Herausforderung verbannt wird, darfst du jene Karte zurück auf deine Hand nehmen.",
      },
    ],
  },
  fr: {
    name: "MICKEY MOUSE",
    version: "Sorcier renégat",
    text: [
      {
        title: "ANIMER LES BALAIS",
        description: "Les personnages Balai vous coûtent 1 {I} de moins à jouer.",
      },
      {
        title: "TRAVAILLEUR INFATIGABLE",
        description:
          "Si l'un de vos personnages Balai est banni via un défi, vous pouvez le reprendre en main.",
      },
    ],
  },
  it: {
    name: "Topolino",
    version: "Stregone Caparbio",
    text: [
      {
        title: "Animare le Scope",
        description: "Paga 1 {I} in meno per giocare i personaggi Scopa.",
      },
      {
        title: "Lavoratore Instancabile",
        description:
          "Ogni volta che un tuo personaggio Scopa viene esiliato in una sfida, puoi riprendere in mano quella carta.",
      },
    ],
  },
  es: {
    name: "Ratoncito Mickey",
    version: "Hechicero descarriado",
    text: [
      {
        title: "ESCOBA ANIMADA",
        description: "Pagas 1 {I} menos para jugar con los personajes de Broom.",
      },
      {
        title: "TRABAJADOR INCESABLE",
        description:
          "Siempre que uno de tus personajes de Escoba sea desterrado en un desafío, puedes devolver esa carta a tu mano.",
      },
    ],
  },
};
