import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const donaldDuckMusketeerP1PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Donald Duck",
    version: "Musketeer",
    text: [
      {
        title: "Bodyguard",
      },
      {
        title: "STAY ALERT!",
        description:
          "During your turn, your Musketeer characters gain Evasive. (They can challenge characters with Evasive.)",
      },
    ],
  },
  de: {
    name: "Donald Duck",
    version: "Musketier",
    text: [
      {
        title:
          "<Beschützen> (Du darfst diesen Charakter erschöpft ausspielen. Gegnerische Charaktere müssen beim Herausfordern deiner Charaktere zuerst deine Charaktere mit Beschützen wählen, wenn möglich.)",
      },
      {
        title: "Bleib auf der Hut!",
        description:
          "Deine Musketiere erhalten in deinem Zug Wendig. (Sie können Charaktere mit Wendig herausfordern.)",
      },
    ],
  },
  fr: {
    name: "DONALD",
    version: "Mousquetaire",
    text: [
      {
        title:
          "<Rempart> (Ce personnage peut entrer en jeu épuisé. Lorsqu'il vous défie, un personnage adverse doit, si possible, choisir l'un de vos personnages avec Rempart.)",
      },
      {
        title: "RESTEZ SUR VOS GARDES!",
        description:
          "Durant votre tour, vos personnages Mousquetaires gagnent Insaisissable. (Ils peuvent défier les personnages avec Insaisissable.)",
      },
    ],
  },
  it: {
    name: "Donald Duck",
    version: "Musketeer",
    text: [
      {
        title:
          "<Bodyguard> (This character may enter play exerted. An opposing character who challenges one of your characters must choose one with Bodyguard if able.)",
      },
      {
        title: "Stay Alert!",
        description:
          "During your turn, your Musketeer characters gain <Evasive>. (They can challenge characters with Evasive.)",
      },
    ],
  },
  es: {
    name: "Pato donald",
    version: "Mosquetero",
    text: [
      {
        title: "Guardaespaldas",
      },
      {
        title: "¡MANTÉNGASE ALERTA!",
        description:
          "Durante tu turno, tus personajes Mosqueteros obtienen Evasión. (Pueden desafiar a los personajes con Evasivo).",
      },
    ],
  },
};
