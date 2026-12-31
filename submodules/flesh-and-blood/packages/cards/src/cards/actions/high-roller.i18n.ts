import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { highRoller } from "./high-roller.ts";

export const highRollerI18n = defineFamilyI18n(highRoller, {
  en: {
    name: "High Roller",
    text: (rollEvent) =>
      `Intimidate\nIf you have rolled a ${rollEvent === "roll-4-or-higher" ? "4, 5, or 6" : rollEvent === "roll-5-or-higher" ? "5 or 6" : "6"} on a die this turn, instead intimidate twice.\nGo again`,
    typeText: "Brute Action",
  },
});

export const {
  red: highRollerRedI18n,
  yellow: highRollerYellowI18n,
  blue: highRollerBlueI18n,
} = highRollerI18n.cards;
