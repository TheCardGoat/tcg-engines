import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sickIntent } from "./sick-intent.ts";

export const sickIntentI18n = defineFamilyI18n(sickIntent, {
  en: {
    name: "Sick Intent",
    typeText: "Assassin Action - Attack",
    text: "Contract - You are contracted to create disease tokens under opponents' control. Whenever you complete this contract, create a Silver token.\nWhen this hits a hero, create a Frailty, Inertia, or Bloodrot Pox token under their control.",
  },
});
export const { red: sickIntentRedI18n } = sickIntentI18n.cards;
