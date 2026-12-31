import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { tenderized } from "./tenderized.ts";

export const tenderizedI18n = defineFamilyI18n(tenderized, {
  en: {
    name: "Tenderized",
    typeText: "Brute Action - Attack",
    text: "When this hits a hero, they lose X{h}, where X is the total damage dealt to them by clubs this turn.",
  },
});
export const { yellow: tenderizedYellowI18n } = tenderizedI18n.cards;
