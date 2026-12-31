import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { woundExcision } from "./wound-excision.ts";

export const woundExcisionI18n = defineFamilyI18n(woundExcision, {
  en: {
    name: "Wound Excision",
    typeText: "Assassin Action - Attack",
    text: 'If you\'ve hit with a dagger this combat chain, this gets "When this hits a hero, banish the top 2 cards of their deck."',
  },
});
export const { red: woundExcisionRedI18n } = woundExcisionI18n.cards;
