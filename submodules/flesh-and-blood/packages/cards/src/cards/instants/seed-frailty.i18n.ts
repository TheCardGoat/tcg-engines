import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { seedFrailty } from "./seed-frailty.ts";

export const seedFrailtyI18n = defineFamilyI18n(seedFrailty, {
  en: {
    name: "Seed Frailty",
    typeText: "Assassin Instant",
    text: "Create a Frailty token under each hero's control.",
  },
});
export const { blue: seedFrailtyBlueI18n } = seedFrailtyI18n.cards;
