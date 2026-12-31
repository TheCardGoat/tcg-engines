import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { revereTheCopperIdol } from "./revere-the-copper-idol.ts";

export const revereTheCopperIdolI18n = defineFamilyI18n(revereTheCopperIdol, {
  en: {
    name: "Revere the Copper Idol",
    typeText: "Mechanologist Instant",
    text: "Legendary\nWhen this is banished from boosting, shuffle this into its owner's deck.\nShuffle up to 3 Mechanologist action cards with different names from your banished zone into your deck.",
  },
});
export const { blue: revereTheCopperIdolBlueI18n } = revereTheCopperIdolI18n.cards;
