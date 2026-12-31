//
// Morac, Gruesome Brute (ac-ac4-016) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/morac-gruesome-brute.generated.ts";

export const MoracGruesomeBrute = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [],
});
