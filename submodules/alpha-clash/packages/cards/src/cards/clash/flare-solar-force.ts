//
// Flare, Solar Force (ac-ac1-101) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-solar-force.generated.ts";

export const FlareSolarForce = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [],
});
