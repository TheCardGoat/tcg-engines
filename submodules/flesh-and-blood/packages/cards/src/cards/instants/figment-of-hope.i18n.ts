import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { figmentOfHope } from "./figment-of-hope.ts";

export const figmentOfHopeI18n = defineFamilyI18n(figmentOfHope, {
  en: {
    name: "Figment of Hope",
    typeText: "Light Illusionist Instant - Figment",
    text: "Unlimited",
  },
});
export const { yellow: figmentOfHopeYellowI18n } = figmentOfHopeI18n.cards;
