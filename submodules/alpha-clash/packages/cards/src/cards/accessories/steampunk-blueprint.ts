//
// Steampunk Blueprint (ac-ac7-026) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/steampunk-blueprint.generated.ts";

export const SteampunkBlueprint = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Choose one — Diminish a card. If you do, draw a card. - Target Contender gets +1/+0 until end of turn.",
      cost: {
        kind: "resources",
        cost: {
          total: 2,
          pips: {
            black: 2,
          },
        },
      },
      oncePerTurn: true,
      effects: [
        {
          type: "chooseOne",
          prompt: "Steampunk Blueprint",
          options: [
            {
              label: "Diminish a card. If you do, draw a card.",
              effects: [
                {
                  type: "diminish",
                  controller: "friendly",
                  amount: 1,
                },
                {
                  type: "draw",
                  controller: "friendly",
                  amount: 1,
                },
              ],
            },
            {
              label: "Target Contender gets +1/+0 until end of turn.",
              effects: [
                {
                  type: "modifyStats",
                  target: {
                    type: "contender",
                    controller: "friendly",
                  },
                  attack: 1,
                  defense: 0,
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
