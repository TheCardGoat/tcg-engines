import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { woundExtraction } from "./wound-extraction.ts";

export const woundExtractionI18n = defineFamilyI18n(woundExtraction, {
  en: {
    name: "Wound Extraction",
    typeText: "Assassin Action - Attack",
    text: 'If you\'ve hit with a dagger this combat chain, this gets "When this hits a hero, create a Frailty, Inertia, or Bloodrot Pox token under their control."',
  },
});
export const { red: woundExtractionRedI18n } = woundExtractionI18n.cards;
