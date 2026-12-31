import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { expenseNotSpared } from "./expense-not-spared.ts";

export const expenseNotSparedI18n = defineFamilyI18n(expenseNotSpared, {
  en: {
    name: "Expense Not Spared",
    typeText: "Assassin Attack Reaction",
    text: "As an additional cost to play this, destroy 2 Silver you control.\nTarget Assassin attack action card gets +5{p}.",
  },
});
export const { yellow: expenseNotSparedYellowI18n } = expenseNotSparedI18n.cards;
