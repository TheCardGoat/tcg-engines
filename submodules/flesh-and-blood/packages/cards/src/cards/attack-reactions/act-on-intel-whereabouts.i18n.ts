import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { actOnIntelWhereabouts } from "./act-on-intel-whereabouts.ts";

export const actOnIntelWhereaboutsI18n = defineFamilyI18n(actOnIntelWhereabouts, {
  en: {
    name: "Act on Intel: Whereabouts",
    typeText: "Assassin Attack Reaction",
    text: 'Target Assassin attack action card with contract gets +1{p} and "When this hits a hero, they choose a card in their hand. Banish it."',
  },
});
export const { red: actOnIntelWhereaboutsRedI18n } = actOnIntelWhereaboutsI18n.cards;
