import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { bootleggerBustUp } from "./bootlegger-bust-up.ts";

export const bootleggerBustUpI18n = defineFamilyI18n(bootleggerBustUp, {
  en: {
    name: "Bootlegger Bust-Up",
    typeText: "Mechanologist Action - Attack",
    text: "Boost\nThis gets +2{p} for each non-Mechanologist card banished from boosting this.",
  },
});
export const {
  red: bootleggerBustUpRedI18n,
  yellow: bootleggerBustUpYellowI18n,
  blue: bootleggerBustUpBlueI18n,
} = bootleggerBustUpI18n.cards;
