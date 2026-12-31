//
// Reaper's Embrace (ac-ac4-032) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/reaper-s-embrace.generated.ts";

export const ReaperSEmbrace = defineCard(acPrintedCard, {
  effects: [
    // FAC, AC4-032. Evaluate the original attacker's cost separately from
    // whether it can still be banished on resolution.
    { type: "bindTarget", binding: "attacker" },
    {
      type: "banish",
      target: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["clash"],
        attacking: true,
        chosen: true,
      },
    },
    {
      type: "conditional",
      condition: {
        type: "boundProperty",
        binding: "attacker",
        property: "resourceCostTotal",
        comparison: { operator: "lte", value: 3 },
      },
      then: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["clash"],
            colors: ["black"],
            costAtMost: 3,
          },
          min: 0,
          max: 1,
          moveRequirement: "clash",
          then: [
            {
              type: "tutor",
              target: { type: "selected", zones: ["oblivion"] },
              controller: "friendly",
              destination: "clash",
            },
          ],
        },
      ],
    },
  ],
});
