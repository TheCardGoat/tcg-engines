//
// Conquest, Controlling the Fight (ac-sotv-020) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-controlling-the-fight.generated.ts";

export const ConquestControllingTheFight = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Harbinger] Clash cards you control get +0/+1 during clashes.",
    },
  ],
});
