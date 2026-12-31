import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { seedBloodrot } from "./seed-bloodrot.ts";

export const seedBloodrotI18n = defineFamilyI18n(seedBloodrot, {
  en: {
    name: "Seed Bloodrot",
    typeText: "Assassin Instant",
    text: "Create a Bloodrot Pox token under each hero's control.",
  },
});
export const { blue: seedBloodrotBlueI18n } = seedBloodrotI18n.cards;
