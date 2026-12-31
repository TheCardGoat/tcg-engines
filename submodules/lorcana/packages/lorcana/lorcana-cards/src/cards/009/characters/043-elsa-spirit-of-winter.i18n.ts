import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const elsaSpiritOfWinterI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Elsa",
    version: "Spirit of Winter",
    text: [
      {
        title: "Shift 6 {I}",
      },
      {
        title: "DEEP FREEZE",
        description:
          "When you play this character, exert up to 2 chosen characters. They can't ready at the start of their next turn.",
      },
    ],
  },
  de: {
    name: "Elsa",
    version: "Magie des Winters",
    text: [
      {
        title:
          "<Gestaltwandel> 6 {I} (Du kannst 6 {I} zahlen, um diesen Charakter auf einen deiner Elsa-Charaktere auszuspielen.)",
      },
      {
        title: "Eiseskälte",
        description:
          "Wenn du diesen Charakter ausspielst, erschöpfe bis zu 2 Charaktere deiner Wahl. Sie werden zu Beginn ihres nächsten Zugs nicht bereit gemacht.",
      },
    ],
  },
  fr: {
    name: "Elsa",
    version: "Esprit de l'hiver",
    text: [
      {
        title:
          "<Alter> 6 {I} (Vous pouvez payer 6 {I} pour jouer ce personnage sur l'un de vos personnages Elsa.)",
      },
      {
        title: "Gel intense",
        description:
          "Lorsque vous jouez ce personnage, choisissez jusqu'à 2 personnages et épuisez-les. Ils ne peuvent pas être redressés au début de leur prochain tour.",
      },
    ],
  },
  it: {
    name: "Elsa",
    version: "Spirito dell'Inverno",
    text: [
      {
        title:
          "<Trasformazione> 6 {I} (Puoi pagare 6 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Elsa.)",
      },
      {
        title: "Gelo Profondo",
        description:
          "Quando giochi questo personaggio, impegna fino a 2 personaggi a tua scelta. Non si possono preparare all'inizio del loro prossimo turno.",
      },
    ],
  },
  es: {
    name: "Elsa",
    version: "Espíritu de invierno",
    text: [
      {
        title: "Cambio 6 {I}",
      },
      {
        title: "CONGELACIÓN PROFUNDA",
        description:
          "Cuando juegues con este personaje, ejerce hasta 2 personajes elegidos. No pueden prepararse al comienzo de su siguiente turno.",
      },
    ],
  },
};
