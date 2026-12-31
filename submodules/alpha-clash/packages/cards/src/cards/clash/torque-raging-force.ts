//
// Torque, Raging Force (ac-ac1-103) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
// Enrage 1 is carried by the printed keywordValues; the engine's damage
// pipeline scales its attack per point of non-clash damage taken (704.6).
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-raging-force.generated.ts";

export const TorqueRagingForce = defineCard(acPrintedCard, {
  keywordValues: { enrage: 1 },
  abilities: [],
});
