//
// Machina, Unstoppable Force (ac-ac1-108) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
// Barrage 2 is carried by the printed keywordValues; the clash pipeline
// offers the divide-and-assign choice when it attacks (704.3c).
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/machina-unstoppable-force.generated.ts";

export const MachinaUnstoppableForce = defineCard(acPrintedCard, {
  keywordValues: { barrage: 2 },
  abilities: [],
});
