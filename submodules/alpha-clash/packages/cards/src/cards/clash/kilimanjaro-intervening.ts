//
// Kilimanjaro, Intervening (ac-ac4-009) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-intervening.generated.ts";

export const KilimanjaroIntervening = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [],
});
