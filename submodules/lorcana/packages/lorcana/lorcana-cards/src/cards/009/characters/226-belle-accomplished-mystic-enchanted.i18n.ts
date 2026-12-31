import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const belleAccomplishedMysticEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Belle",
    version: "Accomplished Mystic",
    text: [
      {
        title: "Shift 3 {I}",
      },
      {
        title: "ENHANCED HEALING",
        description:
          "When you play this character, move up to 3 damage counters from chosen character to chosen opposing character.",
      },
    ],
  },
  de: {
    name: "Belle",
    version: "Vollendete Mystikerin",
    text: [
      {
        title:
          "<Gestaltwandel> 3 {I} (Du kannst 3 {I} zahlen, um diesen Charakter auf einen deiner Belle-Charaktere auszuspielen.)",
      },
      {
        title: "Verstärkte Heilung",
        description:
          "Wenn du diesen Charakter ausspielst, verschiebe bis zu 3 Schadensmarker von einem Charakter deiner Wahl zu einem gegnerischen Charakter deiner Wahl.",
      },
    ],
  },
  fr: {
    name: "Belle",
    version: "Mystique accomplie",
    text: [
      {
        title:
          "<Alter> 3 {I} (Vous pouvez payer 3 {I} pour jouer ce personnage sur l'un de vos personnages Belle.)",
      },
      {
        title: "Guérison améliorée",
        description:
          "Lorsque vous jouez ce personnage, choisissez un personnage et déplacez jusqu'à 3 de ses dommages sur un personnage adverse de votre choix.",
      },
    ],
  },
  it: {
    name: "Belle",
    version: "Abile Mistica",
    text: [
      {
        title:
          "<Trasformazione> 3 (Puoi pagare 3 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Belle.)",
      },
      {
        title: "Guarigione Migliorata",
        description:
          "Quando giochi questo personaggio, sposta fino a 3 segnalini danno da un personaggio a tua scelta a un personaggio avversario a tua scelta.",
      },
    ],
  },
  es: {
    name: "Beldad",
    version: "Místico consumado",
    text: [
      {
        title: "Shift 3 {I}",
      },
      {
        title: "CURACIÓN MEJORADA",
        description:
          "Cuando juegas con este personaje, mueve hasta 3 contadores de daño del personaje elegido al personaje contrario elegido.",
      },
    ],
  },
};
