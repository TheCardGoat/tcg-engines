//
// Apex, Top Speed (ac-ac4-093) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/apex-top-speed.generated.ts";

export const ApexTopSpeed = defineCard(acPrintedCard, {
  abilities: [],
  keywords: ["flight", "superspeed"],
});
