import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const goofyMusketeerP1PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Goofy",
    version: "Musketeer",
    text: [
      {
        title: "Bodyguard",
      },
      {
        title: "AND TWO FOR TEA!",
        description:
          "When you play this character, you may remove up to 2 damage from each of your Musketeer characters.",
      },
    ],
  },
  de: {
    name: "Goofy",
    version: "Musketier",
    text: [
      {
        title:
          "<Beschützen> (Du darfst diesen Charakter erschöpft ausspielen. Gegnerische Charaktere müssen beim Herausfordern deiner Charaktere zuerst deine Charaktere mit Beschützen wählen, wenn möglich.)",
      },
      {
        title: "Und Zwei im Duett!",
        description:
          "Wenn du diesen Charakter ausspielst, darfst du bis zu 2 Schaden von jedem deiner Musketiere entfernen.",
      },
    ],
  },
  fr: {
    name: "DINGO",
    version: "Mousquetaire",
    text: [
      {
        title:
          "<Rempart> (Ce personnage peut entrer en jeu épuisé. Lorsqu'il vous défie, un personnage adverse doit, si possible, choisir l'un de vos personnages avec Rempart.)",
      },
      {
        title: "ET DEUX FOIS RIEN!",
        description:
          "Lorsque vous jouez ce personnage, vous pouvez retirer jusqu'à 2 jetons Dommage de chacun de vos personnages Mousquetaire.",
      },
    ],
  },
  it: {
    name: "Goofy",
    version: "Musketeer",
    text: [
      {
        title:
          "<Bodyguard> (This character may enter play exerted. An opposing character who challenges one of your characters must choose one with Bodyguard if able.)",
      },
      {
        title: "And Two for Tea!",
        description:
          "When you play this character, you may remove up to 2 damage from each of your Musketeer characters.",
      },
    ],
  },
  es: {
    name: "Mentecato",
    version: "Mosquetero",
    text: [
      {
        title: "Guardaespaldas",
      },
      {
        title: "¡Y DOS PARA EL TÉ!",
        description:
          "Cuando juegas con este personaje, puedes eliminar hasta 2 daños de cada uno de tus personajes Mosquetero.",
      },
    ],
  },
};
