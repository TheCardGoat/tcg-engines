import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { exertionBloom } from "./exertion-bloom.ts";

export const exertionBloomI18n = defineFamilyI18n(exertionBloom, {
  en: {
    name: "Exertion Bloom",
    typeText: "Chaos Instant",
    text: "This costs {r}{r}{r} less to play during your turn.\nCreate an Exertion token under each hero's control.",
  },
});
export const { yellow: exertionBloomYellowI18n } = exertionBloomI18n.cards;
