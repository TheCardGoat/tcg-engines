import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const rayaHeadstrongI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Raya",
    version: "Headstrong",
    text: [
      {
        title: "NOTE TO SELF, DON'T DIE",
        description:
          "During your turn, whenever this character banishes another character in a challenge, you may ready this character. If you do, she can't quest for the rest of this turn.",
      },
    ],
  },
  de: {
    name: "Raya",
    version: "Eigensinnig",
    text: [
      {
        title: "Das Allerwichtigste: Nicht sterben",
        description:
          "Jedes Mal, wenn dieser Charakter in deinem Zug durch eine Herausforderung einen anderen Charakter verbannt, darfst du ihn bereit machen. Wenn du dies tust, kann er in diesem Zug nicht mehr erkunden.",
      },
    ],
  },
  fr: {
    name: "Raya",
    version: "Obstinée",
    text: [
      {
        title: "Objectif: ne pas mourir",
        description:
          "Durant votre tour, chaque fois que ce personnage en bannit un autre via un défi, vous pouvez le redresser. Si vous le faites, il ne peut pas être envoyé à l'aventure pour le reste de ce tour.",
      },
    ],
  },
  it: {
    name: "Raya",
    version: "Caparbia",
    text: [
      {
        title: "Promemoria: Non Morire",
        description:
          "Durante il tuo turno, ogni volta che questo personaggio esilia un altro personaggio in una sfida, puoi preparare questo personaggio. Se lo fai, non può andare all'avventura per il resto di questo turno.",
      },
    ],
  },
  es: {
    name: "Raya",
    version: "Voluntarioso",
    text: [
      {
        title: "NOTA PARA MISMO, NO MUERAS",
        description:
          "Durante tu turno, cada vez que este personaje destierre a otro personaje en un desafío, puedes prepararlo. Si lo haces, ella no podrá realizar misiones por el resto de este turno.",
      },
    ],
  },
};
