//
// Lucky Charm (ac-ac4-041) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/lucky-charm.generated.ts";

export const LuckyCharm = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "During your Primary Phase, you may engage this card. If you do, send this card to your Oblivion.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "optional",
          prompt: "Send Lucky Charm to your Oblivion?",
          effects: [{ type: "sendToOblivion", target: { type: "self" } }],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this card leaves play, if it had four or more Collection Counters on it, draw two cards.",
      trigger: { event: "leavesPlay" },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "counterCount",
            counter: "collection",
            comparison: { operator: "gte", value: 4 },
          },
          then: [{ type: "draw", controller: "friendly", amount: 2 }],
        },
      ],
    },
  ],
});
