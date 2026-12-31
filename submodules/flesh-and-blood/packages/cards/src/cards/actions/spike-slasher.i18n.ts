import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { spikeSlasher } from "./spike-slasher.ts";

export const spikeSlasherI18n = defineFamilyI18n(spikeSlasher, {
  en: {
    name: "Spike Slasher",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nWhen this attacks, attack reaction cards cost {r} less to play this chain link.",
  },
});
export const { red: spikeSlasherRedI18n } = spikeSlasherI18n.cards;
