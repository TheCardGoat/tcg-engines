import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { killConfirmed } from "./kill-confirmed.ts";

export const killConfirmedI18n = defineFamilyI18n(killConfirmed, {
  en: {
    name: "Kill Confirmed",
    typeText: "Assassin Action - Attack",
    text: "When this attacks, name a card, then the defending hero reveals the top card of their deck. If it's the named card, banish it and create a Silver token.",
  },
});
export const { red: killConfirmedRedI18n } = killConfirmedI18n.cards;
