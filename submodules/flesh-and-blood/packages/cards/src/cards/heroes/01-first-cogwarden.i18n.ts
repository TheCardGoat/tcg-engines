import { defineCardI18n } from "../../authoring/card-i18n.ts";
import { card01FirstCogwarden } from "./01-first-cogwarden.ts";
export const card01FirstCogwardenI18n = defineCardI18n(card01FirstCogwarden, {
  en: {
    name: "α-01, First Cogwarden",
    typeText: "Mechanologist Ranger Hero - Young",
    text: "Instant - {r}, {t}: Put an arrow you've banished from boosting this turn face-up into your arsenal. If you do, put two +1{p} counters on it.\nInstant - {r}, {t}: The next arrow with a +1{p} counter you play this turn gets go again.",
    abilities: {
      loadArrow: { displayName: "Load a boosted arrow and add two power counters" },
      quicken: { displayName: "Give the next arrow with a power counter go again" },
    },
  },
});
