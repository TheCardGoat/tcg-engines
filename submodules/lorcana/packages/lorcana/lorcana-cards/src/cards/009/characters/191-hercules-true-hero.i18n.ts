import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const herculesTrueHeroI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Hercules",
    version: "True Hero",
    text: "Bodyguard",
  },
  de: {
    name: "Hercules",
    version: "Wahrer Held",
    text: "<Beschützen> (Du darfst diesen Charakter erschöpft ausspielen. Gegnerische Charaktere müssen beim Herausfordern deiner Charaktere zuerst deine Charaktere mit Beschützen wählen, wenn möglich.)",
  },
  fr: {
    name: "Hercule",
    version: "Vrai héros",
    text: "<Rempart> (Ce personnage peut entrer en jeu épuisé. Lorsqu'il défie l'un de vos personnages, un personnage adverse doit, s'il le peut, choisir l'un de vos personnages avec Rempart.)",
  },
  it: {
    name: "Ercole",
    version: "Vero Eroe",
    text: "<Guardiano>",
  },
  es: {
    name: "Hércules",
    version: "Verdadero héroe",
    text: "Guardaespaldas",
  },
};
