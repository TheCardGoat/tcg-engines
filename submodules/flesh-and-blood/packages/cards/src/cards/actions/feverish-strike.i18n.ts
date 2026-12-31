import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { feverishStrike } from "./feverish-strike.ts";

export const feverishStrikeI18n = defineFamilyI18n(feverishStrike, {
  en: {
    name: "Feverish Strike",
    typeText: "Assassin Action - Attack",
    text: "If you are infected, this gets +1{p}.",
  },
});
export const {
  red: feverishStrikeRedI18n,
  yellow: feverishStrikeYellowI18n,
  blue: feverishStrikeBlueI18n,
} = feverishStrikeI18n.cards;
