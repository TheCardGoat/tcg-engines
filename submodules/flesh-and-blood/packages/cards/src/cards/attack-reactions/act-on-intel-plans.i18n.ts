import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { actOnIntelPlans } from "./act-on-intel-plans.ts";

export const actOnIntelPlansI18n = defineFamilyI18n(actOnIntelPlans, {
  en: {
    name: "Act on Intel: Plans",
    typeText: "Assassin Attack Reaction",
    text: 'Target Assassin attack action card with contract gets +1{p} and "When this hits a hero, they choose a card in their arsenal. Banish it."',
  },
});
export const { yellow: actOnIntelPlansYellowI18n } = actOnIntelPlansI18n.cards;
