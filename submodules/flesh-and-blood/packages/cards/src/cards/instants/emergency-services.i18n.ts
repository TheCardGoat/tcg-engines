import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { emergencyServices } from "./emergency-services.ts";

export const emergencyServicesI18n = defineFamilyI18n(emergencyServices, {
  en: {
    name: "Emergency Services",
    typeText: "Assassin Instant",
    text: "Cure any number of diseases with different names an opponent controls.\nCreate twice that many Silver tokens.",
  },
});
export const { blue: emergencyServicesBlueI18n } = emergencyServicesI18n.cards;
