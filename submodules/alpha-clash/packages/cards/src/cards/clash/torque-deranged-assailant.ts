//
// Torque, Deranged Assailant (ac-ac3-123) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-deranged-assailant.generated.ts";

export const TorqueDerangedAssailant = defineCard(acPrintedCard, {
  keywordValues: {
    enrage: 2,
  },
  abilities: [],
});
