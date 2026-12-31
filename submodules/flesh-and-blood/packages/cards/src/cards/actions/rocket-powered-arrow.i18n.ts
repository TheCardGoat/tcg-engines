import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { rocketPoweredArrow } from "./rocket-powered-arrow.ts";

export const rocketPoweredArrowI18n = defineFamilyI18n(rocketPoweredArrow, {
  en: {
    name: "Rocket-Powered Arrow",
    typeText: "Mechanologist Ranger Action - Arrow Attack",
    text: "Boost",
  },
});
export const {
  red: rocketPoweredArrowRedI18n,
  yellow: rocketPoweredArrowYellowI18n,
  blue: rocketPoweredArrowBlueI18n,
} = rocketPoweredArrowI18n.cards;
