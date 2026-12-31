import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { justMyType } from "./just-my-type.ts";

export const justMyTypeI18n = defineFamilyI18n(justMyType, {
  en: {
    name: "Just My Type",
    typeText: "Assassin Defense Reaction",
    text: "When this defends, name a card, then the attacking hero reveals the top card of their deck. If it's the named card, banish it and create a Silver token.",
  },
});
export const { red: justMyTypeRedI18n } = justMyTypeI18n.cards;
