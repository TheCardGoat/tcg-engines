import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { selfDetermination } from "./self-determination.ts";

export const selfDeterminationI18n = defineFamilyI18n(selfDetermination, {
  en: {
    name: "Self-determination",
    typeText: "Generic Action - Attack",
    text: "Instant - Discard this: Until end of turn, opponents can't create tokens under your control.",
  },
});
export const { blue: selfDeterminationBlueI18n } = selfDeterminationI18n.cards;
