//
// Valen Solariel, Healing Light (ac-ac7-081) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-healing-light.generated.ts";

export const ValenSolarielHealingLight = defineCard(acPrintedCard, {
  keywordValues: {
    recover: 2,
  },
  abilities: [],
});
