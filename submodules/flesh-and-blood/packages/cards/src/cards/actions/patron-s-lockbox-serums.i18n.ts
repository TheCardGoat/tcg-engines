import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { patronSLockboxSerums } from "./patron-s-lockbox-serums.ts";

export const patronSLockboxSerumsI18n = defineFamilyI18n(patronSLockboxSerums, {
  en: {
    name: "Patron's Lockbox: Serums",
    typeText: "Assassin Action - Item",
    text: "Go again\nWhen you complete a contract, destroy this. If you do, gain 1 action point.",
  },
});
export const { blue: patronSLockboxSerumsBlueI18n } = patronSLockboxSerumsI18n.cards;
