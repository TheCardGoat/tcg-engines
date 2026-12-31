import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sickeningWeakness } from "./sickening-weakness.ts";

export const sickeningWeaknessI18n = defineFamilyI18n(sickeningWeakness, {
  en: {
    name: "Sickening Weakness",
    typeText: "Assassin Attack Reaction",
    text: "If the defending hero is infected, defending cards get -1{d} this chain link.",
  },
});
export const { blue: sickeningWeaknessBlueI18n } = sickeningWeaknessI18n.cards;
