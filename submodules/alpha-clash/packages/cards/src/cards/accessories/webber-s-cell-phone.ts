import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/webber-s-cell-phone.generated.ts";

export const WebberSCellPhone = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "The holder must be an Alpha Hunter.",
    host: { type: "card", zones: ["contender"], affiliations: ["alpha-hunter"] },
  },
  conditionalAttachCost: {
    reduction: {
      color: "blue",
      counter: "bounty",
      target: {
        type: "card",
        controller: "opponent",
        zones: ["contender", "accessory", "clash", "clashground"],
      },
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Mark an opposing Clash card with a Bounty.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "addCounters",
          counter: "bounty",
          amount: 1,
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "activated",
      text: "Engage the phone. If attached, draw three and put three from hand back on top.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "conditional",
          condition: { type: "selfAttached" },
          then: [
            { type: "draw", controller: "friendly", amount: 3 },
            {
              type: "selectCards",
              prompt: "Return three cards to the deck. Select the top card last.",
              min: 3,
              max: 3,
              target: { type: "card", controller: "friendly", zones: ["hand"] },
              then: [{ type: "returnToDeckTop", target: { type: "selected" } }],
            },
          ],
        },
      ],
    },
  ],
});
