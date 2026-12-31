import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const mickeyMouseMusketeerP1PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Mickey Mouse",
    version: "Musketeer",
    text: [
      {
        title: "Bodyguard",
      },
      {
        title: "ALL FOR ONE",
        description: "Your other Musketeer characters get +1 {S}.",
      },
    ],
  },
  de: {
    name: "Micky Maus",
    version: "Musketier",
    text: [
      {
        title:
          "<Beschützen> (Du darfst diesen Charakter erschöpft ausspielen. Gegnerische Charaktere müssen beim Herausfordern deiner Charaktere zuerst deine Charaktere mit Beschützen wählen, wenn möglich.)",
      },
      {
        title: "Alle Für Einen",
        description: "Deine anderen Musketiere erhalten +1 {S}.",
      },
    ],
  },
  fr: {
    name: "MICKEY MOUSE",
    version: "Mousquetaire",
    text: [
      {
        title:
          "<Rempart> (Ce personnage peut entrer en jeu épuisé. Un personnage adverse qui défie l'un de vos personnages doit, si possible, en choisir un avec Rempart.)",
      },
      {
        title: "TOUS POUR UN",
        description: "Vos autres personnages Mousquetaire ont +1 {S}.",
      },
    ],
  },
  it: {
    name: "Mickey Mouse",
    version: "Musketeer",
    text: [
      {
        title:
          "<Bodyguard> (This character may enter play exerted. An opposing character who challenges one of your characters must choose one with Bodyguard if able.)",
      },
      {
        title: "All For One",
        description: "Your other Musketeer characters get +1 {S}.",
      },
    ],
  },
  es: {
    name: "Ratoncito Mickey",
    version: "Mosquetero",
    text: [
      {
        title: "Guardaespaldas",
      },
      {
        title: "TODOS PARA UNO",
        description: "Tus otros personajes de Mosquetero obtienen +1 {S}.",
      },
    ],
  },
};
