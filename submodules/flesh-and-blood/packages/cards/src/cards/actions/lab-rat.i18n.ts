import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { labRat } from "./lab-rat.ts";

export const labRatI18n = defineFamilyI18n(labRat, {
  en: {
    name: "Lab Rat",
    typeText: "Assassin Action - Attack",
    text: "If the defending hero is infected, this gets +1{p}.",
  },
});
export const {
  red: labRatRedI18n,
  yellow: labRatYellowI18n,
  blue: labRatBlueI18n,
} = labRatI18n.cards;
