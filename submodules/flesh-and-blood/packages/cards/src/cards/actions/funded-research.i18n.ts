import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { fundedResearch } from "./funded-research.ts";

export const fundedResearchI18n = defineFamilyI18n(fundedResearch, {
  en: {
    name: "Funded Research",
    typeText: "Assassin Action",
    text: "If you've completed a contract this turn, create a Frailty, Inertia, and Bloodrot Pox token under each opposing hero's control.",
  },
});
export const { blue: fundedResearchBlueI18n } = fundedResearchI18n.cards;
