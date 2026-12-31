import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { languidPace } from "./languid-pace.ts";

export const languidPaceI18n = defineFamilyI18n(languidPace, {
  en: {
    name: "Languid Pace",
    typeText: "Assassin Action - Attack",
    text: "When this attacks or defends, create an Inertia token under each hero's control.",
  },
});
export const { blue: languidPaceBlueI18n } = languidPaceI18n.cards;
