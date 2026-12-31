import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { breakDownTheBloodline } from "./break-down-the-bloodline.ts";

export const breakDownTheBloodlineI18n = defineFamilyI18n(breakDownTheBloodline, {
  en: {
    name: "Break Down the Bloodline",
    typeText: "Assassin Action - Attack",
    text: 'Contract - If you are Arakni, you are contracted to banish opponents\' Assassin cards. Whenever you complete this contract, create a Silver token.\nIf you are Arakni, this gets "When this hits a hero, banish the top card of their deck."',
  },
});
export const {
  red: breakDownTheBloodlineRedI18n,
  yellow: breakDownTheBloodlineYellowI18n,
  blue: breakDownTheBloodlineBlueI18n,
} = breakDownTheBloodlineI18n.cards;
