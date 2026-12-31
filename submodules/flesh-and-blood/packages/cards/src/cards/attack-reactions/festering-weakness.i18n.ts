import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { festeringWeakness } from "./festering-weakness.ts";

export const festeringWeaknessI18n = defineFamilyI18n(festeringWeakness, {
  en: {
    name: "Festering Weakness",
    typeText: "Assassin Attack Reaction",
    text: 'Target Assassin attack action card gets go again and "When this hits a hero, create a Frailty token under their control."',
  },
});
export const { yellow: festeringWeaknessYellowI18n } = festeringWeaknessI18n.cards;
