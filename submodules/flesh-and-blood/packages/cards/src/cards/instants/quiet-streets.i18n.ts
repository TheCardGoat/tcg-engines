import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { quietStreets } from "./quiet-streets.ts";

export const quietStreetsI18n = defineFamilyI18n(quietStreets, {
  en: {
    name: "Quiet Streets",
    typeText: "Chaos Instant",
    text: "Choose a random non-equipment card on the active chain link. It gets -3{p} -3{d} this chain link.",
  },
});
export const { yellow: quietStreetsYellowI18n } = quietStreetsI18n.cards;
