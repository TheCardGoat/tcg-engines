import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { bribeTheGuards } from "./bribe-the-guards.ts";

export const bribeTheGuardsI18n = defineFamilyI18n(bribeTheGuards, {
  en: {
    name: "Bribe the Guards",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nInstant - Destroy a Silver you control: Target card defending this gets -1{d} this combat chain.",
  },
});
export const { blue: bribeTheGuardsBlueI18n } = bribeTheGuardsI18n.cards;
