import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { sugarCasket } from "./sugar-casket.ts";

export const sugarCasketI18n = defineFamilyI18n(sugarCasket, {
  en: {
    name: "Sugar Casket",
    typeText: "Necromancer Action Equipment - Chest",
    text: "Equip this.\nAction - Destroy this: Gain {r}{r}{r}. Go again\nBattleworn",
  },
});
export const { blue: sugarCasketBlueI18n } = sugarCasketI18n.cards;
