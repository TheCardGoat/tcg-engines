import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { maxTensionShot } from "./max-tension-shot.ts";

export const maxTensionShotI18n = defineFamilyI18n(maxTensionShot, {
  en: {
    name: "Max-Tension Shot",
    typeText: "Ranger Action - Arrow Attack",
    text: "When this attacks, reveal the top card of your deck. If it's red, this gets go again.",
  },
});
export const { red: maxTensionShotRedI18n } = maxTensionShotI18n.cards;
