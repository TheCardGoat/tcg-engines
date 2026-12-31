import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { festeringRot } from "./festering-rot.ts";

export const festeringRotI18n = defineFamilyI18n(festeringRot, {
  en: {
    name: "Festering Rot",
    typeText: "Assassin Attack Reaction",
    text: 'Target Assassin attack action card gets go again and "When this hits a hero, create a Bloodrot Pox token under their control."',
  },
});
export const { yellow: festeringRotYellowI18n } = festeringRotI18n.cards;
