import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sneakingWeakness } from "./sneaking-weakness.ts";

export const sneakingWeaknessI18n = defineFamilyI18n(sneakingWeakness, {
  en: {
    name: "Sneaking Weakness",
    typeText: "Assassin Action - Attack",
    text: 'If you\'ve played or activated an attack reaction this chain link, this gets "When this hits a hero, create a Frailty token under their control."',
  },
});
export const { red: sneakingWeaknessRedI18n } = sneakingWeaknessI18n.cards;
