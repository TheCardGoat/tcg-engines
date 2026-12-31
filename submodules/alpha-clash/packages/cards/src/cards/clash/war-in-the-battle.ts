//
// War, in the Battle (ac-sotv-042) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-in-the-battle.generated.ts";

export const WarInTheBattle = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Harbinger]",
    },
    {
      kind: "unparsed",
      text: "This card can attach [Javelin] cards as if it were a Contender.",
    },
    {
      kind: "unparsed",
      text: "Ready a resource you control. This ability can only trigger once per turn.",
    },
  ],
});
