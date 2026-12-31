import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { theSpiderSCut } from "./the-spider-s-cut.ts";

export const theSpiderSCutI18n = defineFamilyI18n(theSpiderSCut, {
  en: {
    name: "The Spider's Cut",
    typeText: "Assassin Action - Attack",
    text: "As an additional cost to play this, destroy a Silver you control.\nWhen this hits a hero, create 2 Silver tokens.",
  },
});
export const {
  red: theSpiderSCutRedI18n,
  yellow: theSpiderSCutYellowI18n,
  blue: theSpiderSCutBlueI18n,
} = theSpiderSCutI18n.cards;
