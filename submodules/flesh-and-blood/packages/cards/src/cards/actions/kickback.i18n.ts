import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { kickback } from "./kickback.ts";

export const kickbackI18n = defineFamilyI18n(kickback, {
  en: {
    name: "Kickback",
    typeText: "Assassin Mechanologist Action - Attack",
    text: "Boost\nStealth",
  },
});
export const {
  red: kickbackRedI18n,
  yellow: kickbackYellowI18n,
  blue: kickbackBlueI18n,
} = kickbackI18n.cards;
