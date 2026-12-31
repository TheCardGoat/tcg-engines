//
// Warcry, Pushing Through (ac-st3-008) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-pushing-through.generated.ts";

export const WarcryPushingThrough = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may exhaust this card. If you do, it gets +1/+0 until end of turn. (A card that is exhausted does not ready during your next ready step.)",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      optional: true,
      cost: { kind: "exhaust", target: { type: "self" } },
      effects: [
        { type: "modifyStats", target: { type: "self" }, attack: 1, duration: "endOfTurn" },
      ],
    },
  ],
});
