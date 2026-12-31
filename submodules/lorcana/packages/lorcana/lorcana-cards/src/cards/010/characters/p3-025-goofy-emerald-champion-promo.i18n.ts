import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const goofyEmeraldChampionP3PromoI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Goofy",
    version: "Emerald Champion",
    text: [
      {
        title: "EVEN THE SCORE",
        description:
          "Whenever one of your other Emerald characters is challenged and banished, banish the challenging character.",
      },
      {
        title: "PROVIDE COVER",
        description: "Your other Emerald characters gain Ward.",
      },
    ],
  },
  de: {
    name: "Goofy",
    version: "Smaragd-Champion",
    text: [
      {
        title: "Das Ergebnis ausgleichen",
        description:
          "Jedes Mal, wenn einer deiner anderen Smaragd-Charaktere herausgefordert und verbannt wird, verbanne den herausfordernden Charakter.",
      },
      {
        title: "Deckung bieten",
        description:
          "Deine anderen Smaragd-Charaktere erhalten <Behütet>. (Gegnerische Mitspielende können diese Charaktere nicht auswählen, außer um sie herauszufordern.)",
      },
    ],
  },
  fr: {
    name: "Dingo",
    version: "Champion Émeraude",
    text: [
      {
        title: "Régler les comptes",
        description:
          "Chaque fois que l'un de vos autres personnages Émeraude est défié et banni, bannissez le personnage l'ayant défié.",
      },
      {
        title: "Abriter",
        description:
          "Vos autres personnages Émeraude gagnent <Hors d'atteinte>. (Les adversaires ne peuvent pas choisir ces personnages, hormis pour un défi.)",
      },
    ],
  },
  it: {
    name: "Pippo",
    version: "Campione di Smeraldo",
    text: [
      {
        title: "Regolare i Conti",
        description:
          "Ogni volta che uno dei tuoi altri personaggi Smeraldo viene sfidato ed esiliato, esilia il personaggio sfidante.",
      },
      {
        title: "Dare Riparo",
        description:
          "I tuoi altri personaggi Smeraldo ottengono <Protetto>. (Gli avversari non possono sceglierli se non per sfidarli.)",
      },
    ],
  },
  es: {
    name: "Mentecato",
    version: "Campeón Esmeralda",
    text: [
      {
        title: "INCLUSO EL PUNTUACIÓN",
        description:
          "Siempre que uno de tus otros personajes Esmeralda sea desafiado y desterrado, destierra al personaje desafiante.",
      },
      {
        title: "PROPORCIONAR COBERTURA",
        description: "Tus otros personajes Esmeralda ganan Protección.",
      },
    ],
  },
};
