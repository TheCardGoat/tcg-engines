import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/witnessing-chaos.generated.ts";
const attacker = {
  type: "declared",
  index: 0,
  selector: { type: "card", zones: ["clash"], cardTypes: ["clash"], attacking: true },
} as const;
export const WitnessingChaos = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  manifestCost: {
    kind: "send",
    target: {
      type: "card",
      controller: "friendly",
      cardTypes: ["clashground"],
      zones: ["clashground"],
    },
    amount: 1,
  },
  effects: [
    { type: "preventClashDamage", target: attacker, allFromSource: true },
    {
      type: "watchDefeat",
      target: attacker,
      thisClashOnly: true,
      effects: [
        {
          type: "diminish",
          controller: "friendly",
          amount: { type: "eventCardProperty", property: "specificResourceCost" },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "returnToHand",
              target: {
                type: "card",
                zones: ["oblivion"],
                controller: "friendly",
                topOfOblivion: true,
              },
            },
          ],
        },
      ],
    },
  ],
});
