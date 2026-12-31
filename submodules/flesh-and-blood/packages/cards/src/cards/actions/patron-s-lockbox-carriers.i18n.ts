import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { patronSLockboxCarriers } from "./patron-s-lockbox-carriers.ts";

export const patronSLockboxCarriersI18n = defineFamilyI18n(patronSLockboxCarriers, {
  en: {
    name: "Patron's Lockbox: Carriers",
    typeText: "Assassin Action - Item",
    text: "Go again\nWhen you complete a contract, destroy this. If you do, create a Frailty, Inertia, or Bloodrot Pox token under an opposing hero's control.",
  },
});
export const { blue: patronSLockboxCarriersBlueI18n } = patronSLockboxCarriersI18n.cards;
