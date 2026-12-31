import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sneakingExhaustion } from "./sneaking-exhaustion.ts";

export const sneakingExhaustionI18n = defineFamilyI18n(sneakingExhaustion, {
  en: {
    name: "Sneaking Exhaustion",
    typeText: "Assassin Action - Attack",
    text: 'If you\'ve played or activated an attack reaction this chain link, this gets "When this hits a hero, create an Inertia token under their control."',
  },
});
export const { red: sneakingExhaustionRedI18n } = sneakingExhaustionI18n.cards;
