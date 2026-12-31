import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { extinctionLevelEvent } from "./extinction-level-event.ts";

export const extinctionLevelEventI18n = defineFamilyI18n(extinctionLevelEvent, {
  en: {
    name: "Extinction Level Event",
    typeText: "Chaos Action - Aura",
    text: "When this enters the arena, name a disease token. Disease tokens with the chosen name lose and can't gain abilities while this is in the arena.\nAt the start of your turn, if there are 33 or more disease tokens in the arena, you win the game.",
  },
});
export const { red: extinctionLevelEventRedI18n } = extinctionLevelEventI18n.cards;
