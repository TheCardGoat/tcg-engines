import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { patronSLockboxValuables } from "./patron-s-lockbox-valuables.ts";

export const patronSLockboxValuablesI18n = defineFamilyI18n(patronSLockboxValuables, {
  en: {
    name: "Patron's Lockbox: Valuables",
    typeText: "Assassin Action - Item",
    text: "Go again\nWhen you complete a contract, destroy this. If you do, create 2 Silver tokens.",
  },
});
export const { blue: patronSLockboxValuablesBlueI18n } = patronSLockboxValuablesI18n.cards;
