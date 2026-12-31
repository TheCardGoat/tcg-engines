import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/cadavros-lair.generated.ts";

export const CadavrosLair = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Send target [Discarded symbol] Clash card you control to Oblivion. If you do, you may draw three cards.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["discarded"],
            zones: ["clash"],
          },
          effects: [
            {
              type: "sendToOblivion",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                affiliations: ["discarded"],
                zones: ["clash"],
                chosen: true,
              },
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "optional",
                  prompt: "Draw three cards?",
                  effects: [{ type: "draw", controller: "friendly", amount: 3 }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this Clashground leaves play, your Contender loses health equal to the number of cards in your hand.",
      trigger: { event: "leavesPlay" },
      effects: [
        {
          type: "loseHealth",
          controller: "friendly",
          amount: {
            type: "count",
            target: { type: "card", controller: "friendly", zones: ["hand"] },
          },
        },
      ],
    },
  ],
});
