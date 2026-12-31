import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { swapSpit } from "./swap-spit.ts";

export const swapSpitI18n = defineFamilyI18n(swapSpit, {
  en: {
    name: "Swap Spit",
    typeText: "Chaos Defense Reaction",
    text: "When this defends, choose a disease token you control at random. Target opponent chooses a disease token they control at random. Give them to each other.",
  },
});
export const {
  red: swapSpitRedI18n,
  yellow: swapSpitYellowI18n,
  blue: swapSpitBlueI18n,
} = swapSpitI18n.cards;
