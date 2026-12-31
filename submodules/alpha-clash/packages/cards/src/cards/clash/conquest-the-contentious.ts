//
// Conquest, the Contentious (ac-ac4-147) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-the-contentious.generated.ts";

export const ConquestTheContentious = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});
