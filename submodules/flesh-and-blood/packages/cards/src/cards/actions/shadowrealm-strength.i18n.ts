import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { shadowrealmStrength } from "./shadowrealm-strength.ts";

const textByColor = {
  red: "You may put a card from your banished zone into your graveyard. If it's a zombie, your next attack this turn gets +3{p}.\nGo again",
  blue: "You may put a card from your banished zone into your graveyard. If it's a zombie, your next attack this turn gets +1{p}.\nGo again",
} as const;
export const shadowrealmStrengthI18n = defineFamilyI18n(shadowrealmStrength, {
  en: {
    name: "Shadowrealm Strength",
    typeText: "Shadow Necromancer Action",
    text: (_parameter, color) => textByColor[color],
  },
});
export const { red: shadowrealmStrengthRedI18n, blue: shadowrealmStrengthBlueI18n } =
  shadowrealmStrengthI18n.cards;
