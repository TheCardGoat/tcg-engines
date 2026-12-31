import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { prolongedIllness } from "./prolonged-illness.ts";

export const prolongedIllnessI18n = defineFamilyI18n(prolongedIllness, {
  en: {
    name: "Prolonged Illness",
    typeText: "Assassin Instant",
    text: "Until end of turn, whenever a disease token is destroyed, if it's the first disease token with that name that's been destroyed this turn, create a token copy of it under the same hero's control.",
  },
});
export const { blue: prolongedIllnessBlueI18n } = prolongedIllnessI18n.cards;
