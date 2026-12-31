import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sickeningExhaustion } from "./sickening-exhaustion.ts";

export const sickeningExhaustionI18n = defineFamilyI18n(sickeningExhaustion, {
  en: {
    name: "Sickening Exhaustion",
    typeText: "Assassin Attack Reaction",
    text: "If the defending hero is infected, put all cards in their arsenal on the bottom of their deck.",
  },
});
export const { blue: sickeningExhaustionBlueI18n } = sickeningExhaustionI18n.cards;
