import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { festeringExhaustion } from "./festering-exhaustion.ts";

export const festeringExhaustionI18n = defineFamilyI18n(festeringExhaustion, {
  en: {
    name: "Festering Exhaustion",
    typeText: "Assassin Attack Reaction",
    text: 'Target Assassin attack action card gets go again and "When this hits a hero, create an Inertia token under their control."',
  },
});
export const { yellow: festeringExhaustionYellowI18n } = festeringExhaustionI18n.cards;
