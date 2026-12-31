import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { changeOfMind } from "./change-of-mind.ts";

export const changeOfMindI18n = defineFamilyI18n(changeOfMind, {
  en: {
    name: "Change of Mind",
    typeText: "Chaos Mechanologist Instant",
    text: "Min Specialization\nFlip your hero. If you flip into your {^} face, gain {r}{r}. If you flip into your {v} face, your next attack this turn gets +2{p}.",
  },
});
export const { blue: changeOfMindBlueI18n } = changeOfMindI18n.cards;
