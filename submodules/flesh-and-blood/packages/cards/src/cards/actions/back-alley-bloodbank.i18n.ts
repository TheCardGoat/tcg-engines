import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { backAlleyBloodbank } from "./back-alley-bloodbank.ts";

export const backAlleyBloodbankI18n = defineFamilyI18n(backAlleyBloodbank, {
  en: {
    name: "Back Alley Bloodbank",
    typeText: "Chaos Action - Attack",
    text: "When an activated ability or action card effect puts this face-up into a zone from your deck, create a Bloodrot Pox token under a hero's control.",
  },
});
export const { red: backAlleyBloodbankRedI18n } = backAlleyBloodbankI18n.cards;
