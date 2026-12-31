import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { concoctAgony } from "./concoct-agony.ts";

export const concoctAgonyI18n = defineFamilyI18n(concoctAgony, {
  en: {
    name: "Concoct Agony",
    typeText: "Assassin Action - Attack",
    text: 'Stealth\nIf you\'ve played or activated 3 or more attack reactions this chain link, this gets +3{p} and "When this hits a hero, banish all cards in their arsenal."',
  },
});
export const { yellow: concoctAgonyYellowI18n } = concoctAgonyI18n.cards;
