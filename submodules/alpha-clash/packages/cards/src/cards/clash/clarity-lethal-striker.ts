//
// Clarity, Lethal Striker (ac-ac6-008) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-lethal-striker.generated.ts";

export const ClarityLethalStriker = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  symbols: ["sentinel"],
  replay: {
    text: "You may play this card from your Oblivion as though it were in your hand if a card you don't control was sent to Oblivion this turn.",
    condition: {
      type: "sentToOblivionCount",
      controller: "opponent",
      comparison: { operator: "gte", value: 1 },
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: If the Portal is open, this card gets Necrotic until the start of your next turn.",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      effects: [
        {
          type: "conditional",
          condition: { type: "portal", open: true },
          then: [
            {
              type: "gainKeyword",
              target: { type: "self" },
              keyword: "necrotic",
              duration: "startOfGrantedNextTurn",
            },
          ],
        },
      ],
    },
  ],
});
