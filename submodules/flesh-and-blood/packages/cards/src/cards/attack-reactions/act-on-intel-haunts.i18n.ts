import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { actOnIntelHaunts } from "./act-on-intel-haunts.ts";

export const actOnIntelHauntsI18n = defineFamilyI18n(actOnIntelHaunts, {
  en: {
    name: "Act on Intel: Haunts",
    typeText: "Assassin Attack Reaction",
    text: 'Target Assassin attack action card with contract gets +1{p} and "When this hits a hero, banish the top card of their deck."',
  },
});
export const { blue: actOnIntelHauntsBlueI18n } = actOnIntelHauntsI18n.cards;
