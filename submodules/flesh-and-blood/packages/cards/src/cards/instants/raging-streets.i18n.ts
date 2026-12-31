import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { ragingStreets } from "./raging-streets.ts";

export const ragingStreetsI18n = defineFamilyI18n(ragingStreets, {
  en: {
    name: "Raging Streets",
    typeText: "Chaos Instant",
    text: "Choose a random non-equipment card on the active chain link. It gets +3{p} +3{d} this chain link.",
  },
});
export const { yellow: ragingStreetsYellowI18n } = ragingStreetsI18n.cards;
