import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { decapitateTheDisloyal } from "./decapitate-the-disloyal.ts";

export const decapitateTheDisloyalI18n = defineFamilyI18n(decapitateTheDisloyal, {
  en: {
    name: "Decapitate the Disloyal",
    typeText: "Assassin Action - Attack",
    text: "Contract - You are contracted to banish opponents' cards with no class or talent. Whenever you complete this contract, create a Silver token.\nWhen this hits a hero, banish the top card of their deck.",
  },
});
export const {
  red: decapitateTheDisloyalRedI18n,
  yellow: decapitateTheDisloyalYellowI18n,
  blue: decapitateTheDisloyalBlueI18n,
} = decapitateTheDisloyalI18n.cards;
