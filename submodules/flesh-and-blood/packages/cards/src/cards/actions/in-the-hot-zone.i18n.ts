import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { inTheHotZone } from "./in-the-hot-zone.ts";

export const inTheHotZoneI18n = defineFamilyI18n(inTheHotZone, {
  en: {
    name: "In the Hot Zone",
    typeText: "Assassin Action - Attack",
    text: "When this attacks, create a Bloodrot Pox token under your control.",
  },
});
export const {
  red: inTheHotZoneRedI18n,
  yellow: inTheHotZoneYellowI18n,
  blue: inTheHotZoneBlueI18n,
} = inTheHotZoneI18n.cards;
