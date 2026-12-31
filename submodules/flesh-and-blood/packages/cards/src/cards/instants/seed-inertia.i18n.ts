import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { seedInertia } from "./seed-inertia.ts";

export const seedInertiaI18n = defineFamilyI18n(seedInertia, {
  en: {
    name: "Seed Inertia",
    typeText: "Assassin Instant",
    text: "Create an Inertia token under each hero's control.",
  },
});
export const { blue: seedInertiaBlueI18n } = seedInertiaI18n.cards;
