import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { pinpointElimination } from "./pinpoint-elimination.ts";

export const pinpointEliminationI18n = defineFamilyI18n(pinpointElimination, {
  en: {
    name: "Pinpoint Elimination",
    typeText: "Assassin Attack Reaction",
    text: "Name a card, then the defending hero reveals the top card of their deck. If it's the named card, banish it and create a Silver token.",
  },
});
export const { blue: pinpointEliminationBlueI18n } = pinpointEliminationI18n.cards;
