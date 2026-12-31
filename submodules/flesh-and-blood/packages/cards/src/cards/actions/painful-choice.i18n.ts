import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { painfulChoice } from "./painful-choice.ts";

export const painfulChoiceI18n = defineFamilyI18n(painfulChoice, {
  en: {
    name: "Painful Choice",
    typeText: "Assassin Action - Attack",
    text: "Stealth\nWhen this attacks, you may put a card from your hand on the bottom of your deck. If you do, this gets +4{p} unless the defending hero chooses a card in their hand. Banish the chosen card.",
  },
});
export const { red: painfulChoiceRedI18n } = painfulChoiceI18n.cards;
