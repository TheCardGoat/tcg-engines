import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { inciteResolve } from "./incite-resolve.ts";

export const inciteResolveI18n = defineFamilyI18n(inciteResolve, {
  en: {
    name: "Incite Resolve",
    typeText: "Chaos Action",
    text: "Each hero puts the top card of their deck face-up into their arsenal. If a blue card is put face-up into an arsenal this way, your next attack this turn gets +2{p}.\nGo again",
  },
});
export const { blue: inciteResolveBlueI18n } = inciteResolveI18n.cards;
