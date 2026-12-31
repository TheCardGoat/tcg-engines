import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { hemlockHeels } from "./hemlock-heels.ts";

export const hemlockHeelsI18n = defineFamilyI18n(hemlockHeels, {
  en: {
    name: "Hemlock Heels",
    typeText: "Necromancer Action Equipment - Legs",
    text: "Equip this.\nAction - Destroy this: Your attacks this turn get dominate. Go again\nBattleworn",
  },
});
export const { blue: hemlockHeelsBlueI18n } = hemlockHeelsI18n.cards;
