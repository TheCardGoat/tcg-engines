import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { patientZero } from "./patient-zero.ts";

export const patientZeroI18n = defineFamilyI18n(patientZero, {
  en: {
    name: "Patient Zero",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nWhen this hits a hero, give them a disease token you control.",
  },
});
export const {
  red: patientZeroRedI18n,
  yellow: patientZeroYellowI18n,
  blue: patientZeroBlueI18n,
} = patientZeroI18n.cards;
