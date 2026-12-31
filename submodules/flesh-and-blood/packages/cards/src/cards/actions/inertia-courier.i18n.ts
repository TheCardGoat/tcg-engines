import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { inertiaCourier } from "./inertia-courier.ts";

export const inertiaCourierI18n = defineFamilyI18n(inertiaCourier, {
  en: {
    name: "Inertia Courier",
    typeText: "Chaos Action - Attack",
    text: "When this hits a hero, create an Inertia token under the attacking and defending heroes' control.\nGo again",
  },
});
export const { blue: inertiaCourierBlueI18n } = inertiaCourierI18n.cards;
