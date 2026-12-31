import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sneakingRot } from "./sneaking-rot.ts";

export const sneakingRotI18n = defineFamilyI18n(sneakingRot, {
  en: {
    name: "Sneaking Rot",
    typeText: "Assassin Action - Attack",
    text: 'If you\'ve played or activated an attack reaction this chain link, this gets "When this hits a hero, create a Bloodrot Pox token under their control."',
  },
});
export const { red: sneakingRotRedI18n } = sneakingRotI18n.cards;
