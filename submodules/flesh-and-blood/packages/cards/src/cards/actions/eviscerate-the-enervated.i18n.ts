import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { eviscerateTheEnervated } from "./eviscerate-the-enervated.ts";

export const eviscerateTheEnervatedI18n = defineFamilyI18n(eviscerateTheEnervated, {
  en: {
    name: "Eviscerate the Enervated",
    typeText: "Assassin Action - Attack",
    text: "Contract - You are contracted to banish infected opponents' cards. Whenever you complete this contract, create a Silver token.\nWhen this hits a hero, banish the top card of their deck.",
  },
});
export const {
  red: eviscerateTheEnervatedRedI18n,
  yellow: eviscerateTheEnervatedYellowI18n,
  blue: eviscerateTheEnervatedBlueI18n,
} = eviscerateTheEnervatedI18n.cards;
