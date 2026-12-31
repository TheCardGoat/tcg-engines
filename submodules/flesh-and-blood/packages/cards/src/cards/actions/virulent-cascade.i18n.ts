import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { virulentCascade } from "./virulent-cascade.ts";

export const virulentCascadeI18n = defineFamilyI18n(virulentCascade, {
  en: {
    name: "Virulent Cascade",
    typeText: "Chaos Assassin Action - Attack",
    text: "Stealth\nWhen this attacks, choose Exertion, Inertia, or Bloodrot Pox at random and create that token under your control.\nIf you and the defending hero are infected, this gets +1{p} and go again.",
  },
});
export const {
  red: virulentCascadeRedI18n,
  yellow: virulentCascadeYellowI18n,
  blue: virulentCascadeBlueI18n,
} = virulentCascadeI18n.cards;
