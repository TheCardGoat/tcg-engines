import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-member-financial-manipulator.generated.ts";

export const SyndicateMemberFinancialManipulator = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      text: "Attack: Remove up to three Collection Counters to gain that much attack this turn. Draw one for removing three.",
      effects: [
        {
          type: "removeCountersAmong",
          target: {
            type: "card",
            zones: ["clash", "accessory", "clashground", "contender"],
            controller: "friendly",
          },
          counter: "collection",
          min: 0,
          max: 3,
          then: [
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: { type: "countersRemovedCount" },
              defense: 0,
              duration: "endOfTurn",
            },
            {
              type: "conditional",
              condition: { type: "countersRemovedCountAtLeast", value: 3 },
              then: [{ type: "draw", amount: 1, controller: "friendly" }],
            },
          ],
        },
      ],
    },
  ],
});
