import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { backAlleyBilebank } from "./back-alley-bilebank.ts";

export const backAlleyBilebankI18n = defineFamilyI18n(backAlleyBilebank, {
  en: {
    name: "Back Alley Bilebank",
    typeText: "Chaos Action - Attack",
    text: "When an activated ability or action card effect puts this face-up into a zone from your deck, create an Exertion token under a hero's control.",
  },
});
export const { yellow: backAlleyBilebankYellowI18n } = backAlleyBilebankI18n.cards;
