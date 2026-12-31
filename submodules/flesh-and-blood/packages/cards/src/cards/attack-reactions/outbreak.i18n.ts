import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { outbreak } from "./outbreak.ts";

export const outbreakI18n = defineFamilyI18n(outbreak, {
  en: {
    name: "Outbreak",
    typeText: "Assassin Attack Reaction",
    text: 'Target Assassin attack action card gets +3{p} and "When this hits a hero, create a Frailty, Inertia, and Bloodrot Pox token under their control."',
  },
});
export const { blue: outbreakBlueI18n } = outbreakI18n.cards;
