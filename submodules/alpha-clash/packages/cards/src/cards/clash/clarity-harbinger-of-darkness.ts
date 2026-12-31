//
// Clarity, Harbinger of Darkness (ac-ac6-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-harbinger-of-darkness.generated.ts";

export const ClarityHarbingerOfDarkness = defineCard(acPrintedCard, {
  keywords: ["necrotic"],
  abilities: [],
});
