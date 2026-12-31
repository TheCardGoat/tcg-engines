import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sigilOfSolitude } from "./sigil-of-solitude.ts";

export const sigilOfSolitudeI18n = defineFamilyI18n(sigilOfSolitude, {
  en: {
    name: "Sigil of Solitude",
    typeText: "Illusionist Action - Aura",
    text: (wardAmount) =>
      `At the start of your turn, if you control another Illusionist aura, destroy this.\nWard ${wardAmount}`,
  },
});

export const {
  red: sigilOfSolitudeRedI18n,
  yellow: sigilOfSolitudeYellowI18n,
  blue: sigilOfSolitudeBlueI18n,
} = sigilOfSolitudeI18n.cards;
