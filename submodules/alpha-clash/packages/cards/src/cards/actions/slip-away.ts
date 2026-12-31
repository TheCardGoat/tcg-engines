import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/slip-away.generated.ts";
export const SlipAway = defineCard(acPrintedCard, {
  effects: [
    {
      type: "optional",
      prompt: "Put the declared Ambush Clash face down into your Accessory Zone?",
      effects: [
        {
          type: "putClashFaceDown",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            affiliations: ["discarded"],
            keywords: ["ambush"],
            costAtMost: 2,
            chosen: true,
          },
          thenIfMoved: [
            {
              type: "selectCards",
              target: { type: "card", controller: "friendly", zones: ["resource"] },
              min: 0,
              max: 2,
              then: [{ type: "ready", target: { type: "selected", zones: ["resource"] } }],
            },
          ],
        },
      ],
    },
  ],
});
