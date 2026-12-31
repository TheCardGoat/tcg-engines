import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { bloodrotCourier } from "./bloodrot-courier.ts";

export const bloodrotCourierI18n = defineFamilyI18n(bloodrotCourier, {
  en: {
    name: "Bloodrot Courier",
    typeText: "Chaos Action - Attack",
    text: "When this hits a hero, create a Bloodrot Pox token under the attacking and defending heroes' control.\nGo again",
  },
});
export const { red: bloodrotCourierRedI18n } = bloodrotCourierI18n.cards;
