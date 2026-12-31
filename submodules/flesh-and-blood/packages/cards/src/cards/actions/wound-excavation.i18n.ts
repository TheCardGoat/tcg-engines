import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { woundExcavation } from "./wound-excavation.ts";

export const woundExcavationI18n = defineFamilyI18n(woundExcavation, {
  en: {
    name: "Wound Excavation",
    typeText: "Assassin Action - Attack",
    text: 'If you\'ve hit with a dagger this combat chain, this gets "When this hits a hero, they lose 1{h}."',
  },
});
export const { red: woundExcavationRedI18n } = woundExcavationI18n.cards;
