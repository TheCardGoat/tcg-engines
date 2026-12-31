//
// Kilimanjaro, the Versatile (ac-ac4-151) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-the-versatile.generated.ts";

export const KilimanjaroTheVersatile = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [],
});
