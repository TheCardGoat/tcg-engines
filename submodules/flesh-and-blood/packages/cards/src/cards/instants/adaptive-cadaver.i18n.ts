import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { adaptiveCadaver } from "./adaptive-cadaver.ts";

export const adaptiveCadaverI18n = defineFamilyI18n(adaptiveCadaver, {
  en: {
    name: "Adaptive Cadaver",
    typeText: "Necromancer Instant Equipment",
    text: "Equip this.\nModular\nInstant - Destroy this: Prevent the next 3 damage that would be dealt to you this turn.",
  },
});
export const { blue: adaptiveCadaverBlueI18n } = adaptiveCadaverI18n.cards;
