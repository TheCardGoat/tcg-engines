import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sliceTheSickly } from "./slice-the-sickly.ts";

export const sliceTheSicklyI18n = defineFamilyI18n(sliceTheSickly, {
  en: {
    name: "Slice the Sickly",
    typeText: "Assassin Action - Attack",
    text: "Contract - You are contracted to banish infected opponents' cards. Whenever you complete this contract, create a Silver token.\nWhen this hits a hero, banish the top card of their deck.",
  },
});
export const {
  red: sliceTheSicklyRedI18n,
  yellow: sliceTheSicklyYellowI18n,
  blue: sliceTheSicklyBlueI18n,
} = sliceTheSicklyI18n.cards;
