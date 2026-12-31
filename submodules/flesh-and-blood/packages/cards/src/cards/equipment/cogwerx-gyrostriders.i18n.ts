import { defineCardI18n } from "../../authoring/card-i18n.ts";
import { cogwerxGyrostriders } from "./cogwerx-gyrostriders.ts";
export const cogwerxGyrostridersI18n = defineCardI18n(cogwerxGyrostriders, {
  en: {
    name: "Cogwerx Gyrostriders",
    typeText: "Mechanologist / Ranger Equipment - Legs",
    text: "This can't be untapped during your end phase.\nInstant - {t}: {u} your hero.\nInstant - Destroy this: The next attack action card you play from arsenal this turn gets go again. Activate this only if you haven't activated this card this turn.",
    abilities: {
      unwind: { displayName: "Untap your hero" },
      burst: { displayName: "Give the next arsenal attack go again" },
    },
  },
});
