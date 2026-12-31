//
// Warcry, Sign of Hope (ac-ac1-059) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-sign-of-hope.generated.ts";

export const WarcrySignOfHope = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  abilities: [],
});
