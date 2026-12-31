import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { beatOfSavagery } from "./beat-of-savagery.ts";

export const beatOfSavageryI18n = defineFamilyI18n(beatOfSavagery, {
  en: {
    name: "Beat of Savagery",
    typeText: "Brute Action",
    text: "Beat Chest\nIf you've beaten chest this turn, gain {r}{r}{r}{r}.\nGo again",
  },
});
export const { blue: beatOfSavageryBlueI18n } = beatOfSavageryI18n.cards;
