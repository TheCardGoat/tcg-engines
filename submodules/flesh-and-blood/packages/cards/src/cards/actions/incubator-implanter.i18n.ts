import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { incubatorImplanter } from "./incubator-implanter.ts";

export const incubatorImplanterI18n = defineFamilyI18n(incubatorImplanter, {
  en: {
    name: "Incubator Implanter",
    typeText: "Ranger Action - Arrow Attack",
    text: 'When this attacks a hero, if they are infected with Bloodrot Pox, this gets "When this hits a hero, for the rest of the game, at the beginning of their end phase, create a Bloodrot Pox token under their control."',
  },
});
export const { red: incubatorImplanterRedI18n } = incubatorImplanterI18n.cards;
