import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { backAlleyPlasmabank } from "./back-alley-plasmabank.ts";

export const backAlleyPlasmabankI18n = defineFamilyI18n(backAlleyPlasmabank, {
  en: {
    name: "Back Alley Plasmabank",
    typeText: "Chaos Action - Attack",
    text: "When an activated ability or action card effect puts this face-up into a zone from your deck, create an Inertia token under a hero's control.",
  },
});
export const { blue: backAlleyPlasmabankBlueI18n } = backAlleyPlasmabankI18n.cards;
