import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { pickYourPoison } from "./pick-your-poison.ts";

export const pickYourPoisonI18n = defineFamilyI18n(pickYourPoison, {
  en: {
    name: "Pick Your Poison",
    typeText: "Assassin Action",
    text: "Each opposing hero chooses Frailty, Inertia, or Bloodrot Pox. Create the 2 tokens they didn't choose under their control.\nGo again",
  },
});
export const { yellow: pickYourPoisonYellowI18n } = pickYourPoisonI18n.cards;
