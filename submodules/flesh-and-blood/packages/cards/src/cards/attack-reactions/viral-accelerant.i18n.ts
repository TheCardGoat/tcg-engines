import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { viralAccelerant } from "./viral-accelerant.ts";

export const viralAccelerantI18n = defineFamilyI18n(viralAccelerant, {
  en: {
    name: "Viral Accelerant",
    typeText: "Assassin Attack Reaction",
    text: "For each disease token you control with a different name, create a token copy of it under the defending hero's control.",
  },
});
export const { blue: viralAccelerantBlueI18n } = viralAccelerantI18n.cards;
