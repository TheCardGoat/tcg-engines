import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const daisyDuckSecretAgentI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Daisy Duck",
    version: "Secret Agent",
    text: [
      {
        title: "THWART",
        description: "Whenever this character quests, each opponent chooses and discards a card.",
      },
    ],
  },
  de: {
    name: "Daisy Duck",
    version: "Geheimagentin",
    text: [
      {
        title: "Sabotieren",
        description:
          "Jedes Mal, wenn dieser Charakter erkundet, wählen alle gegnerischen Mitspielenden je 1 Karte aus ihrer Hand und werfen sie ab.",
      },
    ],
  },
  fr: {
    name: "Daisy",
    version: "Agente secrète",
    text: [
      {
        title: "Déjouer",
        description:
          "Chaque fois que ce personnage est envoyé à l'aventure, chaque adversaire défausse une carte.",
      },
    ],
  },
  it: {
    name: "Paperina",
    version: "Agente Segreto",
    text: [
      {
        title: "Sventare",
        description:
          "Ogni volta che questo personaggio va all'avventura, ogni avversario sceglie e scarta una carta.",
      },
    ],
  },
  es: {
    name: "Pato margarita",
    version: "Agente secreto",
    text: [
      {
        title: "FRUSTRAR",
        description:
          "Cada vez que este personaje realiza una misión, cada oponente elige y descarta una carta.",
      },
    ],
  },
};
