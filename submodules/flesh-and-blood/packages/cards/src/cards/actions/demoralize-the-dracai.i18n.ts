import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { demoralizeTheDracai } from "./demoralize-the-dracai.ts";

export const demoralizeTheDracaiI18n = defineFamilyI18n(demoralizeTheDracai, {
  en: {
    name: "Demoralize the Dracai",
    typeText: "Assassin Action - Attack",
    text: "Contract - You are contracted to banish opponents' red cards. Whenever you complete this contract, create a Silver token.\nWhenever an attack action card you control hits a hero, banish the top card of their deck.",
  },
});
export const { red: demoralizeTheDracaiRedI18n } = demoralizeTheDracaiI18n.cards;
