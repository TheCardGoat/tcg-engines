//
// Supersonic Disruptor (ac-ac2-090) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/supersonic-disruptor.generated.ts";

export const SupersonicDisruptor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Remove two Collection Counters from this card. If you do, put this card into your hand.",
      counter: "play",
      effects: [
        {
          type: "addCounters",
          target: {
            type: "self",
          },
          counter: "collection",
          amount: -2,
        },
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            nameIncludes: "Supersonic Disruptor",
            zones: ["accessory"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});
