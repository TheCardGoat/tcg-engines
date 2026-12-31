import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { banger } from "./banger.ts";

export const bangerI18n = defineFamilyI18n(banger, {
  en: {
    name: "Banger!",
    typeText: "Generic Action - Attack",
    text: "If this is defended, it gets +6{p}.\nInstant - Discard this: Create a Silver token.",
  },
});
export const { blue: bangerBlueI18n } = bangerI18n.cards;
