import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { heraldOfHope } from "./herald-of-hope.ts";

export const heraldOfHopeI18n = defineFamilyI18n(heraldOfHope, {
  en: {
    name: "Herald of Hope",
    typeText: "Light Illusionist Action - Attack",
    text: "When this hits, put it into your soul and gain 1{h}.\nPhantasm",
  },
});
export const {
  red: heraldOfHopeRedI18n,
  yellow: heraldOfHopeYellowI18n,
  blue: heraldOfHopeBlueI18n,
} = heraldOfHopeI18n.cards;
