import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { codexOfExertion } from "./codex-of-exertion.ts";

export const codexOfExertionI18n = defineFamilyI18n(codexOfExertion, {
  en: {
    name: "Codex of Exertion",
    typeText: "Assassin / Ranger Action",
    text: "Each hero puts a card from their arsenal into their hand. Each hero that does, draws a card.\nCreate a Ponder token under your control and an Exertion token under each opponent's control.\nGo again",
  },
});
export const { yellow: codexOfExertionYellowI18n } = codexOfExertionI18n.cards;
