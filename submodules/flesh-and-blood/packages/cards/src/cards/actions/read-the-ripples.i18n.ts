import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { readTheRipples } from "./read-the-ripples.ts";

export const readTheRipplesI18n = defineFamilyI18n(readTheRipples, {
  en: {
    name: "Read the Ripples",
    text: (times) =>
      `At the beginning of your end phase, destroy this then ${Array(times).fill("opt 1").join(", ")}${times === 1 ? "" : ","} and draw a card.`,
    typeText: "Wizard Action - Aura",
  },
});

export const {
  red: readTheRipplesRedI18n,
  yellow: readTheRipplesYellowI18n,
  blue: readTheRipplesBlueI18n,
} = readTheRipplesI18n.cards;
