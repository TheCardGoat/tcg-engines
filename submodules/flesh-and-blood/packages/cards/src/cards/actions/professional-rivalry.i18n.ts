import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { professionalRivalry } from "./professional-rivalry.ts";

export const professionalRivalryI18n = defineFamilyI18n(professionalRivalry, {
  en: {
    name: "Professional Rivalry",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nContract - You are contracted to hit an Assassin hero. Whenever you complete this contract, create a Silver token.",
  },
});
export const { blue: professionalRivalryBlueI18n } = professionalRivalryI18n.cards;
