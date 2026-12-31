import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { flipTheScript } from "./flip-the-script.ts";

export const flipTheScriptI18n = defineFamilyI18n(flipTheScript, {
  en: {
    name: "Flip the Script",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nWhen this leaves the combat chain, attacks get +1{p} this chain link.",
  },
});
export const { blue: flipTheScriptBlueI18n } = flipTheScriptI18n.cards;
