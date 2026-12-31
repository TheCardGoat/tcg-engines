//
// Torque, Enraged Alpha (ac-tp1-028) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-enraged-alpha.generated.ts";

export const TorqueEnragedAlpha = defineCard(acPrintedCard, {
  keywordValues: {
    enrage: 3,
  },
  abilities: [],
});
