import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { continuedCoercion } from "./continued-coercion.ts";

export const continuedCoercionI18n = defineFamilyI18n(continuedCoercion, {
  en: {
    name: "Continued Coercion",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nWhen this leaves the combat chain, attacks get go again this chain link.",
  },
});
export const { yellow: continuedCoercionYellowI18n } = continuedCoercionI18n.cards;
