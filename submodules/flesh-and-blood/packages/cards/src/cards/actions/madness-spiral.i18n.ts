import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { madnessSpiral } from "./madness-spiral.ts";

export const madnessSpiralI18n = defineFamilyI18n(madnessSpiral, {
  en: {
    name: "Madness Spiral",
    typeText: "Chaos Mechanologist Action - Attack",
    text: "Boost\nIf you would banish this from boosting, instead banish it and the top card of each other hero's deck to boost.",
  },
});
export const { blue: madnessSpiralBlueI18n } = madnessSpiralI18n.cards;
