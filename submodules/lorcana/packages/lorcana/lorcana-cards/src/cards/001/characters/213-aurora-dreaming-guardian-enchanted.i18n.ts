import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const auroraDreamingGuardianEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Aurora",
    version: "Dreaming Guardian",
    text: [
      {
        title: "Shift 3",
      },
      {
        title: "PROTECTIVE EMBRACE",
        description: "Your other characters gain Ward.",
      },
    ],
  },
  de: {
    name: "Aurora",
    version: "Wächterin der Träume",
    text: [
      {
        title:
          "<Gestaltwandel> 3 {I} (Du kannst 3 {I} zahlen, um diesen Charakter auf einen deiner Aurora-Charaktere auszuspielen.)",
      },
      {
        title: "Schützende Umarmung",
        description:
          "Deine anderen Charaktere erhalten <Behütet>. (Gegnerische Karten können diese Charaktere nicht auswählen, außer um sie herauszufordern.)",
      },
    ],
  },
  fr: {
    name: "Aurore",
    version: "Gardienne rêveuse",
    text: [
      {
        title:
          "<Alter> 3 {I} (Vous pouvez payer 3 {I} pour jouer ce personnage sur l'un de vos personnages Aurore.)",
      },
      {
        title: "Étreinte protectrice",
        description:
          "Vos autres personnages gagnent <Hors d'atteinte>. (Ils ne peuvent pas être choisis par vos adversaires, hormis pour un défi.)",
      },
    ],
  },
  it: {
    name: "Aurora",
    version: "Guardiana Sognante",
    text: [
      {
        title:
          "<Trasformazione> 3 {I} (Puoi pagare 3 {I} per giocare questa carta sopra a uno dei tuoi personaggi chiamato Aurora.)",
      },
      {
        title: "Abbraccio Protettivo",
        description:
          "I tuoi altri personaggi ottengono <Protetto>. (Gli avversari non possono sceglierli se non per sfidarli.)",
      },
    ],
  },
  es: {
    name: "Aurora",
    version: "Guardián de los sueños",
    text: [
      {
        title: "Shift 3",
      },
      {
        title: "ABRAZO PROTECTOR",
        description: "Tus otros personajes ganan Ward.",
      },
    ],
  },
};
