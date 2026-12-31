import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { skullCandy } from "./skull-candy.ts";

export const skullCandyI18n = defineFamilyI18n(skullCandy, {
  en: {
    name: "Skull Candy",
    typeText: "Necromancer Action Equipment - Head",
    text: "Equip this.\nAction - Destroy this: Target hero discards a card. Go again\nBattleworn",
  },
});
export const { blue: skullCandyBlueI18n } = skullCandyI18n.cards;
