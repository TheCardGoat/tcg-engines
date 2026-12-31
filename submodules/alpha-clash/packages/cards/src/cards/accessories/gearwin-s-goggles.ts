//
// Gearwin's Goggles (ac-ac7-168) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/gearwin-s-goggles.generated.ts";

export const GearwinSGoggles = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attached" },
      text: "Temper this when it attaches.",
      oncePerTurn: true,
      effects: [{ type: "addCounters", counter: "temper", amount: 1, target: { type: "source" } }],
    },
    {
      kind: "triggered",
      trigger: { event: "diminished" },
      optional: true,
      text: "Discover. Put this into play and attach it to a friendly Cogheim Clash card. It loses Observant this turn.",
      effects: [
        {
          type: "tutor",
          target: { type: "source", zones: ["oblivion"] },
          controller: "friendly",
          destination: "accessoryZone",
          afterEntering: [
            {
              type: "optionalAttach",
              required: true,
              weapon: { type: "selected", zones: ["accessory"] },
              host: {
                type: "card",
                cardTypes: ["clash"],
                controller: "friendly",
                zones: ["clash"],
                planets: ["Cogheim"],
              },
              then: [
                {
                  type: "stripKeyword",
                  target: { type: "selected", zones: ["clash"] },
                  keyword: "observant",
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
