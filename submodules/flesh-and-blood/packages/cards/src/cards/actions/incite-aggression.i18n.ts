import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { inciteAggression } from "./incite-aggression.ts";

export const inciteAggressionI18n = defineFamilyI18n(inciteAggression, {
  en: {
    name: "Incite Aggression",
    typeText: "Chaos Action",
    text: "Each hero puts the top card of their deck face-up into their arsenal. If a red card is put face-up into an arsenal this way, your next attack this turn gets go again.\nGo again",
  },
});
export const { red: inciteAggressionRedI18n } = inciteAggressionI18n.cards;
