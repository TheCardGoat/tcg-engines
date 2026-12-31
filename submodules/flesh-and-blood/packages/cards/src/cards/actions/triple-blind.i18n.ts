import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { tripleBlind } from "./triple-blind.ts";

export const tripleBlindI18n = defineFamilyI18n(tripleBlind, {
  en: {
    name: "Triple Blind",
    typeText: "Assassin Action - Attack",
    text: 'If you are Mortimer, this gets "When this hits a hero, they choose Frailty, Inertia, or Bloodrot Pox. Create that token under their control."',
  },
});
export const {
  red: tripleBlindRedI18n,
  yellow: tripleBlindYellowI18n,
  blue: tripleBlindBlueI18n,
} = tripleBlindI18n.cards;
