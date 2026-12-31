import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { desperateDrive } from "./desperate-drive.ts";

export const desperateDriveI18n = defineFamilyI18n(desperateDrive, {
  en: {
    name: "Desperate Drive",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nIf you are infected, this gets go again.",
  },
});
export const {
  red: desperateDriveRedI18n,
  yellow: desperateDriveYellowI18n,
  blue: desperateDriveBlueI18n,
} = desperateDriveI18n.cards;
