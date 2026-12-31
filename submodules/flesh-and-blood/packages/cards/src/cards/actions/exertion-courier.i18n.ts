import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { exertionCourier } from "./exertion-courier.ts";

export const exertionCourierI18n = defineFamilyI18n(exertionCourier, {
  en: {
    name: "Exertion Courier",
    typeText: "Chaos Action - Attack",
    text: "When this hits a hero, create an Exertion token under the attacking and defending heroes' control.\nGo again",
  },
});
export const { yellow: exertionCourierYellowI18n } = exertionCourierI18n.cards;
